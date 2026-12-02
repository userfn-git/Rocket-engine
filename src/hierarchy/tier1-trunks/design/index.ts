// Tier 1 Trunk: Synchronized Local-to-Tauri Desktop Design System
// Locks local web layout dimensions, surfaces, borders, and typography to src/src-tauri/tauri.conf.json.

import { TAURI_MIRROR_MANIFEST } from '../tauri-mirror';

export interface TauriSyncedDesignTokens {
  productName: string;
  windowTitle: string;
  identifier: string;
  themeMode: 'Dark';
  desktopFrameMaxWidthPx: number;
  desktopMinWidthPx: number;
  desktopBaseHeightPx: number;
  surfaces: {
    canvas: string;
    chromeBar: string;
    surface: string;
    surfaceElevated: string;
    borderHairline: string;
    accentPrimary: string;
    accentSuccess: string;
    accentWarning: string;
    accentDanger: string;
  };
  typography: {
    displayFamily: string;
    monoFamily: string;
    tabularNumsClass: string;
  };
}

export const TAURI_SYNCED_DESIGN_TOKENS: TauriSyncedDesignTokens = {
  productName: TAURI_MIRROR_MANIFEST.productName,
  windowTitle: TAURI_MIRROR_MANIFEST.window.title,
  identifier: TAURI_MIRROR_MANIFEST.identifier,
  themeMode: 'Dark',
  desktopFrameMaxWidthPx: TAURI_MIRROR_MANIFEST.window.width,
  desktopMinWidthPx: TAURI_MIRROR_MANIFEST.window.minWidth,
  desktopBaseHeightPx: TAURI_MIRROR_MANIFEST.window.height,
  surfaces: {
    canvas: '#0b0f17',
    chromeBar: '#0d1320',
    surface: '#111827',
    surfaceElevated: '#161f30',
    borderHairline: '#1e293b',
    accentPrimary: '#06b6d4',
    accentSuccess: '#10b981',
    accentWarning: '#f59e0b',
    accentDanger: '#ef4444',
  },
  typography: {
    displayFamily: "'Tajawal', 'Plus Jakarta Sans', system-ui, sans-serif",
    monoFamily: "'JetBrains Mono', ui-monospace, monospace",
    tabularNumsClass: 'font-mono tabular-nums',
  },
};

export const LOCAL_DESKTOP_THEME_IDS = [
  'obsidian_cyan',
  'carbon_emerald',
  'titanium_amber',
  'cobalt_pro',
  'stealth_graphite',
] as const;

export const DEFAULT_LOCAL_THEME_ID = 'obsidian_cyan' as const;

