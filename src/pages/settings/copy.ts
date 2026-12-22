import { pickReviewed } from '@/features/safety'
import type { Locale } from '@/shared/lib/i18n'

const en = {
  title: 'Privacy, agreement and data',
  agreement: 'Agreement',
  accepted: (date: string, version: string) => `Accepted on ${date}, version ${version}`,
  outdated: (version: string) => `An earlier version was accepted (${version}). You will be asked again before the next practice.`,
  missing: 'Not accepted yet',
  view: 'Read the agreement',
  reset: 'Withdraw the agreement',
  resetFailed: 'The agreement could not be withdrawn.',
  data: 'Your data',
  dataHint: 'The file is made on this device, and the app sends it nowhere. It does not include gaze coordinates.',
  export: 'Export notes and history (JSON)',
  includeNotes: 'Include personal notes',
  empty: 'There is nothing to export yet.',
  exportFailed: 'The file could not be exported.',
  android: 'Offline version for Android: the app has no access to the internet or the camera, and no cloud backup.',
  themeSolar: 'By the sun',
  themeSolarHint: 'Dawn hall from 7:00 to 19:00, night hall after dusk.',
}

const ru: typeof en = {
  title: 'Приватность, согласие и данные',
  agreement: 'Соглашение',
  accepted: (date, version) => `Принято ${date}, версия ${version}`,
  outdated: version => `Принята прежняя версия (${version}). Спросим ещё раз перед следующей практикой.`,
  missing: 'Ещё не принято',
  view: 'Просмотреть текст соглашения',
  reset: 'Сбросить согласие',
  resetFailed: 'Не удалось сбросить согласие.',
  data: 'Ваши данные',
  dataHint: 'Файл создаётся на этом устройстве, приложение никуда его не отправляет. Координат взгляда в нём нет.',
  export: 'Экспортировать записки и историю (JSON)',
  includeNotes: 'Включить личные заметки',
  empty: 'Пока нечего экспортировать.',
  exportFailed: 'Не удалось экспортировать файл.',
  android: 'Офлайн-версия для Android: в приложении нет доступа в интернет, камеры и облачного резервного копирования.',
  themeSolar: 'По солнцу',
  themeSolarHint: 'Рассветный зал с 7:00 до 19:00, ночной — после заката.',
}

export function getPrivacyCopy(locale: Locale) {
  return pickReviewed(locale, { en, ru })
}
