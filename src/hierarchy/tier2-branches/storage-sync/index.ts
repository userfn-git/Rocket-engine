// Tier 2 Branch: Pure Local PC SQLite WAL, Profiles & Windows EXE Sync (Zero External APIs)
export {
  DATABASE_HIERARCHY_SPEC,
  LOCAL_DB_ENVIRONMENT,
  initTelemetryDb,
} from '../../tier1-trunks/database';
export {
  buildUnifiedMasterProfileSnapshot,
  persistUnifiedMasterProfileArm,
  generateEpicTaInputIni,
} from '../../tier1-trunks/services';

export const STORAGE_SYNC_BRANCH = {
  id: 'branch_storage_sync',
  tier: 2,
  parentTrunk: 'database',
  labelEn: 'Local SQLite WAL & Profiles Sync',
  labelAr: 'قاعدة SQLite WAL المحلية والملفات',
  tauriCommands: ['init_telemetry_db', 'load_native_config', 'save_native_config', 'run_build_windows_exe'],
  routes: ['profiles'],
} as const;
