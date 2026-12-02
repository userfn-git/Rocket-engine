/**
 * Pure Local Desktop Runtime Bridge (Zero External APIs)
 * Handles Tauri v2 desktop detection and local %APPDATA% / localStorage config & preset persistence.
 */

export const isTauriDesktop = (): boolean => {
  return typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);
};

export interface NativeSystemSpecs {
  os: string;
  target_arch: string;
  direct_input_polling_hz: number;
  webview2_runtime: string;
  appdata_path: string;
}

async function getTauriCore() {
  if (!isTauriDesktop()) {
    throw new Error(
      'Native Desktop Bridge Error: The application is running outside the Tauri v2 runtime. ' +
        'Please launch the program using the compiled desktop binary (Rocket-engine.exe).'
    );
  }
  return await import('@tauri-apps/api/core');
}

export async function getNativeSystemSpecs(): Promise<NativeSystemSpecs> {
  if (isTauriDesktop()) {
    const { invoke } = await getTauriCore();
    return await invoke<NativeSystemSpecs>('get_system_specs');
  }

  return {
    os: 'Windows 11 Pro 64-bit (Local Standalone Engine)',
    target_arch: 'x86_64',
    direct_input_polling_hz: 1000,
    webview2_runtime: 'Local Express + Vite Runtime',
    appdata_path: '%APPDATA%\\Rocket-engine',
  };
}

export async function loadNativeConfig(): Promise<string | null> {
  if (isTauriDesktop()) {
    const { invoke } = await getTauriCore();
    return await invoke<string | null>('load_native_config');
  }
  return typeof window !== 'undefined' ? localStorage.getItem('fnpro_unified_physics_config') : null;
}

export async function saveNativeConfig(configJson: string): Promise<boolean> {
  if (isTauriDesktop()) {
    const { invoke } = await getTauriCore();
    return await invoke<boolean>('save_native_config', { configJson });
  }
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('fnpro_unified_physics_config', configJson);
    } catch {
      // Ignore storage quota errors
    }
  }
  return true;
}

export async function loadNativePresets(): Promise<string | null> {
  if (isTauriDesktop()) {
    const { invoke } = await getTauriCore();
    return await invoke<string | null>('load_native_presets');
  }
  return typeof window !== 'undefined' ? localStorage.getItem('fnpro_native_presets') : null;
}

export async function saveNativePresets(presetsJson: string): Promise<boolean> {
  if (isTauriDesktop()) {
    const { invoke } = await getTauriCore();
    return await invoke<boolean>('save_native_presets', { presetsJson });
  }
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('fnpro_native_presets', presetsJson);
    } catch {
      // Ignore storage quota errors
    }
  }
  return true;
}
