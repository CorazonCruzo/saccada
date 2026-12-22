import { Capacitor } from '@capacitor/core'
import { Share } from '@capacitor/share'

/**
 * Exports a JSON string: native Android share sheet on Capacitor,
 * standard Blob file download on web browsers.
 */
export async function exportJsonFile(filename: string, jsonText: string, title?: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await Share.share({
      title: title ?? filename,
      text: jsonText,
      dialogTitle: title ?? filename,
    })
    return
  }

  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
