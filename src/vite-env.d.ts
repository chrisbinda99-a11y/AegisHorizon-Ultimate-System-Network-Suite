/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BUILD_CHANNEL?: 'public' | 'internal-dev';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
