// Tier 3 Leaves: 8 Synchronized Active Leaves mapped to Branches, Tauri Commands & Isolated Storage

export interface SynchronizedLeafBinding {
  id: string;
  tier: 3;
  branchId: 'branch_input_hardware' | 'branch_physics_esports' | 'branch_macro_automation' | 'branch_storage_sync';
  labelEn: string;
  labelAr: string;
  tauriCommand: string;
  storagePlane: 'memory_ring_buffer' | 'sqlite_wal' | 'firestore_cloud' | 'compiled_lut';
}

export const TIER3_SYNCHRONIZED_LEAVES: readonly SynchronizedLeafBinding[] = [
  {
    id: 'leaf_directinput',
    tier: 3,
    branchId: 'branch_input_hardware',
    labelEn: '1000Hz DirectInput Ring Buffer',
    labelAr: 'مخزن DirectInput بتردد 1000Hz',
    tauriCommand: 'init_temp_scratch_buffers',
    storagePlane: 'memory_ring_buffer',
  },
  {
    id: 'leaf_logitech_ghub',
    tier: 3,
    branchId: 'branch_input_hardware',
    labelEn: 'Logitech LGHUB UUIDv4 Deploy',
    labelAr: 'نشر Logitech LGHUB UUIDv4',
    tauriCommand: 'deploy_ghub_lua_uuid',
    storagePlane: 'memory_ring_buffer',
  },
  {
    id: 'leaf_hardware_health',
    tier: 3,
    branchId: 'branch_input_hardware',
    labelEn: 'Thermal & Hardware Sensors',
    labelAr: 'مستشعرات الحرارة والعتاد',
    tauriCommand: 'get_system_specs',
    storagePlane: 'sqlite_wal',
  },
  {
    id: 'leaf_macro_timing',
    tier: 3,
    branchId: 'branch_macro_automation',
    labelEn: 'Macro Timing & GameInput v2',
    labelAr: 'توقيتات الماكرو و GameInput v2',
    tauriCommand: 'validate_lua_script',
    storagePlane: 'sqlite_wal',
  },
  {
    id: 'leaf_hermite_lut',
    tier: 3,
    branchId: 'branch_physics_esports',
    labelEn: 'Pro Zone 256-LUT Compiler',
    labelAr: 'مترجم منحنيات Pro Zone 256-LUT',
    tauriCommand: 'get_pro_zone_lut_info',
    storagePlane: 'compiled_lut',
  },
  {
    id: 'leaf_unreal_symmetric',
    tier: 3,
    branchId: 'branch_physics_esports',
    labelEn: 'Unreal Symmetric 1:-1 Axis',
    labelAr: 'محور إنريل المتناظر 1:-1',
    tauriCommand: 'generate_ghub_bipolar_lua_template',
    storagePlane: 'compiled_lut',
  },
  {
    id: 'leaf_physics_benchmark',
    tier: 3,
    branchId: 'branch_physics_esports',
    labelEn: 'D3 Physics Radar Benchmark',
    labelAr: 'اختبار أداء الفيزياء D3',
    tauriCommand: 'record_telemetry_tick',
    storagePlane: 'sqlite_wal',
  },
  {
    id: 'leaf_profiles_db',
    tier: 3,
    branchId: 'branch_storage_sync',
    labelEn: 'TAInput.ini + Local SQLite WAL',
    labelAr: 'TAInput.ini + SQLite WAL المحلي',
    tauriCommand: 'init_telemetry_db',
    storagePlane: 'sqlite_wal',
  },
] as const;
