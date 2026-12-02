// Tier 0 Root Core: Master Synchronized Hierarchy Architecture
// Unifies Folders, Isolated Database, Tauri-Synced Design, Active Real Services, and src-tauri Mirror.

import { DATABASE_HIERARCHY_SPEC } from '../tier1-trunks/database';
import { TAURI_SYNCED_DESIGN_TOKENS } from '../tier1-trunks/design';
import { ACTIVE_REAL_SERVICES, globalTreeSynchronizer } from '../tier1-trunks/services';
import { TAURI_MIRROR_MANIFEST } from '../tier1-trunks/tauri-mirror';
import { INPUT_HARDWARE_BRANCH } from '../tier2-branches/input-hardware';
import { PHYSICS_ESPORTS_BRANCH } from '../tier2-branches/physics-esports';
import { MACRO_AUTOMATION_BRANCH } from '../tier2-branches/macro-automation';
import { STORAGE_SYNC_BRANCH } from '../tier2-branches/storage-sync';
import { TIER3_SYNCHRONIZED_LEAVES } from '../tier3-leaves';

export const HIERARCHICAL_MASTER_ARCHITECTURE = {
  tier0Root: {
    id: 'rocket_engine_tier0_root',
    productName: TAURI_MIRROR_MANIFEST.productName,
    version: TAURI_MIRROR_MANIFEST.version,
    identifier: TAURI_MIRROR_MANIFEST.identifier,
    windowTitle: TAURI_MIRROR_MANIFEST.window.title,
    convergedRoute: 'classic_pro' as const,
  },
  tier1Trunks: {
    database: DATABASE_HIERARCHY_SPEC,
    design: TAURI_SYNCED_DESIGN_TOKENS,
    services: ACTIVE_REAL_SERVICES,
    tauriMirror: TAURI_MIRROR_MANIFEST,
  },
  tier2Branches: [
    INPUT_HARDWARE_BRANCH,
    PHYSICS_ESPORTS_BRANCH,
    MACRO_AUTOMATION_BRANCH,
    STORAGE_SYNC_BRANCH,
  ] as const,
  tier3Leaves: TIER3_SYNCHRONIZED_LEAVES,
} as const;

export function getSynchronizedHierarchyStatus() {
  const liveSnapshot = globalTreeSynchronizer.getSnapshot();
  return {
    productName: HIERARCHICAL_MASTER_ARCHITECTURE.tier0Root.productName,
    version: HIERARCHICAL_MASTER_ARCHITECTURE.tier0Root.version,
    identifier: HIERARCHICAL_MASTER_ARCHITECTURE.tier0Root.identifier,
    windowSpec: `${TAURI_MIRROR_MANIFEST.window.width}x${TAURI_MIRROR_MANIFEST.window.height} ${TAURI_MIRROR_MANIFEST.window.theme}`,
    mirroredTauriFileCount: TAURI_MIRROR_MANIFEST.mirroredPaths.length,
    activeServiceCount: ACTIVE_REAL_SERVICES.filter((s) => s.active).length,
    branchCount: HIERARCHICAL_MASTER_ARCHITECTURE.tier2Branches.length,
    leafCount: TIER3_SYNCHRONIZED_LEAVES.length,
    databaseIsolated: DATABASE_HIERARCHY_SPEC.externalDatabaseFilesOnly,
    zeroExternalApis: DATABASE_HIERARCHY_SPEC.zeroExternalApis,
    sqliteRuntimePath: DATABASE_HIERARCHY_SPEC.localStore.runtimePath,
    syncRevision: liveSnapshot.hierarchy.syncRevision,
    pollingHz: liveSnapshot.masterThroughputHz,
  };
}
