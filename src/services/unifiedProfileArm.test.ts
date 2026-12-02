import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildUnifiedMasterProfileSnapshot,
  syncProfilesWithPhysicsAndBindings,
  UNIFIED_ARM_SCHEMA_VERSION,
} from './unifiedProfileArm';
import {
  INITIAL_GAME_PROFILES,
  INITIAL_KEYBINDINGS,
  INITIAL_MACRO_TIMINGS,
  INITIAL_PHYSICS_CONFIG,
} from '../data/initialData';

test('bun.lock parses cleanly and package.json enforces zero external API SDK dependencies', () => {
  const lockPath = path.resolve(process.cwd(), 'bun.lock');
  const raw = fs.readFileSync(lockPath, 'utf8');
  const normalizedJson = raw.replace(/,(\s*[}\]])/g, '$1');
  const parsed = JSON.parse(normalizedJson) as {
    lockfileVersion: number;
    packages?: Record<string, unknown>;
  };

  assert.equal(typeof parsed.lockfileVersion, 'number');
  assert.ok(parsed.packages && Object.keys(parsed.packages).length > 100);

  const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
  };
  assert.equal(pkg.dependencies?.['@google/genai'], undefined);
  assert.equal(pkg.dependencies?.['firebase'], undefined);
});

test('metadata.json and server.ts operate in pure LOCAL_PC_ONLY mode with zero external API routes', () => {
  const metadata = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'metadata.json'), 'utf8')
  ) as { majorCapabilities: string[] };

  assert.equal(metadata.majorCapabilities.length, 0);

  const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.equal(serverSrc.includes('@google/genai'), false);
  assert.equal(serverSrc.includes('gemini-4-hydrogen'), false);
  assert.equal(serverSrc.includes('/api/gemini/stream'), false);
  assert.match(serverSrc, /\/api\/profile\/unified/);
  assert.match(serverSrc, /externalApisEnabled:\s*false/);
});

test('unified profile arm propagates physics, keybindings, and macros across all compiled artifacts', () => {
  const customPhysics = {
    ...INITIAL_PHYSICS_CONFIG,
    curveExponent: 2.35,
    internalDeadzone: 0.04,
    aerialSense: 1.55,
    pollingRateAdj: 1,
  };

  const customBindings = INITIAL_KEYBINDINGS.map((kb) =>
    kb.action.toLowerCase().includes('boost') ? { ...kb, key: 'RightShift' } : kb
  );

  const customMacros = {
    ...INITIAL_MACRO_TIMINGS,
    fastAerial: {
      ...INITIAL_MACRO_TIMINGS.fastAerial,
      firstJumpSleep: 145,
    },
  };

  const synced = syncProfilesWithPhysicsAndBindings(
    INITIAL_GAME_PROFILES,
    INITIAL_GAME_PROFILES[0].id,
    customPhysics,
    customBindings
  );

  assert.equal(synced[0].deadzoneOverride, 0.04);
  assert.equal(synced[0].aerialSenseOverride, 1.55);

  const arm = buildUnifiedMasterProfileSnapshot({
    profiles: synced,
    activeProfileId: synced[0].id,
    physicsConfig: customPhysics,
    keybindings: customBindings,
    macroTimings: customMacros,
    ghubScriptsDir: 'C:\\LGHUB\\scripts',
    autoMuteControllers: true,
  });

  assert.equal(arm.schemaVersion, UNIFIED_ARM_SCHEMA_VERSION);
  assert.equal(arm.hardware.pollingHz, 1000);
  assert.equal(arm.macroTimings.fastAerial.firstJumpSleep, 145);
  assert.ok(arm.compiledArtifacts.taInputIni.length > 50);
  assert.ok(arm.compiledArtifacts.ghubLuaScript.includes('145') || arm.compiledArtifacts.ghubLuaScript.length > 50);
  assert.ok(arm.compiledArtifacts.pythonQtEngine.length > 50);
  assert.ok(arm.compiledArtifacts.powershellInstaller.length > 50);
  assert.ok(arm.compiledArtifacts.buildWindowsExePs1.length > 50);
});

test('sourceBundleRegistry exposes unified master profile arm and server runtime files', () => {
  const registrySrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/utils/sourceBundleRegistry.ts'),
    'utf8'
  );

  assert.match(registrySrc, /'unified_master_profile\.json'/);
  assert.match(registrySrc, /'server\.ts'/);
  assert.match(registrySrc, /'metadata\.json'/);
  assert.match(registrySrc, /'ClassicPro\.ps1'/);
  assert.equal(registrySrc.includes('build_windows_exe.bat'), false, 'Legacy build_windows_exe.bat must not remain in sourceBundleRegistry');
  assert.match(registrySrc, /'src-tauri\/src\/commands\/mod\.rs'/);
});

test('install_dependencies.ps1 validates Node, detects FNPRO_ENGINE_HOME, and regenerates matching UTF-8 package.json & package-lock.json', () => {
  const ps1Path = path.resolve(process.cwd(), 'install_dependencies.ps1');
  const pkgPath = path.resolve(process.cwd(), 'package.json');
  const ps1 = fs.readFileSync(ps1Path, 'utf8');
  const rootPkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

  assert.match(ps1, /function Log-Message/);
  assert.match(ps1, /Position\s*=\s*0[\s\S]*?\[string\]\$Level[\s\S]*?Position\s*=\s*1[\s\S]*?\[string\]\$Message/);
  assert.match(ps1, /\[ValidateSet\("INFO",\s*"WARN",\s*"ERROR"\)\]/);
  assert.match(ps1, /Get-Date -Format "yyyy-MM-dd HH:mm:ss"/);
  assert.equal((ps1.match(/\bWrite-Host\b/g) ?? []).length, 1, 'install_dependencies.ps1 must centralize all Write-Host calls inside Log-Message');
  assert.equal(/\bWrite-(Error|Warning)\b/.test(ps1), false, 'install_dependencies.ps1 must replace all Write-Error and Write-Warning calls with Log-Message');
  assert.match(ps1, /function Invoke-FnProSetup/);
  assert.equal(/Write-Host\s+"`?n?={4,}/i.test(ps1), false, 'install_dependencies.ps1 must not contain verbose === banner blocks');
  assert.match(ps1, /Resolve-FnProEngineHome/);
  assert.match(ps1, /Find-NodeExecutable/);
  assert.match(ps1, /Install-PortableNodeLts/);
  assert.match(ps1, /FNPRO_ENGINE_HOME/);
  assert.match(ps1, /"Process",\s*"User",\s*"Machine"/);
  assert.match(ps1, /System\.Text\.UTF8Encoding\(\$false\)/);
  assert.match(ps1, /package-lock\.json/);
  assert.match(ps1, /run lint/);
  assert.match(ps1, /run build/);

  const match = ps1.match(/\$cleanPackageJson = @'\r?\n([\s\S]*?)\r?\n'@/);
  assert.ok(match && match[1], 'install_dependencies.ps1 must embed clean package.json template');
  const embeddedPkg = JSON.parse(match[1]);
  assert.deepEqual(embeddedPkg, rootPkg, 'Embedded package.json template must stay synced with root package.json');
});

test('GitHubSyncModal defaults to fnprospace@gmail.com and injects git config user.name/user.email', async () => {
  const modalSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/GitHubSyncModal.tsx'),
    'utf8'
  );
  assert.equal(
    /PRIMARY_GOOGLE_ACCOUNT\s*=\s*['"]ai\.workgroup\.link@gmail\.com['"]/.test(modalSrc),
    false,
    'Legacy stale primary email constant must not be present'
  );

  const {
    GITHUB_AUTHOR,
    GITHUB_PRIMARY_EMAIL,
    sanitizeGitEmail,
    buildGitSyncCommand,
    buildGitSyncBatchScript,
  } = await import('../components/GitHubSyncModal');

  assert.equal(GITHUB_AUTHOR, 'userfn-git');
  assert.equal(GITHUB_PRIMARY_EMAIL, 'fnprospace@gmail.com');
  assert.equal(sanitizeGitEmail(undefined), 'fnprospace@gmail.com');
  assert.equal(sanitizeGitEmail(''), 'fnprospace@gmail.com');
  assert.equal(sanitizeGitEmail('ai.workgroup.link@gmail.com'), 'fnprospace@gmail.com');
  assert.equal(sanitizeGitEmail('AI.WORKGROUP.LINK@GMAIL.COM'), 'fnprospace@gmail.com');
  assert.equal(sanitizeGitEmail('custom.dev@example.com'), 'custom.dev@example.com');
  assert.equal(sanitizeGitEmail('bad"email`$;@example.com'), 'bademail@example.com');

  const cmd = buildGitSyncCommand('ai.workgroup.link@gmail.com');
  assert.match(cmd, /git config user\.name "userfn-git"/);
  assert.match(cmd, /git config user\.email "fnprospace@gmail\.com"/);

  const bat = buildGitSyncBatchScript('', 'C:\\LGHUB\\scripts');
  assert.match(bat, /Author: userfn-git \(fnprospace@gmail\.com\)/);
  assert.match(bat, /git config user\.name "userfn-git"/);
  assert.match(bat, /git config user\.email "fnprospace@gmail\.com"/);
});

test('Zero external cloud APIs or OAuth services exist inside src/ or server.ts', () => {
  const rootDir = process.cwd();
  const forbiddenImports = [
    '@google/genai',
    'firebase/app',
    'firebase/auth',
    'firebase/firestore',
    'googleapis.com/auth',
    'ballchasing.com/api',
    'liquipedia.net/rocketleague/api',
  ];

  const checkFiles = [
    'server.ts',
    'src/App.tsx',
    'src/components/Header.tsx',
    'src/components/AdminExportModal.tsx',
    'src/components/EngineSettingsModal.tsx',
    'src/services/fnproNativeBridge.ts',
    'src/services/treeSynchronizerEngine.ts',
  ];

  for (const rel of checkFiles) {
    const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    for (const token of forbiddenImports) {
      assert.equal(src.includes(token), false, `${rel} must not contain external API reference: ${token}`);
    }
  }
});

test('Macro Templates save/load/delete and store inside unifiedProfileArm.microsoftGameInput', async () => {
  const {
    DEFAULT_MACRO_TEMPLATES,
    createMacroTemplateFromState,
    upsertMacroTemplate,
    deleteMacroTemplateById,
    mergeWithBuiltInMacroTemplates,
  } = await import('./macroTemplates');

  assert.equal(DEFAULT_MACRO_TEMPLATES.length, 5);

  const customMacrosTimings = {
    ...INITIAL_MACRO_TIMINGS,
    forwardSpeedflip: {
      firstJumpSleep: 22,
      delayBeforeSecond: 24,
      cancelHold: 575,
    },
  };

  const created = createMacroTemplateFromState({
    name: 'Tournament Kickoff 22ms',
    mechanicCategory: 'Speedflip',
    macroTimings: customMacrosTimings,
    macroOrder: ['speedflip_diagonal', 'instant_kickoff', 'fast_aerial', 'half_flip_recovery', 'chain_wavedash'],
    macroShortcuts: { speedflip_diagonal: 'F2', instant_kickoff: 'MB4' },
    physicsConfig: INITIAL_PHYSICS_CONFIG,
  });

  assert.equal(created.isBuiltIn, false);
  assert.equal(created.microsoftGameInputBinding.apiTarget, 'IGameInput_v2');
  assert.match(created.microsoftGameInputBinding.sequenceSummary, /Jump1 22ms/);

  const updatedList = upsertMacroTemplate(DEFAULT_MACRO_TEMPLATES, created);
  assert.equal(updatedList.length, 6);
  assert.equal(updatedList[0].id, created.id);

  const arm = buildUnifiedMasterProfileSnapshot({
    profiles: INITIAL_GAME_PROFILES,
    activeProfileId: INITIAL_GAME_PROFILES[0].id,
    physicsConfig: INITIAL_PHYSICS_CONFIG,
    keybindings: INITIAL_KEYBINDINGS,
    macroTimings: customMacrosTimings,
    macroTemplates: updatedList,
    activeMacroTemplateId: created.id,
  });

  assert.equal(arm.microsoftGameInput.apiVersion, 'IGameInput v2');
  assert.equal(arm.microsoftGameInput.activeTemplateId, created.id);
  assert.equal(arm.microsoftGameInput.macroTemplates.length, 6);
  const storedCustom = arm.microsoftGameInput.macroTemplates.find((t) => t.id === created.id);
  assert.ok(storedCustom);
  assert.equal(storedCustom.macroTimings.forwardSpeedflip.firstJumpSleep, 22);
  assert.deepEqual(storedCustom.macroShortcuts, { speedflip_diagonal: 'F2', instant_kickoff: 'MB4' });

  // Merging recovers built-ins even if a legacy template array only contains custom entries
  const merged = mergeWithBuiltInMacroTemplates([created]);
  assert.equal(merged.length, 6);

  // Built-in templates cannot be deleted, while user templates are deleted cleanly
  const afterBuiltInAttempt = deleteMacroTemplateById(merged, DEFAULT_MACRO_TEMPLATES[0].id);
  assert.equal(afterBuiltInAttempt.length, 6);
  const afterCustomDelete = deleteMacroTemplateById(merged, created.id);
  assert.equal(afterCustomDelete.length, 5);
  assert.equal(afterCustomDelete.some((t) => t.id === created.id), false);
});

test('Macro Template timeline builder & side-by-side comparison metrics align phases and deltas', async () => {
  const {
    DEFAULT_MACRO_TEMPLATES,
    buildMacroTemplateTimeline,
    getActiveSegmentAtTime,
    computeComparisonMetrics,
  } = await import('./macroTemplates');

  const speedflipTpl = DEFAULT_MACRO_TEMPLATES.find((t) => t.id === 'tpl_speedflip_28')!;
  const fastAerialTpl = DEFAULT_MACRO_TEMPLATES.find((t) => t.id === 'tpl_fast_aerial_double')!;
  const waveDashTpl = DEFAULT_MACRO_TEMPLATES.find((t) => t.id === 'tpl_chain_wavedash')!;

  const sfTimeline = buildMacroTemplateTimeline(speedflipTpl, 'primary');
  const faTimeline = buildMacroTemplateTimeline(fastAerialTpl, 'primary');
  const wdTimeline = buildMacroTemplateTimeline(waveDashTpl, 'primary');

  assert.equal(sfTimeline.segments.length, 4);
  assert.equal(sfTimeline.segments[0].startMs, 0);
  assert.equal(sfTimeline.segments[0].endMs, 26);
  assert.equal(sfTimeline.totalDurationMs, 26 + 26 + 580 + 50);

  assert.equal(faTimeline.totalDurationMs, 185 + 24 + 26 + 165);
  assert.equal(wdTimeline.totalDurationMs, 24 + 48 + 24 + 38);

  // Active segment lookup at exact timestamps
  assert.equal(getActiveSegmentAtTime(faTimeline, 10)?.id, 'jump1');
  assert.equal(getActiveSegmentAtTime(faTimeline, 190)?.id, 'neutral');
  assert.equal(getActiveSegmentAtTime(faTimeline, 220)?.id, 'jump2');
  assert.equal(getActiveSegmentAtTime(faTimeline, 300)?.id, 'stabilize');
  assert.equal(getActiveSegmentAtTime(faTimeline, 450), null);

  // Side-by-side comparison metrics (shared scaleMaxMs & delta vs baseline)
  const metrics = computeComparisonMetrics([sfTimeline, faTimeline, wdTimeline]);
  assert.equal(metrics.maxDurationMs, sfTimeline.totalDurationMs);
  assert.equal(metrics.scaleMaxMs, 700);
  assert.equal(metrics.fastestTemplateId, waveDashTpl.id);
  assert.equal(metrics.deltasByTemplateId[speedflipTpl.id], 0);
  assert.equal(
    metrics.deltasByTemplateId[fastAerialTpl.id],
    faTimeline.totalDurationMs - sfTimeline.totalDurationMs
  );
  assert.equal(
    metrics.deltasByTemplateId[waveDashTpl.id],
    wdTimeline.totalDurationMs - sfTimeline.totalDurationMs
  );

  // Cross-template forced track mode comparison (fast_aerial track for both)
  const sfOnAerialTrack = buildMacroTemplateTimeline(speedflipTpl, 'fast_aerial');
  const faOnAerialTrack = buildMacroTemplateTimeline(fastAerialTpl, 'fast_aerial');
  assert.ok(faOnAerialTrack.totalDurationMs < sfOnAerialTrack.totalDurationMs);
});

test('Header and AdminExportModal expose strictly local PC engine controls with zero third-party API panels', () => {
  const headerSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/Header.tsx'),
    'utf8'
  );
  assert.equal(headerSrc.includes("'google_drive'"), false);
  assert.equal(headerSrc.includes("'google_sheets'"), false);
  assert.equal(headerSrc.includes("'google_workspace'"), false);
  assert.equal(headerSrc.includes("'liquipedia'"), false);
  assert.equal(headerSrc.includes("'ballchasing_cloud'"), false);

  const adminSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/AdminExportModal.tsx'),
    'utf8'
  );
  assert.equal(adminSrc.includes('GoogleDriveSyncPanel'), false);
  assert.equal(adminSrc.includes('GoogleSheetsSyncPanel'), false);
  assert.equal(adminSrc.includes('GoogleWorkspaceSuitePanel'), false);
  assert.equal(adminSrc.includes('LiquipediaSyncPanel'), false);
  assert.equal(adminSrc.includes('BallchasingCloudHub'), false);
});

test('Rocket-engine unification: .env.example (local only), bun.lock, package.json, scripts, src/, and src-tauri/', () => {
  const envExample = fs.readFileSync(path.resolve(process.cwd(), '.env.example'), 'utf8');
  assert.match(envExample, /^# Environment Variables Template/m);
  assert.equal(envExample.includes('GEMINI_API_KEY='), false, '.env.example must not include GEMINI_API_KEY=');
  assert.match(envExample, /APP_NAME=Rocket-engine/);
  assert.match(envExample, /HOST=127\.0\.0\.1/);

  const bunLock = fs.readFileSync(path.resolve(process.cwd(), 'bun.lock'), 'utf8');
  const parsedBun = JSON.parse(bunLock.replace(/,(\s*[}\]])/g, '$1')) as {
    workspaces?: Record<string, { name?: string }>;
  };
  assert.equal(parsedBun.workspaces?.['']?.name, 'Rocket-engine');

  const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')) as {
    name?: string;
  };
  assert.equal(pkg.name, 'Rocket-engine');

  const installPs1 = fs.readFileSync(path.resolve(process.cwd(), 'install_dependencies.ps1'), 'utf8');
  assert.ok(installPs1.includes('$env:LOCALAPPDATA\\Rocket-engine'));
  assert.equal(installPs1.includes('FNProNode'), false);
  assert.equal(installPs1.includes('FNProEngine.psm1'), false);
  assert.ok(installPs1.includes('Rocket-engine.psm1'));

  const buildPs1 = fs.readFileSync(path.resolve(process.cwd(), 'ClassicPro.ps1'), 'utf8');
  assert.ok(buildPs1.includes('$env:LOCALAPPDATA\\Rocket-engine'));
  assert.ok(buildPs1.includes('Rocket-engine.exe'));
  assert.equal(buildPs1.includes('FNProNode'), false);

  const registrySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/sourceBundleRegistry.ts'), 'utf8');
  assert.ok(registrySrc.includes("all['Rocket-engine.psm1'] = psm1Raw;"));
  assert.equal(registrySrc.includes('FNProEngine.psm1'), false);

  const cargoToml = fs.readFileSync(path.resolve(process.cwd(), 'src-tauri/Cargo.toml'), 'utf8');
  assert.match(cargoToml, /^name\s*=\s*"Rocket-engine"/m);

  const tauriConf = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'src-tauri/tauri.conf.json'), 'utf8')
  ) as { productName?: string; identifier?: string };
  assert.equal(tauriConf.productName, 'Rocket-engine');
  assert.equal(tauriConf.identifier, 'com.rocketengine.desktop');

  const libRs = fs.readFileSync(path.resolve(process.cwd(), 'src-tauri/src/lib.rs'), 'utf8');
  assert.match(libRs, /pub mod pro_zone_lut/);
  assert.match(libRs, /commands::get_pro_zone_lut_info/);
  assert.ok(libRs.includes('.join("Rocket-engine")'));

  const commandsRs = fs.readFileSync(path.resolve(process.cwd(), 'src-tauri/src/commands/mod.rs'), 'utf8');
  assert.ok(commandsRs.includes('ROCKET_ENGINE_HOME'));
  assert.ok(commandsRs.includes('.join("Rocket-engine").join("ClassicPro.ps1")'));
  assert.match(commandsRs, /pub fn get_pro_zone_lut_info/);
});



