/** True in the offline Android Capacitor build — removes camera/MediaPipe eye tracking. */
export const isAndroidBuild = import.meta.env.MODE === 'android'

/** Atlantis 3D sanctuary is the default web & Android edition; opt out with VITE_EDITION=classic. */
export const isAtlantis = import.meta.env.VITE_EDITION !== 'classic' || isAndroidBuild
