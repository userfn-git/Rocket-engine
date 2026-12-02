import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildDeterministicFallbackSnapshot,
  computeWalOverheadMetrics,
  summarizeWalHistory,
  type SqliteWalSamplePoint,
} from './sqliteWalMonitorService';

test('computeWalOverheadMetrics transitions deterministically from OPTIMAL to ELEVATED to CHECKPOINT_DUE', () => {
  const optimal = computeWalOverheadMetrics(96, 240, 32, 2, 0.25, 1024);
  assert.equal(optimal.severity, 'OPTIMAL');
  assert.equal(optimal.recommendedAction, 'NONE');
  assert.ok(optimal.walFillPct < 50);
  assert.equal(optimal.totalFootprintKb, 368);

  const elevated = computeWalOverheadMetrics(600, 240, 32, 12, 0.85, 1024);
  assert.equal(elevated.severity, 'ELEVATED');
  assert.equal(elevated.recommendedAction, 'PASSIVE_CHECKPOINT');
  assert.ok(elevated.walFillPct >= 50 && elevated.walFillPct < 85);

  const due = computeWalOverheadMetrics(940, 240, 32, 24, 1.8, 1024);
  assert.equal(due.severity, 'CHECKPOINT_DUE');
  assert.equal(due.recommendedAction, 'TRUNCATE_CHECKPOINT');
  assert.ok(due.walFillPct >= 85);
});

test('summarizeWalHistory calculates peak WAL KB, average latency, and checkpoint count accurately', () => {
  const samples: SqliteWalSamplePoint[] = [
    {
      timestamp: 1000,
      walSizeKb: 120,
      dbSizeKb: 240,
      shmSizeKb: 32,
      walFrames: 30,
      writesPerSec: 4,
      commitLatencyMs: 0.3,
      overheadPct: 6.5,
      checkpointMode: null,
    },
    {
      timestamp: 2000,
      walSizeKb: 480,
      dbSizeKb: 240,
      shmSizeKb: 32,
      walFrames: 118,
      writesPerSec: 18,
      commitLatencyMs: 0.9,
      overheadPct: 26.8,
      checkpointMode: null,
    },
    {
      timestamp: 3000,
      walSizeKb: 0,
      dbSizeKb: 300,
      shmSizeKb: 32,
      walFrames: 0,
      writesPerSec: 0,
      commitLatencyMs: 0.15,
      overheadPct: 0.4,
      checkpointMode: 'TRUNCATE',
    },
  ];

  const summary = summarizeWalHistory(samples);
  assert.equal(summary.sampleCount, 3);
  assert.equal(summary.peakWalKb, 480);
  assert.equal(summary.avgWalKb, 200);
  assert.equal(summary.peakWritesPerSec, 18);
  assert.equal(summary.avgLatencyMs, 0.45);
  assert.equal(summary.checkpointEvents, 1);
});

test('buildDeterministicFallbackSnapshot computes exact SQLite WAL frame byte footprint', () => {
  const snap = buildDeterministicFallbackSnapshot(10, 420, 1024);
  assert.equal(snap.environmentMode, 'LOCAL_PC_ONLY');
  assert.equal(snap.journalMode, 'WAL');
  assert.equal(snap.walFrames, 10);
  assert.equal(snap.walSizeBytes, 32 + 10 * (4096 + 24));
  assert.equal(snap.shmSizeBytes, 32768);

  const emptySnap = buildDeterministicFallbackSnapshot(0, 200, 1024);
  assert.equal(emptySnap.walSizeBytes, 0);
  assert.equal(emptySnap.walSizeKb, 0);
});

test('SqliteWalMonitorD3 uses D3.js with zero Math.random/Math.sin and is wired into HardwareHealthDashboard & server.ts', () => {
  const root = process.cwd();
  const componentSrc = fs.readFileSync(
    path.join(root, 'src/components/SqliteWalMonitorD3.tsx'),
    'utf8'
  );
  assert.match(componentSrc, /import \* as d3 from 'd3'/);
  assert.match(componentSrc, /sqlite-wal-d3-monitor/);
  assert.match(componentSrc, /sqlite-wal-d3-svg/);
  assert.match(componentSrc, /wal-checkpoint-passive-btn/);
  assert.match(componentSrc, /wal-checkpoint-truncate-btn/);
  assert.equal(componentSrc.includes('Math.random('), false);
  assert.equal(componentSrc.includes('Math.sin('), false);

  const hwSrc = fs.readFileSync(
    path.join(root, 'src/components/HardwareHealthDashboard.tsx'),
    'utf8'
  );
  assert.match(hwSrc, /SqliteWalMonitorD3/);

  const serverSrc = fs.readFileSync(path.join(root, 'server.ts'), 'utf8');
  assert.match(serverSrc, /app\.get\('\/api\/hardware\/sqlite-wal'/);
  assert.match(serverSrc, /app\.post\('\/api\/hardware\/sqlite-wal\/checkpoint'/);
  assert.match(serverSrc, /app\.post\('\/api\/hardware\/sqlite-wal\/write'/);
});
