import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'

/** Deterministic positive 31-bit integer notification ID from a LabRecord id. */
function hashNotificationId(recordId: string): number {
  let hash = 2166136261
  for (let i = 0; i < recordId.length; i++) {
    hash ^= recordId.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (Math.abs(hash) % 2_000_000_000) + 1
}

/**
 * Schedules one neutral local reminder for a delayed lab note check-in.
 * On web, returns false (the app surfaces pending check-ins when opened).
 */
export async function scheduleLabReminder(
  recordId: string,
  title: string,
  body: string,
  dueAtIso: string,
): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false
  const at = new Date(dueAtIso)
  if (!Number.isFinite(at.getTime()) || at.getTime() <= Date.now()) return false

  try {
    const perms = await LocalNotifications.checkPermissions()
    if (perms.display !== 'granted') {
      const requested = await LocalNotifications.requestPermissions()
      if (requested.display !== 'granted') return false
    }
    const id = hashNotificationId(recordId)
    await LocalNotifications.cancel({ notifications: [{ id }] }).catch(() => {})
    await LocalNotifications.schedule({
      notifications: [{
        id,
        title,
        body,
        schedule: { at },
        extra: { recordId },
      }],
    })
    return true
  } catch {
    return false
  }
}

export async function cancelLabReminder(recordId: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    const id = hashNotificationId(recordId)
    await LocalNotifications.cancel({ notifications: [{ id }] })
  } catch {
    // ignore
  }
}
