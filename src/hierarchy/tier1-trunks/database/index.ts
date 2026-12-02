// Tier 1 Trunk: Strictly Isolated Local PC Database Layer (Zero External APIs)
// Single frontend boundary to external local SQLite WAL schema and native Tauri telemetry DB.
// Zero Firebase, zero cloud SDKs, zero external APIs.

import databaseManifest from '../../../../database/manifest.json';
import localDbEnv from '../../../../database/local-env.json';
import { initTelemetryDb } from '../../../services/fnproNativeBridge';

export interface LocalDatabaseEnvironmentSpec {
  mode: 'LOCAL_PC_ONLY';
  hostScope: string;
  cloudAutoConnect: boolean;
  zeroExternalApis: boolean;
  authorizedDevicesOnly: boolean;
  allowMockOrUnapprovedDevices: boolean;
  requireExplicitUserConfirmation: boolean;
  blockedDeviceIdentifiers: readonly string[];
  sqliteWal: {
    runtimePath: string;
    walFilePath: string;
    shmFilePath: string;
    journalMode: string;
    synchronous: string;
    pageSizeBytes: number;
    autoCheckpointPages: number;
    autoCheckpointThresholdKb: number;
    maxRecommendedWalKb: number;
  };
}

export const LOCAL_DB_ENVIRONMENT: LocalDatabaseEnvironmentSpec = {
  mode: 'LOCAL_PC_ONLY',
  hostScope: localDbEnv.hostScope,
  cloudAutoConnect: localDbEnv.cloudAutoConnect,
  zeroExternalApis: localDbEnv.zeroExternalApis,
  authorizedDevicesOnly: localDbEnv.deviceAuthorizationPolicy.authorizedDevicesOnly,
  allowMockOrUnapprovedDevices: localDbEnv.deviceAuthorizationPolicy.allowMockOrUnapprovedDevices,
  requireExplicitUserConfirmation: localDbEnv.deviceAuthorizationPolicy.requireExplicitUserConfirmation,
  blockedDeviceIdentifiers: localDbEnv.deviceAuthorizationPolicy.blockedDeviceIdentifiers,
  sqliteWal: localDbEnv.sqliteWal,
};

export interface DatabaseHierarchySpec {
  schemaVersion: string;
  engine: string;
  environmentMode: 'LOCAL_PC_ONLY';
  zeroExternalApis: boolean;
  externalDatabaseFilesOnly: boolean;
  cloudAutoConnect: boolean;
  authorizedDevicesOnly: boolean;
  localStore: {
    provider: string;
    primary: boolean;
    runtimePath: string;
    walAutoCheckpointKb: number;
    tables: readonly string[];
  };
  singleFrontendBoundary: string;
  singleTauriBoundary: string;
}

export const DATABASE_HIERARCHY_SPEC: DatabaseHierarchySpec = {
  schemaVersion: databaseManifest.schemaVersion,
  engine: databaseManifest.engine,
  environmentMode: 'LOCAL_PC_ONLY',
  zeroExternalApis: databaseManifest.zeroExternalApis,
  externalDatabaseFilesOnly: databaseManifest.isolationPolicy.externalDatabaseFilesOnly,
  cloudAutoConnect: databaseManifest.isolationPolicy.cloudAutoConnect,
  authorizedDevicesOnly: databaseManifest.isolationPolicy.authorizedDevicesOnly,
  localStore: {
    provider: databaseManifest.stores.localSqliteWal.provider,
    primary: databaseManifest.stores.localSqliteWal.primary,
    runtimePath: databaseManifest.stores.localSqliteWal.runtimePath,
    walAutoCheckpointKb: databaseManifest.stores.localSqliteWal.walAutoCheckpointKb,
    tables: databaseManifest.stores.localSqliteWal.tables,
  },
  singleFrontendBoundary: databaseManifest.isolationPolicy.singleFrontendBoundary,
  singleTauriBoundary: databaseManifest.isolationPolicy.singleTauriBoundary,
};

export { initTelemetryDb };
