// Tier 2 Branch: Input & Hardware Synchronization
export {
  globalTreeSynchronizer,
  initTempScratchBuffers,
  getHardwareFingerprint,
  deployGHubLuaUuid,
  evaluateThermalSnapshot,
  detectThermalTransitions,
} from '../../tier1-trunks/services';

export const INPUT_HARDWARE_BRANCH = {
  id: 'branch_input_hardware',
  tier: 2,
  parentTrunk: 'services',
  labelEn: 'Input & Hardware',
  labelAr: 'الإدخال والعتاد المباشر',
  tauriCommands: ['get_hardware_fingerprint', 'init_temp_scratch_buffers', 'deploy_ghub_lua_uuid', 'get_system_specs'],
  routes: ['dynamic_cockpit', 'hardware_health'],
} as const;
