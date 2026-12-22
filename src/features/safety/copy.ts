import type { Locale } from '@/shared/lib/i18n'

/**
 * Consent, self-check and grounding, shared by the twelve practices and the
 * EMDR sets. Only in English and Russian: the other languages show English on
 * purpose, a consent text must not go out in an unreviewed translation.
 */
export const safetyEn = {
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
    stop: 'In an EMDR set, touch the screen anywhere: movement, sound and vibration stop at once, and the next set starts only when you press the button. In the other practices, touch the screen and press pause or the cross. On a keyboard, press Escape.',
    groundingTitle: 'If it gets heavy',
    dataTitle: 'What is saved',
    data: 'This agreement, your notes and the history stay on this device. They leave it only if you export the file yourself.',
    crisis: 'If you are in danger or thinking about suicide, do not start. Call the emergency services or someone close to you.',
  },

  distressNow: 'Distress right now',
  distressLow: '0: calm',
  distressHigh: '10: the worst it can be',
  changeQuestion: 'How are you now compared with the start?',
  change: {
    '-3': 'Much worse', '-2': 'Worse', '-1': 'A little worse', '0': 'The same', '1': 'A little better', '2': 'Better', '3': 'Much better',
  } as Record<string, string>,

  grounding: {
    title: 'Come back to the room',
    steps: [
      ['5', 'things you can see'],
      ['4', 'things you can touch'],
      ['3', 'sounds you can hear'],
      ['2', 'smells you notice'],
      ['1', 'slow breath out'],
    ],
    start: 'Ground yourself (5-4-3-2-1)',
    calmer: 'I feel calmer',
    help: 'If it does not ease, call someone close to you or a specialist. If you are in danger, call the emergency services.',
  },
  worse: 'You feel worse. Do not repeat the practice today. If it stays heavy, talk to someone close to you or to a specialist.',
}

export type SafetyCopy = typeof safetyEn

export const safetyRu: SafetyCopy = {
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
    stop: 'В EMDR-сете коснитесь экрана в любом месте: движение, звук и вибрация сразу остановятся, а следующий сет начнётся, только когда вы нажмёте кнопку. В остальных практиках коснитесь экрана и нажмите паузу или крестик. На клавиатуре нажмите Escape.',
    groundingTitle: 'Если станет тяжело',
    dataTitle: 'Что сохраняется',
    data: 'Соглашение, записки и история остаются на этом устройстве. Наружу они попадут, только если вы сами экспортируете файл.',
    crisis: 'Если вам угрожает опасность или вы думаете о самоубийстве, не начинайте. Позвоните в экстренную службу или близкому человеку.',
  },

  distressNow: 'Беспокойство сейчас',
  distressLow: '0 — спокойно',
  distressHigh: '10 — сильнее не бывает',
  changeQuestion: 'Как вы сейчас по сравнению с началом?',
  change: {
    '-3': 'Сильно хуже', '-2': 'Хуже', '-1': 'Немного хуже', '0': 'Так же', '1': 'Немного лучше', '2': 'Лучше', '3': 'Сильно лучше',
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
    start: 'Заземлиться (5-4-3-2-1)',
    calmer: 'Мне спокойнее',
    help: 'Если не отпускает, позвоните близкому человеку или специалисту. Если вам угрожает опасность, звоните в экстренную службу.',
  },
  worse: 'Вам стало хуже. Не повторяйте практику сегодня. Если тяжесть не проходит, поговорите с близким человеком или специалистом.',
}

/** Picks a text for the languages we have reviewed. `lang` is the language of the result. */
export function pickReviewed<T>(locale: Locale, texts: { en: T; ru: T }): { copy: T; lang: 'ru' | 'en' } {
  return locale === 'ru' ? { copy: texts.ru, lang: 'ru' } : { copy: texts.en, lang: 'en' }
}

export function getSafetyCopy(locale: Locale) {
  return pickReviewed(locale, { en: safetyEn, ru: safetyRu })
}
