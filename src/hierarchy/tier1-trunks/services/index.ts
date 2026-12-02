// Tier 1 Trunk: Real Active Engine Services Registry
// Centralizes all live TypeScript & Tauri-backed services under one synchronized trunk.

export { globalTreeSynchronizer } from '../../../services/treeSynchronizerEngine';
export {
  buildUnifiedMasterProfileSnapshot,
  loadUnifiedMasterProfileSnapshot,
  persistUnifiedMasterProfileArm,
  syncProfilesWithPhysicsAndBindings,
  UNIFIED_ARM_SCHEMA_VERSION,
} from '../../../services/unifiedProfileArm';
export {
  compileDynamicZoneBundle,
  computeProZoneCurve,
  AUTONOMOUS_PIPELINE_MODULES,
} from '../../../services/autonomousPipelineEngine';
export {
  initTempScratchBuffers,
  initTelemetryDb,
  getHardwareFingerprint,
  deployGHubLuaUuid,
  validateLuaScript,
  detectSystemPython,
} from '../../../services/fnproNativeBridge';
export {
  getRuntimeEnvironment,
  getBridgeDiagnostics,
  generateStandalonePackagingBundle,
  dispatchHardwareCommand,
} from '../../../services/tauriLocalBridge';
export {
  runPhysicsBenchmarkSuite,
  type PhysicsBenchmarkResult,
} from '../../../utils/physicsBenchmarkEngine';
export {
  evaluateThermalSnapshot,
  detectThermalTransitions,
  DEFAULT_THERMAL_THRESHOLDS,
} from '../../../services/thermalMonitorService';
export {
  generateEpicTaInputIni,
} from '../../../services/epicGamesSdkService';
export {
  DEFAULT_MACRO_TEMPLATES,
  mergeWithBuiltInMacroTemplates,
} from '../../../services/macroTemplates';

export interface ActiveServiceDescriptor {
  id: string;
  name: string;
  tier: 1;
  branchId: 'input_hardware' | 'physics_esports' | 'macro_automation' | 'storage_sync';
  tauriCommand?: string;
  active: boolean;
}

export const ACTIVE_REAL_SERVICES: readonly ActiveServiceDescriptor[] = [
  {
    id: 'svc_tree_sync',
    name: 'Tree Synchronizer Engine (1000Hz)',
    tier: 1,
    branchId: 'input_hardware',
    tauriCommand: 'record_telemetry_tick',
    active: true,
  },
  {
    id: 'svc_native_bridge',
    name: 'Tauri v2 Native Hardware Bridge',
    tier: 1,
    branchId: 'input_hardware',
    tauriCommand: 'get_hardware_fingerprint',
    active: true,
  },
  {
    id: 'svc_thermal_monitor',
    name: 'Hardware Thermal Sensor Monitor',
    tier: 1,
    branchId: 'input_hardware',
    tauriCommand: 'get_system_specs',
    active: true,
  },
  {
    id: 'svc_pro_zone_lut',
    name: 'Pro Zone 256-LUT Compiler',
    tier: 1,
    branchId: 'physics_esports',
    tauriCommand: 'get_pro_zone_lut_info',
    active: true,
  },
  {
    id: 'svc_physics_benchmark',
    name: 'Deterministic Physics Benchmark Engine',
    tier: 1,
    branchId: 'physics_esports',
    active: true,
  },
  {
    id: 'svc_macro_templates',
    name: 'Microsoft GameInput v2 Macro Service',
    tier: 1,
    branchId: 'macro_automation',
    tauriCommand: 'deploy_ghub_lua_uuid',
    active: true,
  },
  {
    id: 'svc_unified_profile_arm',
    name: 'Unified Master Profile Arm & TAInput.ini',
    tier: 1,
    branchId: 'storage_sync',
    tauriCommand: 'save_native_config',
    active: true,
  },
  {
    id: 'svc_windows_exe_builder',
    name: 'Single-Line Windows 11 EXE Packager',
    tier: 1,
    branchId: 'storage_sync',
    tauriCommand: 'run_build_windows_exe',
    active: true,
  },
] as const;
