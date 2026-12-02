import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { executeUnifiedOneLinePipeline } from './oneLinePipeline';
import { globalTreeSynchronizer } from './treeSynchronizerEngine';
import { INITIAL_PHYSICS_CONFIG } from '../data/initialData';

test('executeUnifiedOneLinePipeline synchronizes all 6 engine modules atomically in one pass', () => {
  const revBefore = globalTreeSynchronizer.getSnapshot().hierarchy.syncRevision;
  const result = executeUnifiedOneLinePipeline({
    physicsConfig: INITIAL_PHYSICS_CONFIG,
    source: 'unit_test_one_line',
  });

  assert.equal(result.success, true);
  assert.ok(result.syncRevision > revBefore, 'One-line pipeline must advance Tier 0 sync revision');
  assert.equal(result.stages.length, 6, 'Must synchronize all 6 core modules in one line');
  assert.deepEqual(
    result.stages.map((s) => s.id),
    [
      'dynamic_cockpit',
      'hardware_health',
      'macro_visualizer',
      'classic_pro',
      'unreal_symmetric',
      'profiles',
    ]
  );
  assert.ok(result.stages.every((s) => s.status === 'SYNCED'));
  assert.match(result.lutSignature, /^LUT256-/);
  assert.match(result.oneLinePowerShellCommand, /ClassicPro\.ps1/);
  assert.equal(result.unifiedArm.physicsConfig.curveExponent, INITIAL_PHYSICS_CONFIG.curveExponent);
});

test('All navigation bars, line connectors, and module strips enforce strict single-line flex-nowrap layout', () => {
  const rootDir = process.cwd();
  const connectorSrc = fs.readFileSync(
    path.join(rootDir, 'src/components/ClassicProLineConnector.tsx'),
    'utf8'
  );
  const headerSrc = fs.readFileSync(path.join(rootDir, 'src/components/Header.tsx'), 'utf8');
  const shellBarSrc = fs.readFileSync(
    path.join(rootDir, 'src/components/TauriSyncedShellBar.tsx'),
    'utf8'
  );
  const cockpitSrc = fs.readFileSync(
    path.join(rootDir, 'src/components/DynamicMasterCockpit.tsx'),
    'utf8'
  );
  const classicSrc = fs.readFileSync(
    path.join(rootDir, 'src/components/ClassicProEngine.tsx'),
    'utf8'
  );

  // ClassicProLineConnector must render all 6 modules inline on one line with Sync All button
  assert.match(connectorSrc, /one-line-pipeline-strip/);
  assert.match(connectorSrc, /one-line-sync-all-btn/);
  assert.match(connectorSrc, /flex-nowrap overflow-x-auto/);
  assert.equal(connectorSrc.includes('hidden 2xl:flex'), false);

  // Header, TauriSyncedShellBar, DynamicMasterCockpit, and ClassicProEngine strips enforce flex-nowrap
  assert.match(headerSrc, /flex items-center justify-between gap-3 flex-nowrap/);
  assert.match(shellBarSrc, /flex items-center justify-between gap-3 flex-nowrap/);
  assert.match(cockpitSrc, /cockpit-run-one-line-btn/);
  assert.match(
    cockpitSrc,
    /data-testid="line1-build-windows-exe-strip"[\s\S]*?flex-nowrap overflow-x-auto/
  );
  assert.match(
    classicSrc,
    /data-testid="tier0-line2-modules"[\s\S]*?flex items-center gap-2 flex-nowrap overflow-x-auto/
  );
  assert.match(
    classicSrc,
    /data-testid="classic-pro-all-lines-strip"[\s\S]*?flex items-center gap-2 flex-nowrap overflow-x-auto/
  );
});
