import type { StimulusParams, StimulusTrajectory } from '@/core'
import { emdrClassic, type AudioConfig, type BilateralTimbre } from '@/entities/pattern'

export const PASSES = { min: 8, max: 60, presets: [16, 24, 32] }
export const CYCLE_MS = { min: 800, max: 2800, step: 100 }
export const AMPLITUDE = { min: 0.3, max: 1, step: 0.05 }
export const DOT_SCALE = { min: 0.6, max: 2, step: 0.1 }
export const TRAJECTORIES: StimulusTrajectory[] = ['horizontal', 'diagonal', 'vertical']
export const BILATERAL_TIMBRES: BilateralTimbre[] = ['tone', 'bowl', 'silk']

export type EmdrBinduPreset = 'saffron' | 'azure' | 'pearl'
export const BINDU_PRESETS: EmdrBinduPreset[] = ['saffron', 'azure', 'pearl']
export const BINDU_HEX: Record<EmdrBinduPreset, string> = {
  saffron: '#edc991',
  azure: '#6df0e4',
  pearl: '#e8eef6',
}

export type EmdrBackgroundId = 'none' | 'horizon' | 'depth'
export const EMDR_BACKGROUNDS: EmdrBackgroundId[] = ['none', 'horizon', 'depth']

export interface EmdrSettings {
  params: StimulusParams
  /** 0..100. Not a part of the stimulus: the real loudness depends on the device. */
  volume: number
  /** Bilateral sound flavor (local preference, kept outside core StimulusParams). */
  timbre: BilateralTimbre
  /** Visual bindu color preset (local preference). */
  binduPreset: EmdrBinduPreset
}

export const DEFAULT_SETTINGS: EmdrSettings = {
  params: {
    patternId: 'emdr_set',
    trajectory: 'horizontal',
    passesPerSet: 24,
    cycleDurationMs: 1400,
    amplitude: 0.75,
    visualScale: 1,
    soundEnabled: true,
    hapticEnabled: false,
    audioFrequencyHz: emdrClassic.audioConfig.frequency,
    backgroundId: 'none',
  },
  volume: 70,
  timbre: 'tone',
  binduPreset: 'saffron',
}

const KEY = 'saccada-emdr'

/** Last used settings. Anything missing or damaged falls back to the default. */
export function loadSettings(): EmdrSettings {
  let saved: Partial<StimulusParams> & { volume?: unknown; timbre?: unknown; binduPreset?: unknown } = {}
  try {
    saved = { ...JSON.parse(localStorage.getItem(KEY) ?? '{}') as typeof saved }
  } catch { /* no storage or a broken value */ }

  const { params, volume, timbre, binduPreset } = DEFAULT_SETTINGS
  const number = (value: unknown, { min, max }: { min: number; max: number }, fallback: number) =>
    typeof value === 'number' && value >= min && value <= max ? value : fallback
  const flag = (value: unknown, fallback: boolean) => typeof value === 'boolean' ? value : fallback
  return {
    params: {
      ...params,
      trajectory: TRAJECTORIES.find(item => item === saved.trajectory) ?? params.trajectory,
      passesPerSet: Math.round(number(saved.passesPerSet, PASSES, params.passesPerSet)),
      cycleDurationMs: number(saved.cycleDurationMs, CYCLE_MS, params.cycleDurationMs),
      amplitude: number(saved.amplitude, AMPLITUDE, params.amplitude),
      visualScale: number(saved.visualScale, DOT_SCALE, params.visualScale),
      soundEnabled: flag(saved.soundEnabled, params.soundEnabled),
      hapticEnabled: flag(saved.hapticEnabled, params.hapticEnabled),
      backgroundId: EMDR_BACKGROUNDS.find(item => item === saved.backgroundId) ?? params.backgroundId,
    },
    volume: number(saved.volume, { min: 0, max: 100 }, volume),
    timbre: BILATERAL_TIMBRES.find(item => item === saved.timbre) ?? timbre,
    binduPreset: BINDU_PRESETS.find(item => item === saved.binduPreset) ?? binduPreset,
  }
}

export function saveSettings({ params, volume, timbre, binduPreset }: EmdrSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...params, volume, timbre, binduPreset }))
  } catch { /* the settings live until the page is closed */ }
}

export function audioConfigFor(params: StimulusParams, timbre: BilateralTimbre = 'tone'): AudioConfig {
  return { ...emdrClassic.audioConfig, frequency: params.audioFrequencyHz, bilateralTimbre: timbre }
}

/** The same loudness curve as in the other practices. */
export function gainFor(volume: number): number {
  return (volume / 100) ** 2
}
