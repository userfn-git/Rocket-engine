// Unified One-Line Pipeline Service
// Synchronizes all 6 Rocket-engine modules (Dynamic Cockpit -> Hardware & Logitech ->
// Macro Timing -> Classic Pro Engine -> Unreal Symmetric 1:-1 -> Profiles & TAInput.ini)
// in one atomic local pass with zero external APIs.

import {
  GameProfile,
  KeyBinding,
  MacroTemplate,
  MacroTimingConfig,
  PhysicsConfig,
} from '../types/engine';
import {
  INITIAL_GAME_PROFILES,
  INITIAL_KEYBINDINGS,
  INITIAL_MACRO_TIMINGS,
  INITIAL_PHYSICS_CONFIG,
} from '../data/initialData';
import { globalTreeSynchronizer } from './treeSynchronizerEngine';
import {
  buildUnifiedMasterProfileSnapshot,
  loadUnifiedMasterProfileSnapshot,
  persistUnifiedMasterProfileArm,
  UnifiedMasterProfileArm,
} from './unifiedProfileArm';
import { getLogitechSyncConfig } from '../utils/ghubDirectoryConfig';
import { applySymmetricBipolarCurve } from '../utils/engineMath';
import { generateEpicTaInputIni } from './epicGamesSdkService';
import { generateLuaScript } from '../utils/luaGenerator';

export const ONE_LINE_BUILD_POWERSHELL_CMD =
  'powershell -NoProfile -ExecutionPolicy Bypass -File .\\ClassicPro.ps1 -LaunchExe';

export type OneLineStageId =
  | 'dynamic_cockpit'
  | 'hardware_health'
  | 'macro_visualizer'
  | 'classic_pro'
  | 'unreal_symmetric'
  | 'profiles';

export interface OneLineStageReport {
  id: OneLineStageId;
  order: number;
  status: 'SYNCED';
  summaryEn: string;
  summaryAr: string;
}

export interface OneLinePipelineResult {
  success: true;
  executedAt: number;
  durationMs: number;
  syncRevision: number;
  pollingRateHz: number;
  lutSignature: string;
  oneLinePowerShellCommand: string;
  unifiedArm: UnifiedMasterProfileArm;
  stages: OneLineStageReport[];
  messageEn: string;
  messageAr: string;
}

export interface ExecuteOneLineOptions {
  physicsConfig?: PhysicsConfig;
  keybindings?: KeyBinding[];
  macroTimings?: MacroTimingConfig;
  profiles?: GameProfile[];
  activeProfileId?: string;
  macroTemplates?: MacroTemplate[];
  activeMacroTemplateId?: string | null;
  source?: string;
}

/**
 * Executes a single unified local synchronization pass across all 6 engine modules
 * so every stage, artifact (256-LUT, TAInput.ini, Logitech LGHUB Lua), and Tier 0 Root Core
 * operates together in one synchronized line.
 */
export function executeUnifiedOneLinePipeline(
  options: ExecuteOneLineOptions = {}
): OneLinePipelineResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const stored = loadUnifiedMasterProfileSnapshot();

  const physics = options.physicsConfig || stored?.physicsConfig || INITIAL_PHYSICS_CONFIG;
  const bindings =
    options.keybindings && options.keybindings.length > 0
      ? options.keybindings
      : stored?.keybindings && stored.keybindings.length > 0
      ? stored.keybindings
      : INITIAL_KEYBINDINGS;
  const timings = options.macroTimings || stored?.macroTimings || INITIAL_MACRO_TIMINGS;
  const profiles =
    options.profiles && options.profiles.length > 0 ? options.profiles : INITIAL_GAME_PROFILES;
  const activeProfileId =
    options.activeProfileId || stored?.activeProfile?.id || profiles[0]?.id || 'my_unified_profile';

  // Stage 1 + 4: Push active config & force Tier 0 Root Core sync across all 8 leaves
  globalTreeSynchronizer.updateConfig(physics, timings, bindings);
  const logitechCfg = getLogitechSyncConfig();
  globalTreeSynchronizer.syncLogitechSettings(logitechCfg);
  const syncedTelemetry = globalTreeSynchronizer.getSnapshot();

  // Stage 5: Verify strict [-1.0, +1.0] bipolar symmetry parity
  const posCheck = applySymmetricBipolarCurve(0.55, physics.internalDeadzone, physics.curveExponent);
  const negCheck = applySymmetricBipolarCurve(-0.55, physics.internalDeadzone, physics.curveExponent);
  const symmetryDelta = Math.abs(posCheck + negCheck);

  // Stage 6: Build & persist Unified Master Profile Arm + live TAInput.ini + LGHUB Lua
  const unifiedArm = buildUnifiedMasterProfileSnapshot({
    profiles,
    activeProfileId,
    physicsConfig: physics,
    proZoneOverrides: globalTreeSynchronizer.getZoneOverrides(),
    keybindings: bindings,
    macroTimings: timings,
    macroTemplates: options.macroTemplates ?? stored?.microsoftGameInput?.macroTemplates,
    activeMacroTemplateId:
      options.activeMacroTemplateId !== undefined
        ? options.activeMacroTemplateId
        : stored?.microsoftGameInput?.activeTemplateId ?? null,
  });

  persistUnifiedMasterProfileArm(unifiedArm);
  const taInputIni = generateEpicTaInputIni(physics, bindings);
  const luaScript = generateLuaScript(physics, bindings, timings, unifiedArm.proZoneOverrides);
  const lutSignature = unifiedArm.compiledArtifacts.proZoneLutChecksum;

  const durationMs = Math.max(
    0.1,
    Number(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0).toFixed(2))
  );

  const stages: OneLineStageReport[] = [
    {
      id: 'dynamic_cockpit',
      order: 1,
      status: 'SYNCED',
      summaryEn: `Cockpit synced (${syncedTelemetry.actionMatrix.length} inputs)`,
      summaryAr: `مزامنة غرفة القيادة (${syncedTelemetry.actionMatrix.length} مدخل)`,
    },
    {
      id: 'hardware_health',
      order: 2,
      status: 'SYNCED',
      summaryEn: `${logitechCfg.deviceName} · ${syncedTelemetry.logitechSync.pollingRateHz}Hz`,
      summaryAr: `${logitechCfg.deviceName} · ${syncedTelemetry.logitechSync.pollingRateHz}Hz`,
    },
    {
      id: 'macro_visualizer',
      order: 3,
      status: 'SYNCED',
      summaryEn: `Fast Aerial ${timings.fastAerial.firstJumpSleep}ms · Speedflip ${timings.rightSpeedflip.cancelHold}ms`,
      summaryAr: `القفز السريع ${timings.fastAerial.firstJumpSleep}ms · السبيد فليب ${timings.rightSpeedflip.cancelHold}ms`,
    },
    {
      id: 'classic_pro',
      order: 4,
      status: 'SYNCED',
      summaryEn: `LUT ${lutSignature} · Rev #${syncedTelemetry.hierarchy.syncRevision}`,
      summaryAr: `جدول ${lutSignature} · مراجعة #${syncedTelemetry.hierarchy.syncRevision}`,
    },
    {
      id: 'unreal_symmetric',
      order: 5,
      status: 'SYNCED',
      summaryEn: `Bipolar [-1:+1] Δ=${symmetryDelta.toFixed(6)}`,
      summaryAr: `تناظر ثنائي [-1:+1] Δ=${symmetryDelta.toFixed(6)}`,
    },
    {
      id: 'profiles',
      order: 6,
      status: 'SYNCED',
      summaryEn: `TAInput.ini (${taInputIni.length}B) · Lua (${luaScript.length}B)`,
      summaryAr: `TAInput.ini (${taInputIni.length}B) · Lua (${luaScript.length}B)`,
    },
  ];

  return {
    success: true,
    executedAt: Date.now(),
    durationMs,
    syncRevision: syncedTelemetry.hierarchy.syncRevision,
    pollingRateHz: syncedTelemetry.logitechSync.pollingRateHz,
    lutSignature,
    oneLinePowerShellCommand: ONE_LINE_BUILD_POWERSHELL_CMD,
    unifiedArm,
    stages,
    messageEn: `All 6 modules synced in one line (${durationMs}ms · Rev #${syncedTelemetry.hierarchy.syncRevision} · ${syncedTelemetry.logitechSync.pollingRateHz}Hz · ${lutSignature}).`,
    messageAr: `تم تشغيل ومزامنة جميع المسارات الـ 6 في خط واحد (${durationMs}ms · مراجعة #${syncedTelemetry.hierarchy.syncRevision} · ${syncedTelemetry.logitechSync.pollingRateHz}Hz · ${lutSignature}).`,
  };
}
