import { describeField, listFields, prepareExport } from './prepare.mjs'
import { MAX_BODY_BYTES, RESEARCH_CONSENT_VERSION, SchemaError } from './schema.mjs'

const $ = id => document.getElementById(id)

/* ---------- language: both texts are on the page, CSS hides one ---------- */

function setLanguage(language) {
  document.documentElement.lang = language
  for (const button of document.querySelectorAll('[data-language]')) {
    button.setAttribute('aria-pressed', String(button.dataset.language === language))
  }
}

setLanguage(navigator.language.startsWith('ru') ? 'ru' : 'en')
for (const button of document.querySelectorAll('[data-language]')) {
  button.addEventListener('click', () => setLanguage(button.dataset.language))
}

/** Everything goes through textContent, so a file cannot put markup on the page. */
function element(tag, content = '', className = '') {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.append(...[content].flat())
  return node
}

function both(ru, en) {
  return [['ru', ru], ['en', en]].map(([lang, text]) => {
    const span = element('span', text)
    span.lang = lang
    return span
  })
}

function say(target, ru, en, className = '') {
  target.replaceChildren(element('p', both(ru, en), className))
}

/* ---------- the file ---------- */

let source = null
let payload = null

function reset() {
  source = null
  payload = null
  $('review').hidden = true
  $('cut').hidden = true
  $('agree').checked = false
  $('send').disabled = true
  $('file-status').replaceChildren()
  $('send-status').replaceChildren()
  $('fields').replaceChildren()
}

$('file').addEventListener('change', async event => {
  const [file] = event.target.files
  if (!file) return
  reset()
  $('done').hidden = true
  $('file-name').textContent = file.name
  try {
    source = JSON.parse(await file.text())
  } catch {
    say($('file-status'), 'Это не JSON-файл из приложения.', 'This is not a JSON file from the app.', 'alert')
    return
  } finally {
    // The same file can be chosen again after a change.
    event.target.value = ''
  }
  prepare(false)
})

$('cut').addEventListener('click', () => prepare(true))

function prepare(cutNotes) {
  let result
  try {
    result = prepareExport(source, { cutNotes })
  } catch (error) {
    if (!(error instanceof SchemaError)) throw error
    if (Array.isArray(source?.records) && !source.records.length) {
      say($('file-status'), 'В файле нет записок об EMDR-сетах.', 'The file has no notes about EMDR sets.', 'alert')
    } else {
      say($('file-status'), `Файл не подходит. Поле: ${error.path}`, `The file does not fit. Field: ${error.path}`, 'alert')
    }
    $('cut').hidden = true
    return
  }

  $('cut').hidden = result.payload !== null
  if (!result.payload) {
    say($('file-status'),
      `В файле есть личные заметки (${result.noteCount}). Исследованию они не нужны, и портал их не принимает.`,
      `The file has personal notes (${result.noteCount}). The research does not need them, and the portal does not accept them.`, 'alert')
    return
  }
  if (JSON.stringify(result.payload).length > MAX_BODY_BYTES) {
    say($('file-status'), 'Файл слишком большой: можно отправить до 1 МБ.', 'The file is too large: the limit is 1 MB.', 'alert')
    return
  }

  payload = result.payload
  $('file-status').replaceChildren()
  if (result.noteCount) $('file-status').append(element('p', both('Заметки вырезаны, отправить их уже нельзя.', 'The notes are cut out and cannot be sent.')))
  if (result.hasHistory) $('file-status').append(element('p', both('История остальных практик не отправляется.', 'The history of the other practices is not sent.')))
  showFields()
  $('review').hidden = false
  $('review-title').focus()
}

function showFields() {
  const { records, ...head } = payload
  $('fields').replaceChildren(
    group(both('Файл', 'File'), listFields(head), true),
    ...records.map((record, index) => group(both(`Практика ${index + 1}`, `Practice ${index + 1}`), listFields(record), index === 0)),
  )
}

function group(title, rows, open) {
  const details = element('details')
  details.open = open
  const table = element('table')
  const head = element('tr', [both('Поле', 'Field'), both('Что это', 'Meaning'), both('Значение', 'Value')].map(text => {
    const cell = element('th', text)
    cell.scope = 'col'
    return cell
  }))
  const body = rows.map(([path, value]) => {
    const [ru, en] = describeField(path) ?? ['', '']
    return element('tr', [element('td', element('code', path)), element('td', both(ru, en)), element('td', value, 'value')])
  })
  table.append(element('thead', head), element('tbody', body))
  details.append(element('summary', [element('span', title), element('span', String(rows.length), 'quiet')]), table)
  return details
}

/* ---------- sending ---------- */

$('agree').addEventListener('change', event => { $('send').disabled = !event.target.checked })

$('send').addEventListener('click', async () => {
  if (!payload || !$('agree').checked) return
  $('send').disabled = true
  $('send-status').replaceChildren()
  const sent = payload.records.length
  try {
    const response = await fetch('/api/submissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Research-Consent': RESEARCH_CONSENT_VERSION },
      body: JSON.stringify(payload),
    })
    if (response.status === 409) {
      say($('send-status'), 'Эти записи уже переданы. Чтобы отправить их заново, сначала удалите прежние по коду.',
        'These records were sent before. To send them again, first delete the earlier ones with their code.', 'alert')
      return
    }
    if (!response.ok) throw new Error(String(response.status))
    const { acceptedCount, withdrawalToken } = await response.json()
    reset()
    $('file-name').textContent = ''
    $('token').textContent = withdrawalToken
    $('copied').replaceChildren()
    const known = sent - acceptedCount
    $('accepted').replaceChildren(...both(
      `Принято записей: ${acceptedCount}.${known ? ` Ещё ${known} уже были переданы раньше.` : ''}`,
      `Records accepted: ${acceptedCount}.${known ? ` ${known} more had been sent before.` : ''}`,
    ))
    $('done').hidden = false
    $('done-title').focus()
    void showStats()
  } catch {
    say($('send-status'), 'Не удалось отправить. Попробуйте ещё раз позже.', 'It could not be sent. Try again later.', 'alert')
    $('send').disabled = !$('agree').checked
  }
})

$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('token').textContent)
    $('copied').replaceChildren(...both('Скопировано', 'Copied'))
  } catch {
    getSelection().selectAllChildren($('token'))
    $('copied').replaceChildren(...both('Код выделен, скопируйте его', 'The code is selected, copy it'))
  }
})

/* ---------- withdrawal ---------- */

$('withdraw').addEventListener('submit', async event => {
  event.preventDefault()
  const code = $('code').value.trim()
  if (!code) return
  try {
    const response = await fetch(`/api/submissions/${encodeURIComponent(code)}`, { method: 'DELETE' })
    if (response.status === 404) {
      say($('withdraw-status'), 'По этому коду ничего нет: он набран с ошибкой или данные уже удалены.',
        'Nothing is stored under this code: it is mistyped, or the data is already deleted.', 'alert')
      return
    }
    if (!response.ok) throw new Error(String(response.status))
    const { deletedRecords } = await response.json()
    $('code').value = ''
    if ($('token').textContent === code) {
      $('done').hidden = true
      $('token').textContent = ''
    }
    say($('withdraw-status'), `Удалено записей: ${deletedRecords}.`, `Records deleted: ${deletedRecords}.`)
    void showStats()
  } catch {
    say($('withdraw-status'), 'Не удалось удалить. Попробуйте ещё раз позже.', 'It could not be deleted. Try again later.', 'alert')
  }
})

/* ---------- totals ---------- */

async function showStats() {
  let stats
  try {
    const response = await fetch('/api/stats')
    if (!response.ok) throw new Error(String(response.status))
    stats = await response.json()
  } catch {
    say($('stats'), 'Не удалось загрузить.', 'It could not be loaded.', 'quiet')
    return
  }
  if (!stats.ready) {
    say($('stats'),
      `Передано файлов: ${stats.submissions}. Общие числа откроются, когда их станет ${stats.threshold}: по малому числу можно узнать человека.`,
      `Files received: ${stats.submissions}. Totals open at ${stats.threshold}: a small number can point at a person.`)
    return
  }
  const { submissions, sessions, sets, worsening, frameP95Ms } = stats
  const rows = [
    [['Файлов', 'Files'], submissions],
    [['Практик', 'Practices'], sessions],
    [['Сетов', 'Sets'], sets],
    [['Стало хуже', 'Felt worse'], worsening ? `${Math.round(worsening.share * 100)} % (n = ${worsening.sessions})` : '—'],
    [['Кадр p95: медиана и 95-й процентиль', 'Frame p95: median and 95th percentile'], frameP95Ms ? `${frameP95Ms.median} / ${frameP95Ms.p95} ms` : '—'],
  ]
  $('stats').replaceChildren(
    element('dl', rows.flatMap(([[ru, en], value]) => [element('dt', both(ru, en)), element('dd', String(value))])),
    element('p', both('Эти числа показывают, как практику переносят. Они не доказывают, что она помогает.',
      'These numbers show how the practice is tolerated. They do not prove that it helps.'), 'quiet'),
  )
}

void showStats()
