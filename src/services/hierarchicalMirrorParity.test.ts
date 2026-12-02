import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { verifySrcTauriParity } from '../../scripts/sync_src_tauri_mirror';
import {
  HIERARCHICAL_MASTER_ARCHITECTURE,
  getSynchronizedHierarchyStatus,
} from '../hierarchy/tier0-root';
import { TAURI_MIRROR_MANIFEST } from '../hierarchy/tier1-trunks/tauri-mirror';
import { TAURI_SYNCED_DESIGN_TOKENS } from '../hierarchy/tier1-trunks/design';
import { DATABASE_HIERARCHY_SPEC } from '../hierarchy/tier1-trunks/database';

function walkFiles(dir: string, skipDirNames: Set<string> = new Set()): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirNames.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, skipDirNames));
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

test('src/src-tauri is a 100% byte-for-byte mirror of root src-tauri', () => {
  const parity = verifySrcTauriParity();
  assert.equal(
    parity.identical,
    true,
    `src/src-tauri must match src-tauri identically. Missing: ${parity.missing.join(', ')} Mismatched: ${parity.mismatched.join(', ')}`
  );
  assert.equal(parity.missing.length, 0);
  assert.equal(parity.mismatched.length, 0);
});

test('Synchronized 4-tier hierarchy exists inside src/hierarchy across Folders, Database, Design, and Active Services', () => {
  const requiredModules = [
    'src/hierarchy/tier0-root/index.ts',
    'src/hierarchy/tier1-trunks/database/index.ts',
    'src/hierarchy/tier1-trunks/design/index.ts',
    'src/hierarchy/tier1-trunks/services/index.ts',
    'src/hierarchy/tier1-trunks/tauri-mirror/index.ts',
    'src/hierarchy/tier2-branches/input-hardware/index.ts',
    'src/hierarchy/tier2-branches/physics-esports/index.ts',
    'src/hierarchy/tier2-branches/macro-automation/index.ts',
    'src/hierarchy/tier2-branches/storage-sync/index.ts',
    'src/hierarchy/tier3-leaves/index.ts',
  ];

  for (const rel of requiredModules) {
    assert.equal(
      fs.existsSync(path.resolve(process.cwd(), rel)),
      true,
      `Missing hierarchical module: ${rel}`
    );
  }

  assert.equal(HIERARCHICAL_MASTER_ARCHITECTURE.tier2Branches.length, 4);
  assert.equal(HIERARCHICAL_MASTER_ARCHITECTURE.tier3Leaves.length, 8);
  assert.equal(HIERARCHICAL_MASTER_ARCHITECTURE.tier1Trunks.services.length, 8);

  const status = getSynchronizedHierarchyStatus();
  assert.equal(status.productName, 'Rocket-engine');
  assert.equal(status.databaseIsolated, true);
  assert.equal(status.branchCount, 4);
  assert.equal(status.leafCount, 8);
});

test('Local src design tokens match src-tauri/tauri.conf.json window & theme specification 1:1', () => {
  const rootTauriConf = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'src-tauri/tauri.conf.json'), 'utf8')
  ) as {
    productName: string;
    version: string;
    identifier: string;
    app: { windows: Array<{ title: string; width: number; height: number; minWidth: number; theme: string }> };
  };
  const win = rootTauriConf.app.windows[0];

  assert.equal(TAURI_MIRROR_MANIFEST.productName, rootTauriConf.productName);
  assert.equal(TAURI_MIRROR_MANIFEST.version, rootTauriConf.version);
  assert.equal(TAURI_MIRROR_MANIFEST.identifier, rootTauriConf.identifier);
  assert.equal(TAURI_SYNCED_DESIGN_TOKENS.windowTitle, win.title);
  assert.equal(TAURI_SYNCED_DESIGN_TOKENS.desktopFrameMaxWidthPx, win.width);
  assert.equal(TAURI_SYNCED_DESIGN_TOKENS.desktopBaseHeightPx, win.height);
  assert.equal(TAURI_SYNCED_DESIGN_TOKENS.desktopMinWidthPx, win.minWidth);
  assert.equal(TAURI_SYNCED_DESIGN_TOKENS.themeMode, win.theme);

  const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.match(appSrc, /TauriSyncedShellBar/);
  assert.match(appSrc, /tauri-desktop-shell/);
  assert.match(appSrc, /hierarchy\/tier1-trunks\/database/);
});

test('External database files are cleanly organized outside src/ and src-tauri/ with zero conflict inside src/', () => {
  const rootDir = process.cwd();
  assert.equal(fs.existsSync(path.join(rootDir, 'database/manifest.json')), true);
  assert.equal(fs.existsSync(path.join(rootDir, 'database/sqlite_wal_schema.sql')), true);
  assert.equal(fs.existsSync(path.join(rootDir, 'firebase-applet-config.json')), true);
  assert.equal(fs.existsSync(path.join(rootDir, 'firebase-blueprint.json')), true);
  assert.equal(fs.existsSync(path.join(rootDir, 'firestore.rules')), true);

  assert.equal(DATABASE_HIERARCHY_SPEC.externalDatabaseFilesOnly, true);
  assert.equal(DATABASE_HIERARCHY_SPEC.zeroExternalApis, true);
  assert.equal(DATABASE_HIERARCHY_SPEC.localStore.tables.length, 4);

  // Verify ZERO raw database/rules/SQL files exist inside src/ or src-tauri/
  const forbiddenPattern = /\.(db|sqlite|sqlite3|sql)$|(^|\/)(firestore\.rules|firebase-blueprint\.json|firebase-applet-config\.json)$/;
  const srcFiles = walkFiles(path.join(rootDir, 'src'), new Set(['target']));
  const tauriFiles = walkFiles(path.join(rootDir, 'src-tauri'), new Set(['target']));

  for (const file of [...srcFiles, ...tauriFiles]) {
    const rel = path.relative(rootDir, file).replace(/\\/g, '/');
    assert.equal(
      forbiddenPattern.test(rel),
      false,
      `External database file leaked inside source tree: ${rel}`
    );
  }

  // Verify tsconfig.json isolates database/, src-tauri/, and src/src-tauri/
  const tsconfig = JSON.parse(fs.readFileSync(path.join(rootDir, 'tsconfig.json'), 'utf8')) as {
    exclude?: string[];
  };
  assert.ok(tsconfig.exclude?.includes('database'));
  assert.ok(tsconfig.exclude?.includes('src-tauri'));
  assert.ok(tsconfig.exclude?.includes('src/src-tauri'));
});

test('Local PC database isolation enforces LOCAL_PC_ONLY, zero Motorola/unauthorized devices, and ZERO external APIs', () => {
  const rootDir = process.cwd();

  const localEnv = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'database/local-env.json'), 'utf8')
  ) as {
    mode: string;
    cloudAutoConnect: boolean;
    zeroExternalApis: boolean;
    deviceAuthorizationPolicy: {
      authorizedDevicesOnly: boolean;
      allowMockOrUnapprovedDevices: boolean;
      requireExplicitUserConfirmation: boolean;
      blockedDeviceIdentifiers: string[];
    };
  };

  assert.equal(localEnv.mode, 'LOCAL_PC_ONLY');
  assert.equal(localEnv.cloudAutoConnect, false);
  assert.equal(localEnv.zeroExternalApis, true);
  assert.equal(localEnv.deviceAuthorizationPolicy.authorizedDevicesOnly, true);
  assert.equal(localEnv.deviceAuthorizationPolicy.allowMockOrUnapprovedDevices, false);
  assert.equal(localEnv.deviceAuthorizationPolicy.requireExplicitUserConfirmation, true);
  assert.ok(localEnv.deviceAuthorizationPolicy.blockedDeviceIdentifiers.includes('Motorola'));

  // Confirm ZERO external API packages remain in package.json
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
  };
  assert.equal(pkg.dependencies?.['@google/genai'], undefined);
  assert.equal(pkg.dependencies?.['firebase'], undefined);

  // Confirm deleted external API files do NOT exist
  const removedApiFiles = [
    'src/services/gemini.ts',
    'src/services/googleWorkspaceAuth.ts',
    'src/services/googleDriveService.ts',
    'src/services/googleSheetsService.ts',
    'src/services/googleWorkspaceSuiteService.ts',
    'src/services/firebaseClient.ts',
    'src/admin/aiStudioAdminConfig.ts',
    'src/utils/liquipediaService.ts',
    'src/components/GoogleDriveSyncPanel.tsx',
    'src/components/GoogleSheetsSyncPanel.tsx',
    'src/components/GoogleWorkspaceSuitePanel.tsx',
    'src/components/BallchasingCloudHub.tsx',
    'src/components/LiquipediaSyncPanel.tsx',
    'src/components/TauriAIAssistantModal.tsx',
  ];
  for (const rel of removedApiFiles) {
    assert.equal(fs.existsSync(path.join(rootDir, rel)), false, `External API file must remain deleted: ${rel}`);
  }

  // Confirm App.tsx, Header, AdminExportModal, TreeSynchronizerEngine contain zero cloud/API connections
  const appSrc = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8');
  assert.equal(appSrc.includes('testFirestoreConnection('), false);

  const headerSrc = fs.readFileSync(path.join(rootDir, 'src/components/Header.tsx'), 'utf8');
  assert.equal(headerSrc.includes('open-aistudio-settings-btn'), false);

  const adminModalSrc = fs.readFileSync(
    path.join(rootDir, 'src/components/AdminExportModal.tsx'),
    'utf8'
  );
  assert.equal(adminModalSrc.includes('GoogleDriveSyncPanel'), false);
  assert.equal(adminModalSrc.includes('BallchasingCloudHub'), false);
  assert.equal(adminModalSrc.includes('ai_studio_admin'), false);

  const treeEngineSrc = fs.readFileSync(
    path.join(rootDir, 'src/services/treeSynchronizerEngine.ts'),
    'utf8'
  );
  assert.equal(treeEngineSrc.includes('leaf_aistudio_proxy'), false);
  assert.equal(treeEngineSrc.includes('gemini-4-hydrogen'), false);
  assert.match(treeEngineSrc, /leaf_local_sqlite_wal/);

  const hierarchyMapSrc = fs.readFileSync(
    path.join(rootDir, 'src/components/HierarchicalSystemMap.tsx'),
    'utf8'
  );
  assert.equal(hierarchyMapSrc.includes('AI Studio'), false);
  assert.equal(hierarchyMapSrc.includes('leaf_aistudio_proxy'), false);

  const treeVizSrc = fs.readFileSync(
    path.join(rootDir, 'src/components/EngineTreeVisualizer.tsx'),
    'utf8'
  );
  assert.equal(treeVizSrc.includes('AI Studio'), false);
  assert.equal(treeVizSrc.includes('AI STUDIO'), false);
});
