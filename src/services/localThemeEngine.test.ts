import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_LOCAL_THEME_PREFERENCES,
  LOCAL_THEME_PALETTES,
  getLocalThemePalette,
  getReadableOnAccent,
  hexToRgba,
  normalizeHexColor,
  resolveLocalTheme,
} from './localThemeEngine';
import {
  DEFAULT_LOCAL_THEME_ID,
  LOCAL_DESKTOP_THEME_IDS,
  TAURI_SYNCED_DESIGN_TOKENS,
} from '../hierarchy/tier1-trunks/design';

test('LocalThemeEngine obsidian_cyan matches src-tauri design tokens 1:1 and exposes 5 curated palettes', () => {
  assert.equal(LOCAL_THEME_PALETTES.length, 5);
  assert.equal(LOCAL_DESKTOP_THEME_IDS.length, 5);
  assert.equal(DEFAULT_LOCAL_THEME_ID, 'obsidian_cyan');

  const tauriDefault = getLocalThemePalette('obsidian_cyan');
  assert.equal(tauriDefault.tauriMatchedDefault, true);
  assert.equal(tauriDefault.tokens.canvas, TAURI_SYNCED_DESIGN_TOKENS.surfaces.canvas);
  assert.equal(tauriDefault.tokens.chrome, TAURI_SYNCED_DESIGN_TOKENS.surfaces.chromeBar);
  assert.equal(tauriDefault.tokens.surface, TAURI_SYNCED_DESIGN_TOKENS.surfaces.surface);
  assert.equal(tauriDefault.tokens.surfaceElevated, TAURI_SYNCED_DESIGN_TOKENS.surfaces.surfaceElevated);
  assert.equal(tauriDefault.tokens.border, TAURI_SYNCED_DESIGN_TOKENS.surfaces.borderHairline);
  assert.equal(tauriDefault.tokens.accent, TAURI_SYNCED_DESIGN_TOKENS.surfaces.accentPrimary);

  // Unknown preset safely falls back to obsidian_cyan
  assert.equal(getLocalThemePalette('nonexistent_theme').id, 'obsidian_cyan');
});

test('LocalThemeEngine validates custom hex colors, computes soft alpha, and chooses readable contrast foreground', () => {
  assert.equal(normalizeHexColor('#10B981'), '#10b981');
  assert.equal(normalizeHexColor('f59e0b'), '#f59e0b');
  assert.equal(normalizeHexColor('#xyz'), null);
  assert.equal(normalizeHexColor(''), null);

  assert.equal(hexToRgba('#06b6d4', 0.14), 'rgba(6, 182, 212, 0.14)');
  assert.equal(getReadableOnAccent('#f59e0b'), '#081018');
  assert.equal(getReadableOnAccent('#1e1b4b'), '#f8fafc');

  const resolved = resolveLocalTheme({
    ...DEFAULT_LOCAL_THEME_PREFERENCES,
    presetId: 'carbon_emerald',
    customAccent: '#f59e0b',
    density: 'compact',
  });
  assert.equal(resolved.preset.id, 'carbon_emerald');
  assert.equal(resolved.activeAccent, '#f59e0b');
  assert.equal(resolved.accentSoft, 'rgba(245, 158, 11, 0.14)');
  assert.equal(resolved.accentForeground, '#081018');
});

test('Unified Local Desktop Shell wires LocalDesktopSidebar, LocalThemeStudio, TauriSyncedShellBar, and all 6 modules', () => {
  const rootDir = process.cwd();
  const appSrc = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8');
  const sidebarSrc = fs.readFileSync(path.join(rootDir, 'src/components/LocalDesktopSidebar.tsx'), 'utf8');
  const studioSrc = fs.readFileSync(path.join(rootDir, 'src/components/LocalThemeStudio.tsx'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(rootDir, 'src/index.css'), 'utf8');

  assert.match(appSrc, /LocalDesktopSidebar/);
  assert.match(appSrc, /LocalThemeStudio/);
  assert.match(appSrc, /applyLocalThemeToDocument/);
  assert.match(appSrc, /unified-local-desktop-app/);

  for (const viewId of [
    'dynamic_cockpit',
    'hardware_health',
    'macro_visualizer',
    'classic_pro',
    'unreal_symmetric',
    'profiles',
  ]) {
    assert.ok(sidebarSrc.includes(`'${viewId}'`), `LocalDesktopSidebar must include unified view ${viewId}`);
  }

  assert.match(studioSrc, /local-theme-studio-modal/);
  assert.match(studioSrc, /theme-reset-default-btn/);
  assert.match(cssSrc, /--re-sidebar:/);
  assert.match(cssSrc, /--re-accent-soft:/);
});
