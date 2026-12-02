/**
 * Local Color & Theme Engine (100% Local PC Storage · Tauri v2 Matched)
 * Unifies all surfaces, chrome, sidebar, borders, and accents across the entire
 * Rocket-engine desktop workspace via CSS custom properties.
 */

import { TAURI_SYNCED_DESIGN_TOKENS } from '../hierarchy/tier1-trunks/design';

export type LocalThemePresetId =
  | 'obsidian_cyan'
  | 'carbon_emerald'
  | 'titanium_amber'
  | 'cobalt_pro'
  | 'stealth_graphite';

export type WorkspaceDensity = 'comfortable' | 'compact';

export interface LocalThemePalette {
  id: LocalThemePresetId;
  nameEn: string;
  nameAr: string;
  taglineEn: string;
  taglineAr: string;
  tauriMatchedDefault?: boolean;
  tokens: {
    canvas: string;
    chrome: string;
    sidebar: string;
    surface: string;
    surfaceElevated: string;
    border: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    accent: string;
    accentSuccess: string;
    accentWarning: string;
    accentDanger: string;
  };
}

export interface LocalThemePreferences {
  presetId: LocalThemePresetId;
  customAccent: string | null;
  density: WorkspaceDensity;
  showGrid: boolean;
  sidebarCollapsed: boolean;
}

export interface ResolvedLocalTheme {
  preset: LocalThemePalette;
  preferences: LocalThemePreferences;
  activeAccent: string;
  accentSoft: string;
  accentBorder: string;
  accentForeground: string;
}

export const LOCAL_THEME_STORAGE_KEY = 'rocket_engine_local_theme_v1';

export const CURATED_ACCENT_SWATCHES: ReadonlyArray<{
  hex: string;
  nameEn: string;
  nameAr: string;
}> = [
  { hex: '#06b6d4', nameEn: 'Tauri Cyan', nameAr: 'سماوي Tauri' },
  { hex: '#10b981', nameEn: 'Telemetry Emerald', nameAr: 'زمردي قياسي' },
  { hex: '#f59e0b', nameEn: 'Apex Amber', nameAr: 'كهرماني رياضي' },
  { hex: '#3b82f6', nameEn: 'Cobalt Blue', nameAr: 'أزرق كوبالت' },
  { hex: '#a78bfa', nameEn: 'Stealth Violet', nameAr: 'بنفسجي صامت' },
  { hex: '#f43f5e', nameEn: 'Velocity Crimson', nameAr: 'قرمزي سرعة' },
];

export const LOCAL_THEME_PALETTES: ReadonlyArray<LocalThemePalette> = [
  {
    id: 'obsidian_cyan',
    nameEn: 'Obsidian Cyan',
    nameAr: 'أوبسيديان سماوي',
    taglineEn: 'Exact src-tauri Windows 11 dark default',
    taglineAr: 'التطابق الرسمي الافتراضي مع واجهة Tauri',
    tauriMatchedDefault: true,
    tokens: {
      canvas: TAURI_SYNCED_DESIGN_TOKENS.surfaces.canvas,
      chrome: TAURI_SYNCED_DESIGN_TOKENS.surfaces.chromeBar,
      sidebar: '#0e1524',
      surface: TAURI_SYNCED_DESIGN_TOKENS.surfaces.surface,
      surfaceElevated: TAURI_SYNCED_DESIGN_TOKENS.surfaces.surfaceElevated,
      border: TAURI_SYNCED_DESIGN_TOKENS.surfaces.borderHairline,
      textPrimary: '#e2e8f0',
      textSecondary: '#cbd5e1',
      textMuted: '#94a3b8',
      accent: TAURI_SYNCED_DESIGN_TOKENS.surfaces.accentPrimary,
      accentSuccess: TAURI_SYNCED_DESIGN_TOKENS.surfaces.accentSuccess,
      accentWarning: TAURI_SYNCED_DESIGN_TOKENS.surfaces.accentWarning,
      accentDanger: TAURI_SYNCED_DESIGN_TOKENS.surfaces.accentDanger,
    },
  },
  {
    id: 'carbon_emerald',
    nameEn: 'Carbon Emerald',
    nameAr: 'كربون زمردي',
    taglineEn: 'Low-glare matte carbon with telemetry green',
    taglineAr: 'كربون مطفي منخفض الوهج مع أخضر قياسي',
    tokens: {
      canvas: '#090e0c',
      chrome: '#0c1310',
      sidebar: '#0e1714',
      surface: '#111c18',
      surfaceElevated: '#162520',
      border: '#1f332c',
      textPrimary: '#e5efe9',
      textSecondary: '#c7d9cf',
      textMuted: '#8ca698',
      accent: '#10b981',
      accentSuccess: '#22c55e',
      accentWarning: '#f59e0b',
      accentDanger: '#ef4444',
    },
  },
  {
    id: 'titanium_amber',
    nameEn: 'Titanium Amber',
    nameAr: 'تيتانيوم كهرماني',
    taglineEn: 'Warm machined dark metal with precision amber',
    taglineAr: 'معدن داكن دافئ بلمسة كهرمانية دقيقة',
    tokens: {
      canvas: '#0e0c0a',
      chrome: '#13100d',
      sidebar: '#16130f',
      surface: '#1b1713',
      surfaceElevated: '#241f19',
      border: '#312a21',
      textPrimary: '#f1ece4',
      textSecondary: '#d8cfc3',
      textMuted: '#a39788',
      accent: '#f59e0b',
      accentSuccess: '#10b981',
      accentWarning: '#fbbf24',
      accentDanger: '#ef4444',
    },
  },
  {
    id: 'cobalt_pro',
    nameEn: 'Cobalt Telemetry',
    nameAr: 'كوبالت احترافي',
    taglineEn: 'Deep aerospace navy tuned for long sessions',
    taglineAr: 'كحلي هندسي عميق مريح لجلسات اللعب الطويلة',
    tokens: {
      canvas: '#080c16',
      chrome: '#0b101e',
      sidebar: '#0d1426',
      surface: '#111a2e',
      surfaceElevated: '#17233d',
      border: '#203052',
      textPrimary: '#e6edf8',
      textSecondary: '#c6d3e8',
      textMuted: '#8c9fbe',
      accent: '#3b82f6',
      accentSuccess: '#10b981',
      accentWarning: '#f59e0b',
      accentDanger: '#f43f5e',
    },
  },
  {
    id: 'stealth_graphite',
    nameEn: 'Stealth Graphite',
    nameAr: 'جرافيت صامت',
    taglineEn: 'Neutral monochrome studio slate with crisp violet',
    taglineAr: 'رمادي استوديو محايد مع لمسة بنفسجية هادئة',
    tokens: {
      canvas: '#0b0c0f',
      chrome: '#0f1115',
      sidebar: '#121419',
      surface: '#161920',
      surfaceElevated: '#1d212b',
      border: '#292e3b',
      textPrimary: '#eaecef',
      textSecondary: '#cfd4dc',
      textMuted: '#949ba8',
      accent: '#a78bfa',
      accentSuccess: '#10b981',
      accentWarning: '#f59e0b',
      accentDanger: '#f43f5e',
    },
  },
];

export const DEFAULT_LOCAL_THEME_PREFERENCES: LocalThemePreferences = {
  presetId: 'obsidian_cyan',
  customAccent: null,
  density: 'comfortable',
  showGrid: true,
  sidebarCollapsed: false,
};

export function normalizeHexColor(input: string | null | undefined): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  const match = /^#?([0-9a-fA-F]{6})$/.exec(trimmed);
  if (!match) return null;
  return `#${match[1].toLowerCase()}`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const normalized = normalizeHexColor(hex) ?? '#06b6d4';
  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clamped})`;
}

export function getReadableOnAccent(hex: string): string {
  const normalized = normalizeHexColor(hex) ?? '#06b6d4';
  const r = parseInt(normalized.slice(1, 3), 16) / 255;
  const g = parseInt(normalized.slice(3, 5), 16) / 255;
  const b = parseInt(normalized.slice(5, 7), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.42 ? '#081018' : '#f8fafc';
}

export function getLocalThemePalette(presetId: string): LocalThemePalette {
  return (
    LOCAL_THEME_PALETTES.find((p) => p.id === presetId) ?? LOCAL_THEME_PALETTES[0]
  );
}

export function resolveLocalTheme(
  prefs: LocalThemePreferences
): ResolvedLocalTheme {
  const preset = getLocalThemePalette(prefs.presetId);
  const activeAccent = normalizeHexColor(prefs.customAccent) ?? preset.tokens.accent;
  return {
    preset,
    preferences: {
      ...prefs,
      presetId: preset.id,
      customAccent: normalizeHexColor(prefs.customAccent),
    },
    activeAccent,
    accentSoft: hexToRgba(activeAccent, 0.14),
    accentBorder: hexToRgba(activeAccent, 0.46),
    accentForeground: getReadableOnAccent(activeAccent),
  };
}

export function loadLocalThemePreferences(): LocalThemePreferences {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_LOCAL_THEME_PREFERENCES };
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_THEME_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LOCAL_THEME_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<LocalThemePreferences>;
    const preset = getLocalThemePalette(parsed.presetId ?? 'obsidian_cyan');
    return {
      presetId: preset.id,
      customAccent: normalizeHexColor(parsed.customAccent),
      density: parsed.density === 'compact' ? 'compact' : 'comfortable',
      showGrid: typeof parsed.showGrid === 'boolean' ? parsed.showGrid : true,
      sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
    };
  } catch {
    return { ...DEFAULT_LOCAL_THEME_PREFERENCES };
  }
}

export function persistLocalThemePreferences(
  prefs: LocalThemePreferences
): LocalThemePreferences {
  const resolved = resolveLocalTheme(prefs).preferences;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCAL_THEME_STORAGE_KEY, JSON.stringify(resolved));
    } catch {
      // Ignore storage quota errors
    }
  }
  return resolved;
}

export function applyLocalThemeToDocument(
  prefs: LocalThemePreferences
): ResolvedLocalTheme {
  const resolved = resolveLocalTheme(prefs);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    const t = resolved.preset.tokens;
    root.style.setProperty('--re-canvas', t.canvas);
    root.style.setProperty('--re-chrome', t.chrome);
    root.style.setProperty('--re-sidebar', t.sidebar);
    root.style.setProperty('--re-surface', t.surface);
    root.style.setProperty('--re-surface-elevated', t.surfaceElevated);
    root.style.setProperty('--re-border', t.border);
    root.style.setProperty('--re-text-primary', t.textPrimary);
    root.style.setProperty('--re-text-secondary', t.textSecondary);
    root.style.setProperty('--re-text-muted', t.textMuted);
    root.style.setProperty('--re-accent', resolved.activeAccent);
    root.style.setProperty('--re-accent-soft', resolved.accentSoft);
    root.style.setProperty('--re-accent-border', resolved.accentBorder);
    root.style.setProperty('--re-accent-fg', resolved.accentForeground);
    root.style.setProperty('--re-grid-alpha', prefs.showGrid ? '0.032' : '0');
    root.style.setProperty(
      '--re-density-pad',
      prefs.density === 'compact' ? '1rem' : '1.5rem'
    );
    root.dataset.reTheme = resolved.preset.id;
    root.dataset.reDensity = prefs.density;
  }
  return resolved;
}
