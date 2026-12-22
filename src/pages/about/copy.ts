import { pickReviewed } from '@/features/safety'
import type { Locale } from '@/shared/lib/i18n'

const en = {
  title: 'Practice and research, kept apart',
  intro: 'We do not know yet whether the movement of the dot matters. Notes show how you tolerate a practice; they cannot prove that it helps. So the app and the research are separate things, on three levels.',
  levels: [
    ['Saccada', 'Practices, history and notes work only on your device. The app has no server and sends nothing by itself.'],
    ['Research by choice', 'You take part only by exporting a file and uploading it to a separate site yourself. The site shows every field before sending and gives you a code that deletes the data. It is not open yet.'],
    ['Saccada Lab', 'Controlled comparisons will run in a separate app, with a published protocol and an ethics review.'],
  ],
  emdrLink: 'EMDR sets and lab notes',
}

const ru: typeof en = {
  title: 'Практика отдельно, исследование отдельно',
  intro: 'Мы пока не знаем, важно ли само движение точки. Записки показывают, как вы переносите практику, но не доказывают, что она помогает. Поэтому приложение и исследование разделены на три уровня.',
  levels: [
    ['Saccada', 'Практики, история и записки работают только на вашем устройстве. У приложения нет сервера, и само оно ничего не отправляет.'],
    ['Исследование по желанию', 'Участвовать можно, только если вы сами экспортируете файл и загрузите его на отдельный сайт. Он покажет каждое поле до отправки и даст код, по которому данные удаляются. Сайт пока не открыт.'],
    ['Saccada Lab', 'Контролируемые сравнения пойдут в отдельном приложении, по опубликованному протоколу и после этической экспертизы.'],
  ],
  emdrLink: 'EMDR-сеты и лабораторные записки',
}

export function getResearchCopy(locale: Locale) {
  return pickReviewed(locale, { en, ru })
}
