/**
 * Logitech Hardware & LGHUB Script Synchronization Configuration
 * Targets Logitech Gaming Software / Logitech G HUB peripheral drivers (%LOCALAPPDATA%\LGHUB\scripts),
 * completely separate from Google's terminal platform ("GHub").
 */

import { recordAuditEntry } from './engineAuditLog';

export const STORAGE_KEY_GHUB_DIR = 'fnpro_ghub_mandatory_scripts_dir_v1';
export const STORAGE_KEY_LOGITECH_SYNC = 'fnpro_logitech_hardware_sync_v2';
export const DEFAULT_GHUB_SCRIPTS_DIR = '%LOCALAPPDATA%\\LGHUB\\scripts';

export type LogitechPollingRateHz = 1000 | 2000 | 4000 | 8000;

export interface LogitechDevicePreset {
  id: string;
  name: string;
  categoryAr: string;
  categoryEn: string;
  maxPollingHz: LogitechPollingRateHz;
  supportsOnboardMemory: boolean;
  defaultLuaProfileName: string;
}

export interface LogitechSyncConfig {
  vendor: 'Logitech';
  driverSuite: 'Logitech G HUB (LGHUB)';
  scriptsDirectory: string;
  deviceId: string;
  deviceName: string;
  pollingRateHz: LogitechPollingRateHz;
  luaHookEnabled: boolean;
  autoSyncOnChange: boolean;
  onboardMemoryMode: boolean;
  gameProfileName: string;
  lastSyncedAt: string;
}

export const LOGITECH_DEVICE_PRESETS: LogitechDevicePreset[] = [
  {
    id: 'logitech_g_pro_x_sl2',
    name: 'Logitech G PRO X Superlight 2',
    categoryAr: 'ماوس احترافي لاسلكي LIGHTSPEED',
    categoryEn: 'LIGHTSPEED Pro Wireless Mouse',
    maxPollingHz: 4000,
    supportsOnboardMemory: true,
    defaultLuaProfileName: 'RocketLeague_Logitech_ProX',
  },
  {
    id: 'logitech_g502_x_plus',
    name: 'Logitech G502 X Plus / Lightspeed',
    categoryAr: 'ماوس متعدد أزرار G-Key للماكرو',
    categoryEn: 'Multi-G-Key Macro Mouse',
    maxPollingHz: 1000,
    supportsOnboardMemory: true,
    defaultLuaProfileName: 'RocketLeague_Logitech_G502X',
  },
  {
    id: 'logitech_g_pro_x_60',
    name: 'Logitech G PRO X 60 / TKL Rapid',
    categoryAr: 'لوحة مفاتيح ميكانيكية احترافية KEYCONTROL',
    categoryEn: 'Pro Mechanical Keyboard (KEYCONTROL)',
    maxPollingHz: 1000,
    supportsOnboardMemory: true,
    defaultLuaProfileName: 'RocketLeague_Logitech_Pro60',
  },
  {
    id: 'logitech_g915_x',
    name: 'Logitech G915 X LIGHTSPEED',
    categoryAr: 'لوحة مفاتيح بأزرار G1–G5 مخصصة',
    categoryEn: 'Low-Profile G1–G5 Macro Keyboard',
    maxPollingHz: 1000,
    supportsOnboardMemory: true,
    defaultLuaProfileName: 'RocketLeague_Logitech_G915X',
  },
];

export const DEFAULT_LOGITECH_SYNC_CONFIG: LogitechSyncConfig = {
  vendor: 'Logitech',
  driverSuite: 'Logitech G HUB (LGHUB)',
  scriptsDirectory: DEFAULT_GHUB_SCRIPTS_DIR,
  deviceId: LOGITECH_DEVICE_PRESETS[0].id,
  deviceName: LOGITECH_DEVICE_PRESETS[0].name,
  pollingRateHz: 1000,
  luaHookEnabled: true,
  autoSyncOnChange: true,
  onboardMemoryMode: false,
  gameProfileName: 'RocketLeague_Logitech_ProX',
  lastSyncedAt: new Date(0).toISOString(),
};

export interface GHubDirectoryPreset {
  id: string;
  labelAr: string;
  labelEn: string;
  path: string;
  descAr: string;
  descEn: string;
  isRecommended?: boolean;
}

export const GHUB_DIRECTORY_PRESETS: GHubDirectoryPreset[] = [
  {
    id: 'default_localappdata',
    labelAr: 'المسار القياسي لـ Logitech LGHUB (%LOCALAPPDATA%)',
    labelEn: 'Default Logitech LGHUB AppData (%LOCALAPPDATA%)',
    path: '%LOCALAPPDATA%\\LGHUB\\scripts',
    descAr: 'المسار الرسمي لبرنامج عتاد Logitech (LGHUB) في نظام Windows 10/11 للمستخدم الحالي.',
    descEn: 'Official standard directory used by Logitech G HUB hardware driver on Windows 10/11.',
    isRecommended: true,
  },
  {
    id: 'system_programdata',
    labelAr: 'مسار النظام المشترك لـ Logitech (C:\\ProgramData)',
    labelEn: 'Logitech Shared ProgramData (C:\\ProgramData)',
    path: 'C:\\ProgramData\\LGHUB\\scripts',
    descAr: 'مسار البيانات العامة للنظام لتعريفات Logitech للأجهزة متعددة الحسابات.',
    descEn: 'Shared system-wide ProgramData path for Logitech hardware scripts.',
  },
  {
    id: 'explicit_userprofile',
    labelAr: 'المسار الصريح لمستخدم Windows (%USERPROFILE%)',
    labelEn: 'Explicit UserProfile AppData (%USERPROFILE%)',
    path: '%USERPROFILE%\\AppData\\Local\\LGHUB\\scripts',
    descAr: 'مسار صريح لسكريبتات Logitech لتفادي أخطاء اختصارات المتغيرات البيئية.',
    descEn: 'Explicit profile-based Logitech scripts directory avoiding alias resolution issues.',
  },
  {
    id: 'program_files_install',
    labelAr: 'مجلد تثبيت برنامج Logitech (%ProgramFiles%)',
    labelEn: 'Logitech Program Files Directory (%ProgramFiles%)',
    path: '%ProgramFiles%\\LGHUB\\scripts',
    descAr: 'المسار المباشر داخل مجلد التثبيت الرئيسي لبرنامج Logitech في ويندوز 64-بت.',
    descEn: 'Direct path inside the core 64-bit Logitech installation folder.',
  }
];

/**
 * Validates a candidate Logitech LGHUB scripts directory path.
 * Checks for non-empty string, forbidden characters, and valid Windows path structure.
 */
export function validateGHubDirectoryPath(rawPath: string): { isValid: boolean; errorAr?: string; errorEn?: string } {
  if (!rawPath || !rawPath.trim()) {
    return {
      isValid: false,
      errorAr: 'مسار مجلد سكريبتات Logitech (LGHUB) إلزامي ولا يمكن تركه فارغاً.',
      errorEn: 'Logitech (LGHUB) script directory path is mandatory and cannot be empty.'
    };
  }

  const cleaned = rawPath.trim();

  if (cleaned.length < 3) {
    return {
      isValid: false,
      errorAr: 'المسار المدخل قصير جداً، يرجى كتابة مسار Windows صحيح.',
      errorEn: 'Path is too short. Please enter a valid Windows directory path.'
    };
  }

  const illegalChars = /[<>"|?*]/;
  if (illegalChars.test(cleaned)) {
    return {
      isValid: false,
      errorAr: 'يحتوي المسار على رموز غير مسموح بها في أنظمة ويندوز مثل (< > " | ? *).',
      errorEn: 'Path contains illegal Windows characters such as (< > " | ? *).'
    };
  }

  const validStart = /^([a-zA-Z]:\\|%[a-zA-Z0-9_()]+%|\\\\|\\)/i;
  if (!validStart.test(cleaned)) {
    return {
      isValid: false,
      errorAr: 'يجب أن يبدأ المسار بحرف القرص (مثال C:\\) أو متغير بيئي (مثال %LOCALAPPDATA%).',
      errorEn: 'Path must start with a drive letter (e.g. C:\\) or environment variable (e.g. %LOCALAPPDATA%).'
    };
  }

  return { isValid: true };
}

export const validateLogitechDirectoryPath = validateGHubDirectoryPath;

/**
 * Normalizes a Windows path by replacing forward slashes with backslashes
 * and trimming trailing slashes.
 */
export function normalizeWindowsPath(path: string): string {
  if (!path) return DEFAULT_GHUB_SCRIPTS_DIR;
  let normalized = path.trim().replace(/\//g, '\\');
  if (normalized.length > 3 && normalized.endsWith('\\')) {
    normalized = normalized.slice(0, -1);
  }
  return normalized;
}

/**
 * Retrieves the currently active mandatory Logitech (LGHUB) script directory.
 */
export function getMandatoryGHubScriptDir(): string {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_GHUB_DIR);
      if (stored && stored.trim()) {
        const validation = validateGHubDirectoryPath(stored);
        if (validation.isValid) {
          return normalizeWindowsPath(stored);
        }
      }
    } catch (e) {
      console.warn('Could not read Logitech directory from localStorage:', e);
    }
  }
  return DEFAULT_GHUB_SCRIPTS_DIR;
}

export function getLogitechSyncConfig(): LogitechSyncConfig {
  const activeDir = getMandatoryGHubScriptDir();
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_LOGITECH_SYNC);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LogitechSyncConfig>;
        const preset =
          LOGITECH_DEVICE_PRESETS.find((d) => d.id === parsed.deviceId) ||
          LOGITECH_DEVICE_PRESETS[0];
        const validPoll: LogitechPollingRateHz =
          parsed.pollingRateHz === 1000 ||
          parsed.pollingRateHz === 2000 ||
          parsed.pollingRateHz === 4000 ||
          parsed.pollingRateHz === 8000
            ? parsed.pollingRateHz
            : 1000;
        return {
          vendor: 'Logitech',
          driverSuite: 'Logitech G HUB (LGHUB)',
          scriptsDirectory: activeDir,
          deviceId: preset.id,
          deviceName: preset.name,
          pollingRateHz: validPoll,
          luaHookEnabled: parsed.luaHookEnabled ?? true,
          autoSyncOnChange: parsed.autoSyncOnChange ?? true,
          onboardMemoryMode: parsed.onboardMemoryMode ?? false,
          gameProfileName:
            typeof parsed.gameProfileName === 'string' && parsed.gameProfileName.trim()
              ? parsed.gameProfileName.trim()
              : preset.defaultLuaProfileName,
          lastSyncedAt:
            typeof parsed.lastSyncedAt === 'string'
              ? parsed.lastSyncedAt
              : new Date().toISOString(),
        };
      }
    } catch {
      // Fall back to default
    }
  }
  return {
    ...DEFAULT_LOGITECH_SYNC_CONFIG,
    scriptsDirectory: activeDir,
  };
}

export function setLogitechSyncConfig(
  patch: Partial<Omit<LogitechSyncConfig, 'vendor' | 'driverSuite'>>
): { success: boolean; config?: LogitechSyncConfig; error?: string; errorAr?: string } {
  const current = getLogitechSyncConfig();
  const nextDir = patch.scriptsDirectory !== undefined ? patch.scriptsDirectory : current.scriptsDirectory;
  const validation = validateGHubDirectoryPath(nextDir);
  if (!validation.isValid) {
    return { success: false, error: validation.errorEn, errorAr: validation.errorAr };
  }

  const normalizedDir = normalizeWindowsPath(nextDir);
  const matchedPreset =
    LOGITECH_DEVICE_PRESETS.find((d) => d.id === (patch.deviceId || current.deviceId)) ||
    LOGITECH_DEVICE_PRESETS[0];

  const nextConfig: LogitechSyncConfig = {
    vendor: 'Logitech',
    driverSuite: 'Logitech G HUB (LGHUB)',
    scriptsDirectory: normalizedDir,
    deviceId: matchedPreset.id,
    deviceName: matchedPreset.name,
    pollingRateHz: patch.pollingRateHz || current.pollingRateHz,
    luaHookEnabled: patch.luaHookEnabled ?? current.luaHookEnabled,
    autoSyncOnChange: patch.autoSyncOnChange ?? current.autoSyncOnChange,
    onboardMemoryMode: patch.onboardMemoryMode ?? current.onboardMemoryMode,
    gameProfileName:
      patch.gameProfileName?.trim() || current.gameProfileName || matchedPreset.defaultLuaProfileName,
    lastSyncedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      const oldDir = localStorage.getItem(STORAGE_KEY_GHUB_DIR) || DEFAULT_GHUB_SCRIPTS_DIR;
      localStorage.setItem(STORAGE_KEY_GHUB_DIR, normalizedDir);
      localStorage.setItem(STORAGE_KEY_LOGITECH_SYNC, JSON.stringify(nextConfig));

      window.dispatchEvent(
        new CustomEvent('fnpro_ghub_dir_changed', {
          detail: { path: normalizedDir, config: nextConfig },
        })
      );
      window.dispatchEvent(
        new CustomEvent('fnpro_logitech_sync_changed', {
          detail: nextConfig,
        })
      );

      recordAuditEntry({
        section: 'system',
        sectionNameAr: 'إعدادات ومزامنة عتاد Logitech (LGHUB)',
        sectionNameEn: 'Logitech Hardware (LGHUB) Sync Settings',
        paramKey: 'LOGITECH_LGHUB_SYNC',
        paramLabelAr: 'مزامنة Logitech والمسار الإلزامي',
        paramLabelEn: 'Logitech Device & LGHUB Scripts Path',
        oldValue: `${current.deviceName} · ${oldDir}`,
        newValue: `${nextConfig.deviceName} · ${nextConfig.pollingRateHz}Hz · ${normalizedDir}`,
        changeType: 'param_tune',
      });
    } catch (e) {
      return { success: false, error: String(e) };
    }
  }

  return { success: true, config: nextConfig };
}

/**
 * Sets and locks the mandatory Logitech (LGHUB) script directory.
 * Dispatches reactive events so all synchronized hierarchical modules update immediately.
 */
export function setMandatoryGHubScriptDir(newPath: string): { success: boolean; error?: string } {
  const res = setLogitechSyncConfig({ scriptsDirectory: newPath });
  return { success: res.success, error: res.error };
}

export function resetLogitechSyncConfig(): LogitechSyncConfig {
  const res = setLogitechSyncConfig({
    scriptsDirectory: DEFAULT_GHUB_SCRIPTS_DIR,
    deviceId: LOGITECH_DEVICE_PRESETS[0].id,
    deviceName: LOGITECH_DEVICE_PRESETS[0].name,
    pollingRateHz: 1000,
    luaHookEnabled: true,
    autoSyncOnChange: true,
    onboardMemoryMode: false,
    gameProfileName: LOGITECH_DEVICE_PRESETS[0].defaultLuaProfileName,
  });
  return res.config || { ...DEFAULT_LOGITECH_SYNC_CONFIG };
}

/**
 * Generates an error-proof Windows batch (.bat) script referencing the exact mandatory directory.
 * Includes automatic directory creation, access validation, and detailed diagnostic output.
 */
export function generateRobustGHubBatchScript(
  luaScript: string,
  targetDirectory?: string
): string {
  const dir = targetDirectory || getMandatoryGHubScriptDir();
  const escapedLua = luaScript.replace(/'/g, "''");

  return `@echo off
setlocal enabledelayedexpansion
title Rocket League Master Engine - Logitech G HUB Script Synchronizer
call :Log STEP "Initializing Logitech G HUB 1000Hz synchronizer"

:: 1. Define and lock the Mandatory G-HUB Scripts Directory
set "GHUB_DIR=${dir}"
call :Log INFO "Target G-HUB scripts directory: !GHUB_DIR!"

:: 2. Ensure target directory exists, create if missing
if not exist "!GHUB_DIR!" (
    call :Log INFO "Creating missing directory: !GHUB_DIR!"
    mkdir "!GHUB_DIR!" 2>nul
    if !errorlevel! neq 0 (
        call :Log WARN "Could not create !GHUB_DIR!; attempting PowerShell fallback"
        powershell -NoProfile -Command "New-Item -ItemType Directory -Force -Path '!GHUB_DIR!'" 2>nul
    )
)

:: 3. Verify directory accessibility
if not exist "!GHUB_DIR!" (
    call :Log ERROR "Failed to access target directory !GHUB_DIR!; falling back to default"
    set "GHUB_DIR=%LOCALAPPDATA%\\LGHUB\\scripts"
    if not exist "!GHUB_DIR!" mkdir "!GHUB_DIR!" 2>nul
)

call :Log OK "Verified G-HUB directory: !GHUB_DIR!"

:: 4. Write synchronized 1000Hz Lua script to target directory
set "TARGET_SCRIPT=!GHUB_DIR!\\rl_master_engine.lua"
call :Log STEP "Writing 1000Hz Lua script to !TARGET_SCRIPT!"

powershell -NoProfile -Command ^
    "$Script = @'\n${escapedLua}\n'@; " ^
    "[System.IO.File]::WriteAllText('!TARGET_SCRIPT!', $Script, [System.Text.Encoding]::UTF8); " ^
    "Set-Clipboard -Value $Script; "

if exist "!TARGET_SCRIPT!" (
    call :Log OK "Script saved to !TARGET_SCRIPT! and copied to clipboard"
) else (
    call :Log WARN "Direct write restricted; script copied to Windows clipboard as fallback"
)

:: 5. Launch Logitech G HUB if not already running
set "FOUND_EXE="
if exist "%ProgramFiles%\\LGHUB\\lghub.exe" set "FOUND_EXE=%ProgramFiles%\\LGHUB\\lghub.exe"
if not defined FOUND_EXE if exist "%ProgramFiles(x86)%\\LGHUB\\lghub.exe" set "FOUND_EXE=%ProgramFiles(x86)%\\LGHUB\\lghub.exe"
if not defined FOUND_EXE if exist "%LocalAppData%\\Programs\\LGHUB\\lghub.exe" set "FOUND_EXE=%LocalAppData%\\Programs\\LGHUB\\lghub.exe"
if not defined FOUND_EXE if exist "%ProgramFiles%\\LGHUB\\system_tray\\lghub_system_tray.exe" set "FOUND_EXE=%ProgramFiles%\\LGHUB\\system_tray\\lghub_system_tray.exe"

if defined FOUND_EXE (
    call :Log INFO "Launching Logitech G HUB: !FOUND_EXE!"
    start "" "!FOUND_EXE!"
) else (
    call :Log INFO "Launching via protocol handler lghub://"
    start "" "lghub://"
)

call :Log OK "G-HUB 1000Hz synchronization complete"
timeout /t 3 >nul
exit /b 0

:Log
set "LOG_LVL=%~1"
set "LOG_MSG=%~2"
if /i "%FNPRO_QUIET%"=="1" if /i "!LOG_LVL!"=="INFO" goto :eof
set "LOG_TS=%TIME:~0,8%"
set "LOG_TS=!LOG_TS: =0!"
echo [!LOG_TS!][FNPro][!LOG_LVL!] !LOG_MSG!
goto :eof
`;
}
