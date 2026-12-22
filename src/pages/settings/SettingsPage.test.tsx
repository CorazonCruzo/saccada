import 'fake-indexeddb/auto'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CURRENT_CONSENT_VERSION, createConsentAcceptance, createStartedLabRecord, type LabRecord } from '@/core'
import { createLabRecord, loadConsent, saveConsent } from '@/features/lab'
import { resetConsent, safetyRu } from '@/features/safety'
import { DEFAULT_SETTINGS } from '@/pages/emdr/settings'
import { db } from '@/shared/lib/db'
import { useLocaleStore } from '@/shared/lib/i18n/store'
import SettingsPage from './SettingsPage'

const exportJsonFile = vi.hoisted(() => vi.fn<(filename: string, json: string, title?: string) => Promise<void>>())
vi.mock('@/platform', async importOriginal => ({ ...await importOriginal<typeof import('@/platform')>(), exportJsonFile }))

const lab: LabRecord = {
  ...createStartedLabRecord({
    id: 'a'.repeat(32), consentVersion: CURRENT_CONSENT_VERSION, startedAt: '2026-12-20T10:00:00+03:00', tzOffsetMin: 180,
    app: { version: '0.1.0', commit: 'dev', platform: 'web', engine: 'test' }, planned: DEFAULT_SETTINGS.params,
  }),
  note: 'секрет из записки',
}
const session = {
  patternId: 'trataka', patternName: 'Trataka', elapsed: 60_000, completed: true, timestamp: Date.UTC(2026, 11, 20),
  change: 1, note: 'секрет из истории', gazePoints: [{ x: 1, y: 2, t: 3 }],
}

const open = () => render(<MemoryRouter><SettingsPage /></MemoryRouter>)
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const EXPORT = 'Экспортировать записки и историю (JSON)'

beforeEach(async () => {
  exportJsonFile.mockReset().mockResolvedValue()
  useLocaleStore.setState({ locale: 'ru' })
  await Promise.all([db.sessions.clear(), db.labRecords.clear(), resetConsent()])
})
afterEach(cleanup)

describe('agreement', () => {
  it('shows that nothing was accepted, and the text', async () => {
    open()
    expect(await screen.findByText('Ещё не принято')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Сбросить согласие' })).toBeNull()
    click('Просмотреть текст соглашения')
    const dialog = screen.getByRole('dialog', { name: safetyRu.consent.title })
    for (const paragraph of safetyRu.consent.paragraphs) expect(within(dialog).getByText(paragraph)).toBeInTheDocument()
    expect(within(dialog).queryByRole('checkbox')).toBeNull()
  })

  it('shows the version and the date, and can be withdrawn', async () => {
    await saveConsent(createConsentAcceptance(CURRENT_CONSENT_VERSION, '2026-12-20T10:00:00+03:00', true))
    open()
    expect(await screen.findByText(/^Принято .*2026.*версия 2026-12-v1$/)).toBeInTheDocument()
    click('Сбросить согласие')
    expect(await screen.findByText('Ещё не принято')).toBeInTheDocument()
    expect(await loadConsent()).toBeFalsy()
  })

  it('says when an earlier version was accepted', async () => {
    await saveConsent(createConsentAcceptance('2020-01-v0', '2020-01-01T10:00:00+03:00', true))
    open()
    expect(await screen.findByText(/прежняя версия \(2020-01-v0\)/)).toBeInTheDocument()
  })
})

describe('export', () => {
  const exported = async () => {
    await waitFor(() => expect(exportJsonFile).toHaveBeenCalledOnce())
    const [filename, json] = exportJsonFile.mock.calls[0]
    return { filename, json, data: JSON.parse(json) as { includeNotes: boolean; records: LabRecord[]; history: Record<string, unknown>[] } }
  }

  it('puts notes and history into one file, without the personal notes and the gaze', async () => {
    await createLabRecord(lab)
    await db.sessions.bulkAdd([session, { ...session, elapsed: 0, timestamp: 1 }])
    open()
    click(EXPORT)
    const { filename, json, data } = await exported()
    expect(filename).toMatch(/^saccada-data-\d{4}-\d{2}-\d{2}\.json$/)
    expect(data).toMatchObject({ exportSchemaVersion: 1, count: 1, includeNotes: false, records: [{ id: lab.id }] })
    expect(data.history).toEqual([{ patternId: 'trataka', date: expect.any(String), elapsedMs: 60_000, completed: true, change: 1 }])
    expect(json).not.toMatch(/секрет|gazePoints/)
  })

  it('includes the personal notes only when asked', async () => {
    await createLabRecord(lab)
    await db.sessions.add({ ...session })
    open()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Включить личные заметки' }))
    click(EXPORT)
    const { data } = await exported()
    expect(data).toMatchObject({ includeNotes: true, records: [{ note: lab.note }], history: [{ note: session.note }] })
  })

  it('says when there is nothing to export', async () => {
    open()
    click(EXPORT)
    expect(await screen.findByRole('alert')).toHaveTextContent('Пока нечего экспортировать.')
    expect(exportJsonFile).not.toHaveBeenCalled()
  })

  it.each([['Share canceled', false], ['disk full', true]])('%s: reported as a failure is %s', async (message, reported) => {
    await db.sessions.add({ ...session })
    exportJsonFile.mockRejectedValue(new Error(message))
    open()
    click(EXPORT)
    await waitFor(() => expect(exportJsonFile).toHaveBeenCalled())
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(screen.queryByRole('alert') !== null).toBe(reported)
  })
})
