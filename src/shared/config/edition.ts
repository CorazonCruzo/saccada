/** Android builds always ship the Atlantis edition, offline and without camera tracking. */
export const isAndroidBuild = import.meta.env.MODE === 'android'

/** The established design remains the default web build unless VITE_EDITION=atlantis or Android. */
export const isAtlantis = import.meta.env.VITE_EDITION === 'atlantis' || isAndroidBuild
