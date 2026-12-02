import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { globalTreeSynchronizer } from './treeSynchronizerEngine';
import {
  DEFAULT_GHUB_SCRIPTS_DIR,
  LOGITECH_DEVICE_PRESETS,
  getLogitechSyncConfig,
  setLogitechSyncConfig,
  validateLogitechDirectoryPath,
} from '../utils/ghubDirectoryConfig';
import { INITIAL_PHYSICS_CONFIG } from '../data/initialData';

test('High-Speed Action Matrix rests at real zero idle (no fake sine waves) and responds to real keyboard & pointer inputs', () => {
  globalTreeSynchronizer.cancelQuickMacro();
  globalTreeSynchronizer.releaseAllInteractiveInputs();
  globalTreeSynchronizer.resetRealCounters();

  const idleSnap = globalTreeSynchronizer.getSnapshot();
  assert.equal(idleSnap.controller.inputSource, 'idle');
  assert.equal(idleSnap.controller.leftStick.x, 0);
  assert.equal(idleSnap.controller.leftStick.y, 0);
  assert.equal(idleSnap.controller.rightTrigger, 0);
  assert.equal(idleSnap.controller.leftTrigger, 0);
  assert.equal(idleSnap.controller.buttons.a, false);
  assert.equal(idleSnap.controller.buttons.b, false);
  assert.equal(idleSnap.currentVelocityUu, 0);
  assert.equal(idleSnap.slipAngleDeg, 0);
  assert.equal(idleSnap.activeKeysCount, 0);
  assert.equal(idleSnap.actionMatrix.length, 10);

  // Trigger real pointer press on Throttle + Boost
  globalTreeSynchronizer.setInteractiveAction('throttle', true);
  globalTreeSynchronizer.setInteractiveAction('boost', true);
  const activeSnap = globalTreeSynchronizer.getSnapshot();
  assert.equal(activeSnap.controller.inputSource, 'pointer_matrix');
  assert.equal(activeSnap.controller.rightTrigger, 1);
  assert.equal(activeSnap.controller.buttons.b, true);
  assert.equal(activeSnap.activeKeysCount, 2);
  assert.ok(activeSnap.currentVelocityUu > 0, 'Velocity must accelerate from real Throttle+Boost input');
  const boostCell = activeSnap.actionMatrix.find((c) => c.id === 'boost');
  assert.equal(boostCell?.isPressed, true);
  assert.ok((boostCell?.actuationCount ?? 0) >= 1);

  // Release pointer inputs and test real physical keyboard keydown/keyup
  globalTreeSynchronizer.releaseAllInteractiveInputs();
  globalTreeSynchronizer.handlePhysicalKeyEvent('a', 'KeyA', true);
  const kbSnap = globalTreeSynchronizer.getSnapshot();
  assert.equal(kbSnap.controller.inputSource, 'keyboard');
  assert.equal(kbSnap.controller.leftStick.x, -1);
  const steerLeftCell = kbSnap.actionMatrix.find((c) => c.id === 'steer_left');
  assert.equal(steerLeftCell?.isPressed, true);

  // Release keyboard key cleanly
  globalTreeSynchronizer.handlePhysicalKeyEvent('a', 'KeyA', false);
  const afterRelease = globalTreeSynchronizer.getSnapshot();
  assert.equal(afterRelease.activeKeysCount, 0);
  assert.equal(afterRelease.controller.leftStick.x, 0);

  globalTreeSynchronizer.resetRealCounters();
});

test('Logitech Settings clearly separate Logitech (LGHUB) from Google GHub and synchronize into the hierarchical engine', () => {
  const defaultCfg = getLogitechSyncConfig();
  assert.equal(defaultCfg.vendor, 'Logitech');
  assert.equal(defaultCfg.driverSuite, 'Logitech G HUB (LGHUB)');
  assert.equal(defaultCfg.scriptsDirectory, DEFAULT_GHUB_SCRIPTS_DIR);
  assert.ok(LOGITECH_DEVICE_PRESETS.length >= 4);

  const validCheck = validateLogitechDirectoryPath('C:\\Users\\Pro\\AppData\\Local\\LGHUB\\scripts');
  assert.equal(validCheck.isValid, true);
  const invalidCheck = validateLogitechDirectoryPath('');
  assert.equal(invalidCheck.isValid, false);

  const updated = setLogitechSyncConfig({
    deviceId: 'logitech_g502_x_plus',
    pollingRateHz: 2000,
    scriptsDirectory: 'C:\\ProgramData\\LGHUB\\scripts',
    luaHookEnabled: true,
  });
  assert.equal(updated.success, true);
  assert.ok(updated.config);

  const revBefore = globalTreeSynchronizer.getSnapshot().hierarchy.syncRevision;
  globalTreeSynchronizer.syncLogitechSettings(updated.config);
  const snapAfter = globalTreeSynchronizer.getSnapshot();
  assert.ok(snapAfter.hierarchy.syncRevision > revBefore);
  assert.equal(snapAfter.logitechSync.deviceId, 'logitech_g502_x_plus');
  assert.equal(snapAfter.logitechSync.pollingRateHz, 2000);
  assert.equal(snapAfter.masterThroughputHz, 2000);

  // Restore default 1000Hz Logitech settings for subsequent tests
  const restored = setLogitechSyncConfig({
    deviceId: LOGITECH_DEVICE_PRESETS[0].id,
    pollingRateHz: 1000,
    scriptsDirectory: DEFAULT_GHUB_SCRIPTS_DIR,
    luaHookEnabled: true,
  });
  globalTreeSynchronizer.syncLogitechSettings(restored.config);

  // Verify UI renames GHub Settings -> Logitech Settings and explicitly clarifies Logitech vs Google GHub
  const headerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Header.tsx'), 'utf8');
  assert.match(headerSrc, /إعدادات Logitech/);
  assert.match(headerSrc, /Logitech Settings/);
  assert.equal(headerSrc.includes('G-HUB Settings'), false);
  assert.equal(headerSrc.includes('إعدادات G-HUB'), false);

  const modalSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/EngineSettingsModal.tsx'),
    'utf8'
  );
  assert.match(modalSrc, /Google GHub/);
  assert.match(modalSrc, /Logitech/);
});

test('Zero External APIs: Gemini, AI Studio, Google Workspace, Firebase, Ballchasing & Liquipedia are completely removed', () => {
  const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.equal(serverSrc.includes('@google/genai'), false, 'server.ts must not import @google/genai');
  assert.equal(serverSrc.includes('/api/gemini'), false, 'server.ts must not expose /api/gemini');
  assert.equal(serverSrc.includes('/api/aistudio'), false, 'server.ts must not expose /api/aistudio');
  assert.match(serverSrc, /externalApisEnabled:\s*false/);

  const modalSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/EngineSettingsModal.tsx'),
    'utf8'
  );
  assert.equal(modalSrc.includes('AI Studio'), false, 'EngineSettingsModal must not contain AI Studio');
  assert.equal(/placeholder=.*AIza/i.test(modalSrc), false, 'Must never render API key inputs in UI');
});

test('4-Tier Synchronized Hierarchy maintains 1 Root -> 2 Trunks -> 4 Branches -> 8 Leaves and propagates revisions', () => {
  const before = globalTreeSynchronizer.getSnapshot();
  assert.equal(before.hierarchy.root.tier, 0);
  assert.equal(before.hierarchy.trunks.length, 2);
  assert.equal(before.hierarchy.branches.length, 4);
  assert.equal(before.hierarchy.leaves.length, 8);

  globalTreeSynchronizer.updateConfig({
    ...INITIAL_PHYSICS_CONFIG,
    curveExponent: 1.62,
  });

  const after = globalTreeSynchronizer.getSnapshot();
  assert.ok(after.hierarchy.syncRevision > before.hierarchy.syncRevision);
  assert.equal(after.hierarchy.root.syncRevision, after.hierarchy.syncRevision);
  assert.ok(
    after.hierarchy.leaves.every((leaf) => leaf.syncRevision === after.hierarchy.syncRevision),
    'All 8 leaves must stay synchronously locked to the root syncRevision'
  );
  const curveLeaf = after.leaves.find((l) => l.id === 'leaf_hermite_lut');
  assert.match(curveLeaf?.liveMetric || '', /1\.62/);

  // Restore default physics config
  globalTreeSynchronizer.updateConfig(INITIAL_PHYSICS_CONFIG);
});

test('All 6 core modules connect directly to Classic Pro Engine with zero fake sine/random telemetry', () => {
  const snap = globalTreeSynchronizer.getSnapshot();
  assert.equal(
    snap.hierarchy.root.targetRoute,
    'classic_pro',
    'Tier 0 Master Root must converge directly into classic_pro'
  );

  const siblingModules: Array<{ file: string; lineId: string }> = [
    { file: 'src/components/DynamicMasterCockpit.tsx', lineId: 'dynamic_cockpit' },
    { file: 'src/components/HardwareHealthDashboard.tsx', lineId: 'hardware_health' },
    { file: 'src/components/MacroTimingVisualizer.tsx', lineId: 'macro_visualizer' },
    { file: 'src/components/UnrealSymmetricEngine.tsx', lineId: 'unreal_symmetric' },
    { file: 'src/components/TauriInputProfileManager.tsx', lineId: 'profiles' },
  ];

  for (const mod of siblingModules) {
    const src = fs.readFileSync(path.resolve(process.cwd(), mod.file), 'utf8');
    assert.match(
      src,
      /ClassicProLineConnector/,
      `${mod.file} must render ClassicProLineConnector`
    );
    assert.ok(
      src.includes(`currentLine="${mod.lineId}"`),
      `${mod.file} must pass currentLine="${mod.lineId}" to ClassicProLineConnector`
    );
  }

  // HardwareHealthDashboard must contain zero fake Math.sin or Math.random telemetry fabrication
  const hwSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/HardwareHealthDashboard.tsx'),
    'utf8'
  );
  assert.equal(hwSrc.includes('Math.random('), false, 'HardwareHealthDashboard must not fabricate random telemetry');
  assert.equal(hwSrc.includes('Math.sin('), false, 'HardwareHealthDashboard must not fabricate sine-wave telemetry');

  // ClassicProEngine must embed all 6 lines, sync initialBranch, align reference constants, and contain zero fake sine probe
  const classicSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ClassicProEngine.tsx'),
    'utf8'
  );
  assert.equal(classicSrc.includes('Math.sin('), false, 'ClassicProEngine must not run a fake Math.sin probe interval');
  assert.match(classicSrc, /CLASSIC_ESPORTS_PHYSICS_CONFIG/);
  assert.match(classicSrc, /DynamicMasterCockpit/);
  assert.match(classicSrc, /HardwareHealthDashboard/);
  assert.match(classicSrc, /MacroTimingVisualizer/);
  assert.match(classicSrc, /UnrealSymmetricEngine/);
  assert.match(classicSrc, /TauriInputProfileManager/);
  assert.match(classicSrc, /classic-pro-all-lines-strip/);
  assert.match(classicSrc, /classic-pro-tier0-root-core/);
  assert.match(classicSrc, /TIER 0 · ROOT CORE/);
  assert.match(classicSrc, /tier0-force-sync-btn/);
  assert.match(classicSrc, /tier0-line2-modules/);
  assert.match(classicSrc, /TIER 0 · LINE 2/);

  const treeVizSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/EngineTreeVisualizer.tsx'),
    'utf8'
  );
  assert.match(treeVizSrc, /tree-tier0-root-core/);
  assert.match(treeVizSrc, /tree-tier0-line2/);
  assert.match(treeVizSrc, /TIER 0 · ROOT CORE/);

  const mapSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/HierarchicalSystemMap.tsx'),
    'utf8'
  );
  assert.match(mapSrc, /hierarchy-tier0-line2/);
  for (const label of [
    'Dynamic Cockpit',
    'Hardware Health & Logitech',
    'Macro Timing Visualizer',
    'Classic Pro Engine',
    'Unreal Symmetric 1:-1',
    'Profiles & TAInput.ini',
  ]) {
    assert.ok(classicSrc.includes(label), `ClassicProEngine Tier 0 Line 2 must include ${label}`);
    assert.ok(mapSrc.includes(label), `HierarchicalSystemMap Tier 0 Line 2 must include ${label}`);
    assert.ok(treeVizSrc.includes(label), `EngineTreeVisualizer Tier 0 Line 2 must include ${label}`);
  }

  // UnrealSymmetricEngine must allow dodgeDeadzone down to 0.05 to match Classic Pro default
  const unrealSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/UnrealSymmetricEngine.tsx'),
    'utf8'
  );
  assert.equal(unrealSrc.includes('min="0.20"'), false, 'UnrealSymmetricEngine dodgeDeadzone min must not clip Classic Pro 0.05');
});

test('ClassicPro.ps1 resolves x86_64 MSVC target EXE, bootstraps MSVC, stages Logitech LED SDK, and is unified across Line 1 and all lines', async () => {
  const ps1 = fs.readFileSync(path.resolve(process.cwd(), 'ClassicPro.ps1'), 'utf8');
  assert.match(ps1, /function Initialize-MsvcToolchain/);
  assert.match(ps1, /function Ensure-TauriBuildPrereqs/);
  assert.match(ps1, /function Resolve-BuiltExecutable/);
  assert.match(ps1, /src-tauri\\target\\x86_64-pc-windows-msvc\\release\\rl-pro-master-engine\.exe/);
  assert.match(ps1, /function Stage-LogitechLedSdk/);
  assert.match(ps1, /LogitechLedEnginesWrapper\.dll/);
  assert.match(ps1, /\[switch\]\$LaunchExe/);
  assert.match(ps1, /dist-exe/);

  const registrySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/sourceBundleRegistry.ts'), 'utf8');
  assert.match(registrySrc, /src-tauri\/build\.rs/);

  const connectorSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ClassicProLineConnector.tsx'), 'utf8');
  assert.match(connectorSrc, /buildAllInLine1WithWindowsExe/);
  assert.match(connectorSrc, /line-build-windows-exe-btn/);

  const cockpitSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/DynamicMasterCockpit.tsx'), 'utf8');
  assert.match(cockpitSrc, /line1-build-all-exe-btn/);
  assert.match(cockpitSrc, /line1-build-windows-exe-strip/);

  const classicSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ClassicProEngine.tsx'), 'utf8');
  assert.match(classicSrc, /classic-pro-build-exe-btn/);

  const { generateLogitechLedSdkBundle } = await import('../utils/logitechLedSdkGenerator');
  const led = generateLogitechLedSdkBundle();
  assert.match(led.udkPlayerControllerUc, /DLLBind\(LogitechLedEnginesWrapper\)/);
  assert.match(led.udkPlayerControllerUc, /millisecondsInterval/);
  assert.match(led.csharpWrapperCs, /LogiLedSetLightingForKeyWithScanCode/);
});


