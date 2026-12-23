import { pickReviewed } from '@/features/safety'
import type { Locale } from '@/shared/lib/i18n'

const en = {
  title: 'Practice and self-observation',
  intro: 'We do not know yet whether the movement of the dot itself drives the effect. Personal lab notes help you notice how you tolerate a practice during and after a session — they cannot prove that it helps.',
  levels: [
    ['On your device only', 'Practices, history and lab notes stay strictly on this device. Saccada has no server, no accounts, and sends nothing by itself.'],
    ['Your data, your export', 'You can export your session history and lab notes as JSON at any time from Settings or the EMDR page. Personal text notes are excluded from exports by default unless you choose to include them.'],
  ],
  emdrLink: 'EMDR sets and lab notes',
}

const ru: typeof en = {
  title: 'Практика и личные наблюдения',
  intro: 'Мы пока не знаем, важно ли само движение точки. Личные заметки помогают отследить, как вы переносите практику во время и после сессии, но не доказывают, что она помогает.',
  levels: [
    ['Только на вашем устройстве', 'Практики, история и заметки хранятся только на этом устройстве. У Saccada нет сервера, аккаунтов и фоновой отправки данных.'],
    ['Ваш экспорт в JSON', 'Историю сессий и заметки можно в любой момент выгрузить в JSON из настроек или со страницы EMDR. Личные текстовые заметки не попадают в файл по умолчанию, пока вы сами их не включите.'],
  ],
  emdrLink: 'EMDR-сеты и лабораторные записки',
}

export function getResearchCopy(locale: Locale) {
  return pickReviewed(locale, { en, ru })
}
