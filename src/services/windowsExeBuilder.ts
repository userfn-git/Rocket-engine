// Unified Line 1 & All-6-Lines Windows EXE Builder Service
// Single source of truth ensuring EVERY line in Rocket-engine uses ClassicPro.ps1

import JSZip from 'jszip';
import { PhysicsConfig, KeyBinding, MacroTimingConfig } from '../types/engine';
import {
  INITIAL_PHYSICS_CONFIG,
  INITIAL_KEYBINDINGS,
  INITIAL_MACRO_TIMINGS,
  INITIAL_GAME_PROFILES,
} from '../data/initialData';
import { isTauriDesktop } from './tauriRuntime';
import { generateStandalonePackagingBundle } from './tauriLocalBridge';
import {
  buildUnifiedMasterProfileSnapshot,
  loadUnifiedMasterProfileSnapshot,
  UnifiedMasterProfileArm,
} from './unifiedProfileArm';
import { getAllProjectFiles } from '../utils/sourceBundleRegistry';
import { AUTONOMOUS_PIPELINE_MODULES } from './autonomousPipelineEngine';
import { globalTreeSynchronizer } from './treeSynchronizerEngine';
import { generateEpicTaInputIni } from './epicGamesSdkService';
import { generateLuaScript } from '../utils/luaGenerator';
import { generateLogitechLedSdkBundle } from '../utils/logitechLedSdkGenerator';

export interface BuildWindowsExeOptions {
  physicsConfig?: PhysicsConfig;
  keybindings?: KeyBinding[];
  macroTimings?: MacroTimingConfig;
  unifiedProfileArm?: UnifiedMasterProfileArm;
  sourceLine?: string;
  launchAfterBuild?: boolean;
}

export interface BuildWindowsExeResult {
  success: boolean;
  mode: 'TAURI_NATIVE_EXEC' | 'ZIP_BUILD_KIT_DOWNLOAD' | 'PS1_FALLBACK';
  fileName: string;
  fileCount: number;
  messageEn: string;
  messageAr: string;
}

export const BUILD_WINDOWS_EXE_POWERSHELL_CMD =
  'powershell -NoProfile -ExecutionPolicy Bypass -File .\\ClassicPro.ps1 -LaunchExe';

function resolveActiveArm(opts: BuildWindowsExeOptions): {
  arm: UnifiedMasterProfileArm;
  physics: PhysicsConfig;
  bindings: KeyBinding[];
  timings: MacroTimingConfig;
} {
  const stored = loadUnifiedMasterProfileSnapshot();
  const physics = opts.physicsConfig || stored?.physicsConfig || INITIAL_PHYSICS_CONFIG;
  const bindings =
    opts.keybindings && opts.keybindings.length > 0
      ? opts.keybindings
      : stored?.keybindings && stored.keybindings.length > 0
      ? stored.keybindings
      : INITIAL_KEYBINDINGS;
  const timings = opts.macroTimings || stored?.macroTimings || INITIAL_MACRO_TIMINGS;

  const activeZoneOverrides = globalTreeSynchronizer.getZoneOverrides();
  const arm: UnifiedMasterProfileArm =
    opts.unifiedProfileArm ||
    buildUnifiedMasterProfileSnapshot({
      profiles: INITIAL_GAME_PROFILES,
      activeProfileId: stored?.activeProfile?.id || INITIAL_GAME_PROFILES[0].id,
      physicsConfig: physics,
      proZoneOverrides: activeZoneOverrides,
      keybindings: bindings,
      macroTimings: timings,
      macroTemplates: stored?.microsoftGameInput?.macroTemplates,
      activeMacroTemplateId: stored?.microsoftGameInput?.activeTemplateId,
    });

  return { arm, physics, bindings, timings };
}

export function downloadBuildWindowsExeScript(): void {
  const bundle = generateStandalonePackagingBundle();
  const blob = new Blob([bundle.buildPs1], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ClassicPro.ps1';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Invokes native ClassicPro.ps1 directly when running inside the compiled Windows 11 Tauri EXE.
 */
export async function invokeNativeBuildWindowsExe(
  launchAfterBuild = true
): Promise<BuildWindowsExeResult | null> {
  if (!isTauriDesktop()) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const output = await invoke<string>('run_build_windows_exe', {
      launchExe: launchAfterBuild,
    });
    return {
      success: true,
      mode: 'TAURI_NATIVE_EXEC',
      fileName: 'Rocket-engine.exe',
      fileCount: 1,
      messageEn: output || 'Dispatched ClassicPro.ps1 via native Tauri PowerShell runner.',
      messageAr: 'تم تشغيل ClassicPro.ps1 مباشرة عبر محرك Tauri الأصلي لبناء ملف EXE.',
    };
  } catch (err) {
    console.warn('Native run_build_windows_exe unavailable, falling back to ZIP kit export:', err);
    return null;
  }
}

/**
 * Unified Line 1 & All-6-Lines Windows EXE Kit Packager.
 * Packages ALL 6 lines, full Vite + Tauri v2 Rust source (including src-tauri/build.rs and valid binary icons),
 * synced ClassicPro.ps1, TAInput.ini, Logitech LGHUB Lua, Unified Master Profile Arm,
 * AppxManifest.xml, and Logitech Gaming LED SDK (UDK DLLBind + C# wrapper).
 */
export async function buildAllInLine1WithWindowsExe(
  opts: BuildWindowsExeOptions = {}
): Promise<BuildWindowsExeResult> {
  // 1. If already inside the compiled Tauri Windows EXE, run ClassicPro.ps1 natively if available
  const nativeResult = await invokeNativeBuildWindowsExe(opts.launchAfterBuild ?? true);
  if (nativeResult) {
    return nativeResult;
  }

  try {
    const { arm, physics, bindings, timings } = resolveActiveArm(opts);
    const packagingBundle = generateStandalonePackagingBundle();
    const ledSdk = generateLogitechLedSdkBundle();
    const taInputIni = generateEpicTaInputIni(physics, bindings);
    const luaScript = generateLuaScript(physics, bindings, timings, arm.proZoneOverrides);

    const zip = new JSZip();
    const unifiedJson = JSON.stringify(arm, null, 2);
    const projectFiles = getAllProjectFiles(unifiedJson);

    let fileCount = 0;
    for (const [relativePath, content] of Object.entries(projectFiles)) {
      if (
        relativePath.endsWith('.ico') ||
        relativePath.endsWith('.icns') ||
        relativePath.endsWith('.png')
      ) {
        zip.file(relativePath, content, { base64: true });
      } else {
        zip.file(relativePath, content);
      }
      fileCount += 1;
    }

    // Guarantee root ClassicPro.ps1, MSIX manifest, live configs, Pro Zone 256-LUT artifacts, and Logitech LED SDK wrappers
    zip.file('ClassicPro.ps1', packagingBundle.buildPs1);
    zip.file('AppxManifest.xml', packagingBundle.msixManifest);
    zip.file('TAInput.ini', taInputIni);
    zip.file('RL_Master_Engine_Logitech_LGHUB.lua', luaScript);
    zip.file('unified_master_profile.json', unifiedJson);
    zip.file('io/compiled/zone_momentum.hpp', arm.compiledArtifacts.zoneMomentumHpp);
    zip.file('io/compiled/zone_momentum.lua', arm.compiledArtifacts.zoneMomentumLua);
    zip.file('io/compiled/pro_zone_lut.rs', arm.compiledArtifacts.zoneMomentumRs);
    zip.file('io/input/active_zone_input.json', arm.compiledArtifacts.activeZoneInputJson);
    zip.file('public/compiled/active_zone_input.json', arm.compiledArtifacts.activeZoneInputJson);
    zip.file('logitech-led-sdk/UDK/Development/Src/MyMod/Classes/TestDLLGameInfo.uc', ledSdk.udkGameInfoUc);
    zip.file(
      'logitech-led-sdk/UDK/Development/Src/MyMod/Classes/TestDLLPlayerController.uc',
      ledSdk.udkPlayerControllerUc
    );
    zip.file(
      'logitech-led-sdk/UDK/DefaultEngineUDK_LogitechLED.ini',
      ledSdk.udkDefaultEngineSnippetIni
    );
    zip.file('logitech-led-sdk/CSharp/LogitechGSDK.cs', ledSdk.csharpWrapperCs);
    zip.file('logitech-led-sdk/README_DLL_DEPLOY.txt', ledSdk.deployReadmeTxt);
    fileCount += 15;

    // Bundle all 9 autonomous dual-pipeline modules
    await Promise.all(
      AUTONOMOUS_PIPELINE_MODULES.map(async (mod) => {
        try {
          const resp = await fetch(mod.assetPath);
          if (resp.ok) {
            const rawContent = await resp.text();
            if (!projectFiles[mod.deployPath]) {
              zip.file(mod.deployPath, rawContent);
              fileCount += 1;
            }
          }
        } catch {
          // Skip if offline asset unavailable
        }
      })
    );

    const blob = await zip.generateAsync({ type: 'blob' });
    const fileName = 'Rocket-engine_All_Lines_EXE_Kit.zip';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    return {
      success: true,
      mode: 'ZIP_BUILD_KIT_DOWNLOAD',
      fileName,
      fileCount,
      messageEn: `Built & downloaded ALL 6 lines EXE kit (${fileCount} files) with ClassicPro.ps1 & Logitech LED SDK. Extract and run: .\\ClassicPro.ps1 -LaunchExe`,
      messageAr: `تم بناء وتحميل حزمة EXE الموحدة لجميع المسارات الـ 6 (${fileCount} ملف) مع ClassicPro.ps1 وحزمة Logitech LED SDK. فك الضغط وشغّل: .\\ClassicPro.ps1 -LaunchExe`,
    };
  } catch {
    downloadBuildWindowsExeScript();
    return {
      success: true,
      mode: 'PS1_FALLBACK',
      fileName: 'ClassicPro.ps1',
      fileCount: 1,
      messageEn: 'Downloaded standalone ClassicPro.ps1.',
      messageAr: 'تم تحميل ملف ClassicPro.ps1 المباشر.',
    };
  }
}
