interface Meta {
  title: string
  description: string
}

export type PageKey = 'home' | 'emdr' | 'about' | 'history' | 'settings'

/** What a search engine shows. Describes the app and promises nothing about health. */
export const pageMeta: Record<PageKey, { en: Meta; ru: Meta }> = {
  home: {
    // The same as in index.html, which is read before the app starts.
    en: {
      title: 'Saccada — Eye Movement & EMDR-style Bilateral Practice',
      description: 'Free, open-source eye movement practice with EMDR-style bilateral stimulation. Follow a moving light with sound and haptics, right in your browser, no account needed.',
    },
    ru: {
      title: 'Saccada — практики движения глаз и билатеральная стимуляция',
      description: 'Бесплатные практики движения глаз с открытым кодом. Следите за светом под звук и вибрацию прямо в браузере, без регистрации.',
    },
  },
  emdr: {
    en: {
      title: 'EMDR sets — Saccada',
      description: 'Short sets of EMDR-style bilateral stimulation: a moving dot, sound from side to side and vibration. Stop with one touch and keep private notes on your device.',
    },
    ru: {
      title: 'EMDR-сеты — Saccada',
      description: 'Короткие сеты билатеральной стимуляции в стиле EMDR: движущаяся точка, звук слева и справа, вибрация. Остановка одним касанием, записки остаются на устройстве.',
    },
  },
  about: {
    en: {
      title: 'About — Saccada',
      description: 'Where the eye movement practices come from, what is known about them, how the sound and the camera work, and what happens to your data.',
    },
    ru: {
      title: 'О проекте — Saccada',
      description: 'Откуда взялись практики движения глаз, что о них известно, как устроены звук и камера и что происходит с вашими данными.',
    },
  },
  history: {
    en: {
      title: 'History — Saccada',
      description: 'Your past practices, kept only on this device: calendar, duration, your ratings and notes.',
    },
    ru: {
      title: 'История — Saccada',
      description: 'Ваши прошлые практики хранятся только на этом устройстве: календарь, длительность, оценки и заметки.',
    },
  },
  settings: {
    en: {
      title: 'Settings — Saccada',
      description: 'Theme, language, the agreement and the export of your own data.',
    },
    ru: {
      title: 'Настройки — Saccada',
      description: 'Тема, язык, соглашение и экспорт ваших данных.',
    },
  },
}
