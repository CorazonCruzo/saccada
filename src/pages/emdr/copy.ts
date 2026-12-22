import type { EdgeSide, LabEffectKind, LabStatus, LabStopReason, StimulusTrajectory } from '@/core'
import type { Locale } from '@/shared/lib/i18n'

/**
 * Texts of the EMDR sets in English and Russian. The other languages show
 * English on purpose: a consent text must not go out in an unreviewed translation.
 */
const en = {
  title: 'EMDR sets',
  homeTitle: 'EMDR Sets',
  homeDetail: 'Bilateral Stimulation',
  checkWaiting: 'A check-in is waiting',
  historyLink: 'EMDR lab notes',
  practiceTab: 'Practice',
  notesTab: 'Notes',
  loading: 'Opening your notes…',
  saveFailed: 'This device did not let us save. The practice works, but no note will be left.',
  skip: 'Skip',

  consent: {
    title: 'This is an experiment, and you run it on yourself',
    paragraphs: [
      'The movement and sound here resemble the stimulation used in EMDR. This is not therapy and not a medical device.',
      'We do not know how you will react. We assume that a short practice usually changes almost nothing, but this is not proven. Painful memories, anxiety or dizziness may come up, sometimes hours later.',
      'Start with two or three minutes. Watch how you feel during the practice and until the next day. If you feel worse, stop and do not repeat it.',
      'If you have epilepsy, psychosis, dissociation, severe trauma or thoughts of suicide, do not practise without a specialist.',
      'Trying it is your decision, and you take the risk. The notes will help you see what changes.',
    ],
    age: 'I am 18 or older',
    accept: 'I understand, I’ll try',
    more: 'Learn more',
    stopTitle: 'How to stop',
    stop: 'Touch the screen anywhere and the set stops at once: movement, sound and vibration. Every next set starts only when you press the button.',
    groundingTitle: 'If it gets heavy',
    dataTitle: 'What is saved',
    data: 'This agreement and your notes stay on this device. They leave it only if you export the file yourself.',
    crisis: 'If you are in danger or thinking about suicide, do not start. Call the emergency services or someone close to you.',
  },

  distressNow: 'Distress right now',
  distressAfter: 'Distress after',
  distressLow: '0: calm',
  distressHigh: '10: the worst it can be',
  preCheckHint: 'One touch, and you can start.',
  changeQuestion: 'How are you now compared with the start?',
  change: {
    '-3': 'Much worse', '-2': 'Worse', '-1': 'A little worse', '0': 'The same', '1': 'A little better', '2': 'Better', '3': 'Much better',
  } as Record<string, string>,

  settings: {
    title: 'Set settings',
    passes: 'Passes',
    passesHint: 'One pass goes to both sides and back.',
    cycle: 'Length of a pass',
    seconds: (value: string) => `${value} s`,
    total: (seconds: string) => `The set lasts about ${seconds} s`,
    direction: 'Direction',
    directions: { horizontal: 'Horizontal', diagonal: 'Diagonal', vertical: 'Vertical' } as Record<StimulusTrajectory, string>,
    amplitude: 'Swing',
    dotSize: 'Dot size',
    sound: 'Sound',
    volume: 'Volume',
    test: 'Test: left ear, right ear',
    testStop: 'Stop the test',
    ears: { left: 'Left ear', right: 'Right ear' } as Partial<Record<EdgeSide, string>>,
    verticalSound: 'With vertical movement the sound stays in the centre.',
    bluetooth: 'Bluetooth headphones play with a delay, so the sound may lag behind the dot. Wired ones keep them together.',
    haptics: 'Vibration',
    hapticsHint: 'A single phone vibrates as a whole. You feel the rhythm of the turns, not left and right.',
    hapticsMissing: 'This device cannot vibrate.',
  },

  ready: {
    title: 'Ready for the set',
    how: 'Follow the dot with your eyes and keep your head still. Keep an everyday worry in mind, not your hardest memory: that one needs a therapist.',
    stop: 'Touch the screen anywhere to stop at once.',
    landscape: 'Hold the phone sideways: the swing is wider.',
    start: (set: number) => `Start set ${set}`,
  },
  stopSet: 'Stop the set',

  between: {
    title: (set: number) => `Set ${set} is over`,
    passes: (done: number, planned: number) => `Passes: ${done} of ${planned}`,
    user: 'You stopped it.',
    system: 'It was interrupted by a call, another app or the screen turning off. It will not continue by itself.',
    pause: 'Take a breath. What do you notice?',
    check: 'Note how you feel',
    next: (set: number) => `Continue (set ${set})`,
    ground: 'Ground yourself',
    finish: 'Finish and write it down',
    worse: 'It got heavier. Another set is not what you need now. Ground yourself first.',
  },

  grounding: {
    title: 'Come back to the room',
    steps: [
      ['5', 'things you can see'],
      ['4', 'things you can touch'],
      ['3', 'sounds you can hear'],
      ['2', 'smells you notice'],
      ['1', 'slow breath out'],
    ],
    calmer: 'I feel calmer',
    leave: 'Leave the practice',
    help: 'If it does not ease, call someone close to you or a specialist. If you are in danger, call the emergency services.',
  },

  post: {
    title: 'How are you now?',
    effects: 'What did you notice?',
    effectsHint: 'Choose how strong it is.',
    severity: { 1: 'mild', 2: 'moderate', 3: 'strong' } as Record<number, string>,
    note: 'Personal note',
    noteHint: 'Stays only on your device and is left out of the export by default.',
    later: 'Ask me again',
    laterChoices: { none: 'Don’t remind me', next_day: 'Tomorrow', '1h': 'In an hour' },
    laterHint: 'Where notifications are not available, the question waits for you on this page.',
    save: 'Save',
    skip: 'Finish without answering',
  },
  effects: {
    anxiety: 'Anxiety', memories: 'Painful memories', dizziness: 'Dizziness', nausea: 'Nausea', headache: 'Headache',
    eye_strain: 'Eye strain', unreality: 'Feeling of unreality', other: 'Something else',
  } as Record<LabEffectKind, string>,

  complete: {
    title: 'Written down',
    titleUnsaved: 'The practice is over',
    text: 'Watch how you feel until tomorrow. If you feel worse, do not repeat it.',
    worse: 'That is enough for today. If it stays heavy, talk to someone close to you or to a specialist.',
    notes: 'Open the notes',
    again: 'New practice',
    home: 'Home',
  },

  later: {
    title: 'Some time has passed since the practice. How are you now?',
    practice: (date: string) => `Practice of ${date}`,
    done: 'Done',
    saved: 'Saved',
    worse: 'You feel worse than before the practice. It is better not to repeat it. Talk to someone close to you or to a specialist.',
  },
  reminder: { title: 'Saccada', body: 'How are you now? A short check-in is waiting.' },

  notes: {
    empty: 'Notes about your sets will appear here.',
    about: 'The notes stay on this device. They show how you tolerate the practice. They cannot prove that it helps.',
    status: { started: 'In progress', completed: 'Completed', stopped: 'Stopped', interrupted: 'Interrupted' } as Record<LabStatus, string>,
    reason: {
      enough: 'that was enough', worse: 'felt worse', discomfort: 'discomfort', distracted: 'distracted', technical: 'the app was closed',
    } as Record<LabStopReason, string>,
    sets: (sets: number, passes: number) => `Sets: ${sets} · Passes: ${passes}`,
    frame: (ms: string) => `Smoothness: frame p95 ${ms} ms`,
    distress: (before: string, after: string) => `Distress: ${before} → ${after}`,
    laterPending: (date: string) => `Check-in planned for ${date}`,
    laterAnswer: { '1h': 'In an hour', next_day: 'The next day' } as Record<string, string>,
    skipped: 'skipped',
    remove: 'Delete',
    removeConfirm: 'Delete this note?',
    keep: 'Keep',
    export: 'Export JSON',
    includeNotes: 'Include personal notes',
    exportFailed: 'The file could not be exported.',
  },
}

export type EmdrCopy = typeof en

const ru: EmdrCopy = {
  title: 'EMDR-сеты',
  homeTitle: 'EMDR-сеты',
  homeDetail: 'Билатеральная стимуляция',
  checkWaiting: 'Ждёт отметка',
  historyLink: 'Лабораторные записки EMDR',
  practiceTab: 'Практика',
  notesTab: 'Записки',
  loading: 'Открываем записки…',
  saveFailed: 'Не удалось сохранить на этом устройстве. Практика работает, но записки не останется.',
  skip: 'Пропустить',

  consent: {
    title: 'Это эксперимент, и вы проводите его на себе',
    paragraphs: [
      'Движение и звук здесь похожи на стимуляцию в EMDR. Это не терапия и не медицинское устройство.',
      'Мы не знаем, как отреагируете вы. Предполагаем, что короткая практика чаще всего почти ничего не меняет, но это не доказано. Могут подняться тяжёлые воспоминания, тревога, головокружение, иногда спустя часы.',
      'Начните с двух-трёх минут. Наблюдайте за собой во время практики и до следующего дня. Стало хуже — остановитесь и не повторяйте.',
      'При эпилепсии, психозе, диссоциации, тяжёлой травме или мыслях о самоубийстве не практикуйте без специалиста.',
      'Решение попробовать и риск вы берёте на себя. Записки помогут заметить перемены.',
    ],
    age: 'Мне исполнилось 18 лет',
    accept: 'Понимаю, попробую',
    more: 'Подробнее',
    stopTitle: 'Как остановиться',
    stop: 'Коснитесь экрана в любом месте, и сет сразу остановится: движение, звук и вибрация. Каждый следующий сет начинается, только когда вы нажмёте кнопку.',
    groundingTitle: 'Если станет тяжело',
    dataTitle: 'Что сохраняется',
    data: 'Соглашение и записки остаются на этом устройстве. Наружу они попадут, только если вы сами экспортируете файл.',
    crisis: 'Если вам угрожает опасность или вы думаете о самоубийстве, не начинайте. Позвоните в экстренную службу или близкому человеку.',
  },

  distressNow: 'Беспокойство сейчас',
  distressAfter: 'Беспокойство после',
  distressLow: '0 — спокойно',
  distressHigh: '10 — сильнее не бывает',
  preCheckHint: 'Одно касание, и можно начинать.',
  changeQuestion: 'Как вы сейчас по сравнению с началом?',
  change: {
    '-3': 'Сильно хуже', '-2': 'Хуже', '-1': 'Немного хуже', '0': 'Так же', '1': 'Немного лучше', '2': 'Лучше', '3': 'Сильно лучше',
  },

  settings: {
    title: 'Настройки сета',
    passes: 'Проходы',
    passesHint: 'Один проход — это в обе стороны и обратно.',
    cycle: 'Длительность прохода',
    seconds: value => `${value} с`,
    total: seconds => `Сет длится около ${seconds} с`,
    direction: 'Направление',
    directions: { horizontal: 'Горизонталь', diagonal: 'Диагональ', vertical: 'Вертикаль' },
    amplitude: 'Размах',
    dotSize: 'Размер точки',
    sound: 'Звук',
    volume: 'Громкость',
    test: 'Проверить: левое ухо, правое ухо',
    testStop: 'Остановить проверку',
    ears: { left: 'Левое ухо', right: 'Правое ухо' },
    verticalSound: 'При вертикальном движении звук остаётся в центре.',
    bluetooth: 'Bluetooth-наушники играют с задержкой, и звук может отставать от точки. С проводными они идут вместе.',
    haptics: 'Вибрация',
    hapticsHint: 'Один телефон вибрирует целиком. Вы чувствуете ритм разворотов, а не лево и право.',
    hapticsMissing: 'Это устройство не умеет вибрировать.',
  },

  ready: {
    title: 'Готово к сету',
    how: 'Следите за точкой глазами, голова неподвижна. Держите в уме повседневное беспокойство, а не самое тяжёлое воспоминание: для него нужен терапевт.',
    stop: 'Коснитесь экрана в любом месте, чтобы сразу остановиться.',
    landscape: 'Держите телефон горизонтально: размах будет шире.',
    start: set => `Начать сет ${set}`,
  },
  stopSet: 'Остановить сет',

  between: {
    title: set => `Сет ${set} завершён`,
    passes: (done, planned) => `Проходов: ${done} из ${planned}`,
    user: 'Вы его остановили.',
    system: 'Его прервал звонок, другое приложение или погасший экран. Сам он не продолжится.',
    pause: 'Вдохните. Что вы замечаете?',
    check: 'Отметить самочувствие',
    next: set => `Продолжить (сет ${set})`,
    ground: 'Заземлиться',
    finish: 'Завершить и записать',
    worse: 'Стало тяжелее. Ещё один сет сейчас не нужен. Сначала заземлитесь.',
  },

  grounding: {
    title: 'Вернитесь сюда, в комнату',
    steps: [
      ['5', 'вещей, которые вы видите'],
      ['4', 'вещи, которых можете коснуться'],
      ['3', 'звука вокруг'],
      ['2', 'запаха'],
      ['1', 'медленный выдох'],
    ],
    calmer: 'Мне спокойнее',
    leave: 'Выйти из практики',
    help: 'Если не отпускает, позвоните близкому человеку или специалисту. Если вам угрожает опасность, звоните в экстренную службу.',
  },

  post: {
    title: 'Как вы сейчас?',
    effects: 'Что вы заметили?',
    effectsHint: 'Выберите, насколько сильно.',
    severity: { 1: 'слабо', 2: 'заметно', 3: 'сильно' },
    note: 'Личная заметка',
    noteHint: 'Хранится только на вашем устройстве и не попадает в экспорт по умолчанию.',
    later: 'Спросить ещё раз',
    laterChoices: { none: 'Не напоминать', next_day: 'Завтра', '1h': 'Через час' },
    laterHint: 'Если уведомления недоступны, вопрос дождётся вас на этой странице.',
    save: 'Сохранить',
    skip: 'Закончить без ответов',
  },
  effects: {
    anxiety: 'Тревога', memories: 'Тяжёлые воспоминания', dizziness: 'Головокружение', nausea: 'Тошнота', headache: 'Головная боль',
    eye_strain: 'Усталость глаз', unreality: 'Ощущение нереальности', other: 'Что-то другое',
  },

  complete: {
    title: 'Записано',
    titleUnsaved: 'Практика закончена',
    text: 'Понаблюдайте за собой до завтра. Если станет хуже, не повторяйте.',
    worse: 'На сегодня достаточно. Если тяжесть не проходит, поговорите с близким человеком или специалистом.',
    notes: 'Открыть записки',
    again: 'Новая практика',
    home: 'На главную',
  },

  later: {
    title: 'Прошло время после практики — как вы сейчас?',
    practice: date => `Практика ${date}`,
    done: 'Готово',
    saved: 'Сохранено',
    worse: 'Вам хуже, чем до практики. Лучше её не повторять. Поговорите с близким человеком или специалистом.',
  },
  reminder: { title: 'Saccada', body: 'Как вы сейчас? Вас ждёт короткая отметка.' },

  notes: {
    empty: 'Здесь появятся записки о ваших сетах.',
    about: 'Записки остаются на этом устройстве. Они показывают, как вы переносите практику. Доказать, что она помогает, они не могут.',
    status: { started: 'Идёт', completed: 'Завершена', stopped: 'Остановлена', interrupted: 'Прервана' },
    reason: {
      enough: 'достаточно', worse: 'стало хуже', discomfort: 'дискомфорт', distracted: 'отвлекли', technical: 'приложение закрылось',
    },
    sets: (sets, passes) => `Сетов: ${sets} · Проходов: ${passes}`,
    frame: ms => `Плавность: p95 кадра ${ms} мс`,
    distress: (before, after) => `Беспокойство: ${before} → ${after}`,
    laterPending: date => `Отметка запланирована на ${date}`,
    laterAnswer: { '1h': 'Через час', next_day: 'На следующий день' },
    skipped: 'пропущено',
    remove: 'Удалить',
    removeConfirm: 'Удалить эту записку?',
    keep: 'Оставить',
    export: 'Экспортировать JSON',
    includeNotes: 'Включить личные заметки',
    exportFailed: 'Не удалось экспортировать файл.',
  },
}

/** `lang` is the language of the returned text, which can differ from the interface. */
export function getEmdrCopy(locale: Locale): { copy: EmdrCopy; lang: 'ru' | 'en' } {
  return locale === 'ru' ? { copy: ru, lang: 'ru' } : { copy: en, lang: 'en' }
}
