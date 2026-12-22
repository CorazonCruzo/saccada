import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

/**
 * Exports a JSON file:
 * - On Capacitor Android: writes to private app cache (requires zero storage permissions)
 *   and shares as an actual `.json` file attachment via FileProvider.
 * - On web browsers: triggers a standard Blob file download.
 */
export async function exportJsonFile(filename: string, jsonText: string, title?: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_')
    try {
      const { uri } = await Filesystem.writeFile({
        path: safeName,
        data: jsonText,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      })
      await Share.share({
        title: title ?? safeName,
        files: [uri],
        dialogTitle: title ?? safeName,
      })
      return
    } catch (error) {
      if (/cancel/i.test(String(error))) throw error
      // Fallback to text sharing if the target app rejects file URIs.
      await Share.share({
        title: title ?? safeName,
        text: jsonText,
        dialogTitle: title ?? safeName,
      })
      return
    }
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
