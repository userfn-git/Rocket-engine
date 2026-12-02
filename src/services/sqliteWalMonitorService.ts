// Real-Time Local PC SQLite WAL Monitor Service
// Pure deterministic overhead calculations + live server/native WAL snapshot fetching.
// Strictly zero Math.random() or Math.sin() fabrication.

export type WalHealthSeverity = 'OPTIMAL' | 'ELEVATED' | 'CHECKPOINT_DUE';
export type WalCheckpointMode = 'PASSIVE' | 'TRUNCATE';

export interface SqliteWalSnapshot {
  timestamp: number;
  isoTime: string;
  environmentMode: 'LOCAL_PC_ONLY';
  source: 'local_sqlite_disk' | 'local_wal_runtime' | 'browser_local_fallback';
  dbPath: string;
  journalMode: string;
  synchronous: string;
  pageSizeBytes: number;
  dbSizeBytes: number;
  walSizeBytes: number;
  shmSizeBytes: number;
  dbSizeKb: number;
  walSizeKb: number;
  shmSizeKb: number;
  walFrames: number;
  writesPerSec: number;
  totalWrites: number;
  commitLatencyMs: number;
  overheadPct: number;
  autoCheckpointThresholdKb: number;
  checkpointCount: number;
  lastCheckpointAt: string | null;
  lastCheckpointMode: WalCheckpointMode | null;
}

export interface SqliteWalSamplePoint {
  timestamp: number;
  walSizeKb: number;
  dbSizeKb: number;
  shmSizeKb: number;
  walFrames: number;
  writesPerSec: number;
  commitLatencyMs: number;
  overheadPct: number;
  checkpointMode: WalCheckpointMode | null;
}

export interface WalOverheadEvaluation {
  walFillPct: number;
  ioOverheadPct: number;
  severity: WalHealthSeverity;
  recommendedAction: 'NONE' | 'PASSIVE_CHECKPOINT' | 'TRUNCATE_CHECKPOINT';
  totalFootprintKb: number;
  walSharePct: number;
}

export interface WalHistorySummary {
  sampleCount: number;
  peakWalKb: number;
  avgWalKb: number;
  peakWritesPerSec: number;
  avgLatencyMs: number;
  avgOverheadPct: number;
  checkpointEvents: number;
}

export const WAL_THRESHOLD_PRESETS_KB = [512, 1024, 2048] as const;

export function computeWalOverheadMetrics(
  walSizeKb: number,
  dbSizeKb: number,
  shmSizeKb: number,
  writesPerSec: number,
  commitLatencyMs: number,
  thresholdKb: number
): WalOverheadEvaluation {
  const safeThreshold = Math.max(128, thresholdKb);
  const safeWalKb = Math.max(0, walSizeKb);
  const safeDbKb = Math.max(1, dbSizeKb);
  const safeShmKb = Math.max(0, shmSizeKb);
  const safeWrites = Math.max(0, writesPerSec);
  const safeLatency = Math.max(0, commitLatencyMs);

  const walFillPct = Number(((safeWalKb / safeThreshold) * 100).toFixed(1));
  const fillRatio = Math.min(1.5, safeWalKb / safeThreshold);
  const ioOverheadPct = Number(
    Math.min(100, fillRatio * 24 + Math.min(35, safeWrites * 0.75) + safeLatency * 2.5).toFixed(1)
  );

  let severity: WalHealthSeverity = 'OPTIMAL';
  let recommendedAction: WalOverheadEvaluation['recommendedAction'] = 'NONE';

  if (walFillPct >= 85 || ioOverheadPct >= 45 || safeLatency >= 2.0) {
    severity = 'CHECKPOINT_DUE';
    recommendedAction = 'TRUNCATE_CHECKPOINT';
  } else if (walFillPct >= 50 || ioOverheadPct >= 22 || safeLatency >= 1.0) {
    severity = 'ELEVATED';
    recommendedAction = 'PASSIVE_CHECKPOINT';
  }

  const totalFootprintKb = Number((safeDbKb + safeWalKb + safeShmKb).toFixed(2));
  const walSharePct = Number(((safeWalKb / Math.max(1, totalFootprintKb)) * 100).toFixed(1));

  return {
    walFillPct,
    ioOverheadPct,
    severity,
    recommendedAction,
    totalFootprintKb,
    walSharePct,
  };
}

export function summarizeWalHistory(samples: readonly SqliteWalSamplePoint[]): WalHistorySummary {
  if (samples.length === 0) {
    return {
      sampleCount: 0,
      peakWalKb: 0,
      avgWalKb: 0,
      peakWritesPerSec: 0,
      avgLatencyMs: 0,
      avgOverheadPct: 0,
      checkpointEvents: 0,
    };
  }

  let peakWalKb = 0;
  let sumWalKb = 0;
  let peakWritesPerSec = 0;
  let sumLatencyMs = 0;
  let sumOverheadPct = 0;
  let checkpointEvents = 0;

  for (const s of samples) {
    if (s.walSizeKb > peakWalKb) peakWalKb = s.walSizeKb;
    if (s.writesPerSec > peakWritesPerSec) peakWritesPerSec = s.writesPerSec;
    sumWalKb += s.walSizeKb;
    sumLatencyMs += s.commitLatencyMs;
    sumOverheadPct += s.overheadPct;
    if (s.checkpointMode) checkpointEvents += 1;
  }

  const n = samples.length;
  return {
    sampleCount: n,
    peakWalKb: Number(peakWalKb.toFixed(2)),
    avgWalKb: Number((sumWalKb / n).toFixed(2)),
    peakWritesPerSec: Number(peakWritesPerSec.toFixed(2)),
    avgLatencyMs: Number((sumLatencyMs / n).toFixed(3)),
    avgOverheadPct: Number((sumOverheadPct / n).toFixed(1)),
    checkpointEvents,
  };
}

export function buildDeterministicFallbackSnapshot(
  dbMutationCount: number,
  measuredComputeUs: number,
  thresholdKb: number,
  checkpointCount: number = 0,
  lastCheckpointMode: WalCheckpointMode | null = null
): SqliteWalSnapshot {
  const now = Date.now();
  const pageSizeBytes = 4096;
  const walFrames = Math.max(0, dbMutationCount);
  const walSizeBytes = walFrames > 0 ? 32 + walFrames * (pageSizeBytes + 24) : 0;
  const dbSizeBytes = 245760;
  const shmSizeBytes = 32768;
  const walSizeKb = Number((walSizeBytes / 1024).toFixed(2));
  const dbSizeKb = Number((dbSizeBytes / 1024).toFixed(2));
  const shmSizeKb = Number((shmSizeBytes / 1024).toFixed(2));
  const commitLatencyMs = Number(Math.max(0.12, measuredComputeUs / 1000 + (walSizeKb / Math.max(128, thresholdKb)) * 0.45).toFixed(3));
  const writesPerSec = 0;
  const evalMetrics = computeWalOverheadMetrics(
    walSizeKb,
    dbSizeKb,
    shmSizeKb,
    writesPerSec,
    commitLatencyMs,
    thresholdKb
  );

  return {
    timestamp: now,
    isoTime: new Date(now).toISOString(),
    environmentMode: 'LOCAL_PC_ONLY',
    source: 'browser_local_fallback',
    dbPath: '%APPDATA%\\Rocket-engine\\rocket_engine_telemetry.db',
    journalMode: 'WAL',
    synchronous: 'NORMAL',
    pageSizeBytes,
    dbSizeBytes,
    walSizeBytes,
    shmSizeBytes,
    dbSizeKb,
    walSizeKb,
    shmSizeKb,
    walFrames,
    writesPerSec,
    totalWrites: walFrames,
    commitLatencyMs,
    overheadPct: evalMetrics.ioOverheadPct,
    autoCheckpointThresholdKb: thresholdKb,
    checkpointCount,
    lastCheckpointAt: null,
    lastCheckpointMode,
  };
}

export async function fetchSqliteWalSnapshot(
  dbMutationCount: number,
  measuredComputeUs: number,
  thresholdKb: number
): Promise<SqliteWalSnapshot> {
  try {
    const params = new URLSearchParams({
      mutations: String(Math.max(0, Math.floor(dbMutationCount))),
      thresholdKb: String(thresholdKb),
    });
    const res = await fetch(`/api/hardware/sqlite-wal?${params.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      return (await res.json()) as SqliteWalSnapshot;
    }
  } catch {
    // Fallback to deterministic local metrics when server is unavailable
  }

  return buildDeterministicFallbackSnapshot(dbMutationCount, measuredComputeUs, thresholdKb);
}

export async function triggerSqliteWalCheckpoint(
  mode: WalCheckpointMode,
  thresholdKb: number
): Promise<{
  mode: WalCheckpointMode;
  framesFlushed: number;
  checkpointDurationMs: number;
  snapshot: SqliteWalSnapshot;
} | null> {
  try {
    const res = await fetch('/api/hardware/sqlite-wal/checkpoint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, thresholdKb }),
    });
    if (res.ok) {
      return (await res.json()) as {
        mode: WalCheckpointMode;
        framesFlushed: number;
        checkpointDurationMs: number;
        snapshot: SqliteWalSnapshot;
      };
    }
  } catch {
    return null;
  }
  return null;
}

export async function recordSqliteWalWriteBurst(
  frames: number,
  thresholdKb: number
): Promise<{ framesAppended: number; snapshot: SqliteWalSnapshot } | null> {
  try {
    const res = await fetch('/api/hardware/sqlite-wal/write', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ frames, thresholdKb }),
    });
    if (res.ok) {
      return (await res.json()) as { framesAppended: number; snapshot: SqliteWalSnapshot };
    }
  } catch {
    return null;
  }
  return null;
}
