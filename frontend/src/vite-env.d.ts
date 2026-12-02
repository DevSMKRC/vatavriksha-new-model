/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_UAM_SUPABASE_URL?: string;
  readonly VITE_UAM_SUPABASE_ANON_KEY?: string; // anon key only; RLS still applies
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
