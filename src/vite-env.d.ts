/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_EDITION?: string
  readonly VITE_LOCAL_FACE_MODEL?: boolean
  readonly VITE_APP_VERSION?: string
  readonly VITE_APP_COMMIT?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
