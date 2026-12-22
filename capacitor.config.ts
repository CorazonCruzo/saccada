import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.corazoncruzo.saccada',
  appName: 'Saccada',
  webDir: 'dist-android',
  backgroundColor: '#090b15',
  server: {
    androidScheme: 'https',
    hostname: 'localhost',
  },
  android: {
    backgroundColor: '#090b15',
    allowMixedContent: false,
    captureInput: false,
    webContentsDebuggingEnabled: false,
  },
}

export default config
