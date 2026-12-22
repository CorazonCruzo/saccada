export type Locale = 'en' | 'ru' | 'es' | 'de' | 'fr' | 'pt' | 'ja' | 'hi' | 'ta' | 'zh' | 'bn'

export const locales: Locale[] = ['en', 'ru', 'es', 'de', 'fr', 'pt', 'ja', 'hi', 'ta', 'zh', 'bn']

export const localeNames: Record<Locale, string> = {
  en: 'English',
  ru: 'Русский',
  es: 'Español',
  de: 'Deutsch',
  fr: 'Fran\u00E7ais',
  pt: 'Portugu\u00EAs',
  ja: '日本語',
  hi: 'हिन्दी',
  ta: 'தமிழ்',
  zh: '中文',
  bn: 'বাংলা',
}

export interface PatternTranslation {
  name: string
  description: string
  instruction: string
  effect: string
  soundProfile: string
  origins: string
  benefits: string[]
  phases: (string | null)[]
  evidenceDescription: string
}

export interface Translation {
  common: {
    cancel: string
    back: string
    goHome: string
    showMore: string
  }
  home: {
    practices: string
    quickStart: string
    library: string
    favorites: string
    noFavorites: string
    guide: string
    install: string
    preview: string
    aboutLink: string
  }
  gaze: {
    link: string
    title: string
    motion: string
    still: string
    privacy: string
    demo: string
    near: string
    far: string
    setup: string
    waiting: string
    retry: string
    copied: string
    brave: string
    missing: string
    busy: string
    insecure: string
    startup: string
  }
  onboarding: {
    slides: Array<{ title: string; body: string }>
    prev: string
    next: string
    getStarted: string
    skip: string
  }
  session: {
    pause: string
    stop: string
    paused: string
    sessionComplete: string
    resume: string
    headphones: string
    keyHints: string
    hideGuide: string
    showGuide: string
  }
  results: {
    title: string
    noData: string
    duration: string
    status: string
    completed: string
    endedEarly: string
    pattern: string
    audio: string
    heatmapPlaceholder: string
    enableCameraHint: string
    heatmapTitle: string
    exportPng: string
    gazePoints: string
    notePlaceholder: string
    addNote: string
    repeatSession: string
    newSession: string
    showGazeMap: string
    hideGazeMap: string
  }
  preSession: {
    start: string
    howTo: string
    effects: string
    recommended: string
    advancedSettings: string
    learnMore: string
    soundProfile: string
    sensitivityWarning: string
    sensitivityDetails: string
    dontShowAgain: string
  }
  sessionSettings: {
    fire: {
      sun: string
      helios: string
      bonfire: string
      spire: string
      candle: string
      bindu: string
    }
    title: string
    timerMode: string
    stopwatchMode: string
    duration: string
    unlimited: string
    speed: string
    visualScale: string
    visualScaleHint: string
    sound: string
    listen: string
    stopSample: string
    bellsOnly: string
    bellGuide: string
    volume: string
    headphonesRecommended: string
    haptic: string
    guided: string
    eyeTracking: string
    calibrationNeeded: string
    calibrated: string
    recalibrate: string
    cameraNotAvailable: string
    cameraDenied: string
    beginSession: string
    background: string
    backgroundRotation: string
    rotationNone: string
    rotationCW: string
    rotationCCW: string
    resetBackground: string
  }
  calibration: {
    title: string
    intro: string
    howItWorks: string
    step1: string
    step2: string
    step2Gaze: string
    step3: string
    forBestResults: string
    tip1: string
    tip2: string
    tip3: string
    tip4: string
    begin: string
    validationLabel: string
    calibrationLabel: string
    clicks: string
    readingGaze: string
    lookAtDot: string
    complete: string
    noGazeData: string
    avgError: string
    accuracy: string
    excellent: string
    good: string
    low: string
    adaptiveNote: string
    goodNote: string
    lowNote: string
    continueToSession: string
    backToHome: string
    cameraAccessDenied: string
    initFailed: string
    modeGaze: string
    modeClick: string
    faceNotDetected: string
    smallScreenTitle: string
    smallScreenMessage: string
  }
  notFound: {
    title: string
    message: string
    back: string
  }
  categories: {
    all: string
    drishti: string
    emdr: string
    sleep: string
  }
  patternInfo: {
    howToPractice: string
    whatToExpect: string
    origins: string
    benefits: string
    headphonesNote: string
    evidenceLevel: string
  }
  evidenceLevel: {
    researched: string
    preliminary: string
    hypothesis: string
  }
  reflection: {
    title: string
    skip: string
    save: string
    notePlaceholder: string
    question: {
      calming: string
      activating: string
      focusing: string
      processing: string
    }
    ratingLabels: string[]
  }
  history: {
    title: string
    empty: string
    totalSessions: string
    totalTime: string
    mostUsed: string
    streak: string
    streakDays: string
    deleteSession: string
    deleteConfirm: string
    completed: string
    endedEarly: string
    noRating: string
    periodWeek: string
    periodMonth: string
    periodAll: string
    periodCustom: string
    customFrom: string
    customTo: string
    noResults: string
    avgRating: string
    showMore: string
    showLess: string
    bestPattern: string
    completionRate: string
    avgDuration: string
    preferredTime: string
    timeMorning: string
    timeAfternoon: string
    timeEvening: string
    timeNight: string
    calendarTitle: string
    calendarToday: string
    calendarSession: string
    calendarSessions: string
    weekdayMo: string
    weekdayTu: string
    weekdayWe: string
    weekdayTh: string
    weekdayFr: string
    weekdaySa: string
    weekdaySu: string
    legendLess: string
    legendMore: string
    longestStreak: string
    yesterday: string
    focus: string
    periodToday: string
    editNote: string
    noNote: string
    cameraOff: string
    avgFocus: string
  }
  settingsPage: {
    title: string
    language: string
    theme: string
    themeLight: string
    themeDark: string
    themeSystem: string
  }
  trajectory: {
    horizontal: string
    vertical: string
    circular: string
    diagonal: string
    figure8: string
    fixation: string
  }
  audioMode: {
    bilateral: string
    binaural: string
    drone: string
    rhythmic: string
  }
  weeklyGoal: {
    title: string
    description: string
    noGoal: string
    save: string
    thisWeek: string
    reached: string
    weeksInRow: string
    goalStreak: string
    milestone: string
    days: string
    daysPerWeek: string
  }
  about: {
    title: string
    ideaTitle: string
    ideaBody: string
    soundTitle: string
    soundBody: string
    eyeTrackingTitle: string
    eyeTrackingBody: string
    evidenceTitle: string
    evidenceBody: string
    controlsTitle: string
    controlsBody: string
    privacyTitle: string
    privacyBody: string
    authorTitle: string
    authorName: string
    authorBody: string
    supportTitle: string
    supportBody: string
    starOnGithub: string
    feedbackTitle: string
    feedbackBody: string
    openIssue: string
    disclaimer: string
  }
  hints: {
    hint_eye_tracking: string
    hint_session_controls: string
    hint_post_session: string
    hint_advanced_settings: string
    hint_landscape_mobile: string
  }
  backgroundName: Record<string, string>
  pattern: Record<string, PatternTranslation>
}
