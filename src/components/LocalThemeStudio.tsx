import React, { useState } from 'react';
import {
  Check,
  Grid3X3,
  LayoutGrid,
  Monitor,
  Palette,
  PanelLeft,
  RotateCcw,
  X,
} from 'lucide-react';
import { Language } from '../types/engine';
import {
  CURATED_ACCENT_SWATCHES,
  DEFAULT_LOCAL_THEME_PREFERENCES,
  LOCAL_THEME_PALETTES,
  LocalThemePreferences,
  LocalThemePresetId,
  ResolvedLocalTheme,
  normalizeHexColor,
} from '../services/localThemeEngine';
import { TAURI_SYNCED_DESIGN_TOKENS } from '../hierarchy/tier1-trunks/design';

interface LocalThemeStudioProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  resolvedTheme: ResolvedLocalTheme;
  onChangePreferences: (next: LocalThemePreferences) => void;
}

export const LocalThemeStudio: React.FC<LocalThemeStudioProps> = ({
  isOpen,
  onClose,
  language,
  resolvedTheme,
  onChangePreferences,
}) => {
  const isAr = language === 'ar';
  const [hexDraft, setHexDraft] = useState<string>(resolvedTheme.activeAccent);

  if (!isOpen) return null;

  const { preferences, preset, activeAccent } = resolvedTheme;

  const handleSelectPreset = (presetId: LocalThemePresetId) => {
    const nextPreset = LOCAL_THEME_PALETTES.find((p) => p.id === presetId);
    onChangePreferences({
      ...preferences,
      presetId,
      customAccent: null,
    });
    if (nextPreset) {
      setHexDraft(nextPreset.tokens.accent);
    }
  };

  const handleSelectAccent = (hex: string) => {
    const valid = normalizeHexColor(hex);
    if (!valid) return;
    setHexDraft(valid);
    onChangePreferences({
      ...preferences,
      customAccent: valid === preset.tokens.accent ? null : valid,
    });
  };

  const handleResetDefault = () => {
    onChangePreferences({ ...DEFAULT_LOCAL_THEME_PREFERENCES });
    setHexDraft(TAURI_SYNCED_DESIGN_TOKENS.surfaces.accentPrimary);
  };

  return (
    <div
      data-testid="local-theme-studio-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'واجهة الألوان والمظهر المحلي' : 'Local Color & Theme Studio'}
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="w-full max-w-2xl rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        style={{
          backgroundColor: 'var(--re-surface)',
          borderColor: 'var(--re-border)',
          color: 'var(--re-text-primary)',
        }}
      >
        {/* Header Bar */}
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--re-chrome)',
            borderColor: 'var(--re-border)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: 'var(--re-accent-soft)',
                borderColor: 'var(--re-accent-border)',
                color: 'var(--re-accent)',
              }}
            >
              <Palette className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold truncate" style={{ color: 'var(--re-text-primary)' }}>
                {isAr ? 'واجهة الألوان والمظهر المحلي (مطابقة لـ Tauri)' : 'Local Color & Desktop Appearance Studio'}
              </h2>
              <p className="text-[11px] font-mono truncate" style={{ color: 'var(--re-text-muted)' }}>
                {isAr
                  ? 'توحيد فوري لجميع الواجهات والألواح · حفظ محلي بدون أي API'
                  : 'Unified across all 6 desktop views · 100% local storage'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetDefault}
              data-testid="theme-reset-default-btn"
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--re-surface-elevated)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text-secondary)',
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isAr ? 'افتراضي Tauri' : 'Tauri Default'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="p-1.5 rounded-lg border transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--re-surface-elevated)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text-muted)',
              }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* 1. Curated Tauri-Matched Workstation Palettes */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--re-text-muted)' }}>
                {isAr ? 'لوحات ألوان سطح المكتب الموحدة' : 'Unified Desktop Workstation Palettes'}
              </h3>
              <span className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--re-accent)' }}>
                {isAr ? preset.nameAr : preset.nameEn}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {LOCAL_THEME_PALETTES.map((item) => {
                const isSelected = item.id === preferences.presetId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`theme-preset-${item.id}`}
                    onClick={() => handleSelectPreset(item.id)}
                    className="text-start p-3 rounded-lg border transition-colors cursor-pointer space-y-2.5"
                    style={{
                      backgroundColor: isSelected ? 'var(--re-surface-elevated)' : 'var(--re-canvas)',
                      borderColor: isSelected ? item.tokens.accent : 'var(--re-border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--re-text-primary)' }}>
                          <span className="truncate">{isAr ? item.nameAr : item.nameEn}</span>
                          {item.tauriMatchedDefault && (
                            <span className="text-[10px] font-mono" style={{ color: item.tokens.accent }}>
                              · Tauri
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--re-text-muted)' }}>
                          {isAr ? item.taglineAr : item.taglineEn}
                        </p>
                      </div>
                      <span
                        className="w-5 h-5 rounded-md flex items-center justify-center shrink-0 border"
                        style={{
                          backgroundColor: isSelected ? item.tokens.accent : 'transparent',
                          borderColor: isSelected ? item.tokens.accent : 'var(--re-border)',
                          color: '#081018',
                        }}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </div>

                    {/* 4-Swatch Live Token Strip (Canvas · Chrome · Surface · Accent) */}
                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { label: 'BG', color: item.tokens.canvas },
                        { label: 'CHR', color: item.tokens.chrome },
                        { label: 'SRF', color: item.tokens.surface },
                        { label: 'ACC', color: item.tokens.accent },
                      ].map((swatch) => (
                        <div
                          key={swatch.label}
                          className="h-6 rounded border flex items-end justify-between px-1.5 pb-0.5 text-[9px] font-mono"
                          style={{
                            backgroundColor: swatch.color,
                            borderColor: item.tokens.border,
                            color: swatch.label === 'ACC' ? '#081018' : item.tokens.textMuted,
                          }}
                        >
                          <span>{swatch.label}</span>
                        </div>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Accent Color Fine-Tuner */}
          <section
            className="p-3.5 rounded-lg border space-y-3"
            style={{
              backgroundColor: 'var(--re-canvas)',
              borderColor: 'var(--re-border)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold" style={{ color: 'var(--re-text-primary)' }}>
                  {isAr ? 'تخصيص اللون الأساسي للتطبيق (Accent)' : 'Primary Workstation Accent Color'}
                </h3>
                <p className="text-[11px]" style={{ color: 'var(--re-text-muted)' }}>
                  {isAr
                    ? 'يؤثر على الأزرار النشطة، مؤشرات التنقل، وشريط التمرير فوراً'
                    : 'Applies to active navigation, action highlights, and focus rings'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label={isAr ? 'اختيار لون مخصص' : 'Pick custom accent color'}
                  value={activeAccent}
                  onChange={(e) => handleSelectAccent(e.target.value)}
                  className="w-8 h-8 rounded border cursor-pointer bg-transparent p-0.5"
                  style={{ borderColor: 'var(--re-border)' }}
                />
                <input
                  type="text"
                  dir="ltr"
                  value={hexDraft}
                  onChange={(e) => {
                    setHexDraft(e.target.value);
                    const valid = normalizeHexColor(e.target.value);
                    if (valid) handleSelectAccent(valid);
                  }}
                  className="w-24 px-2 py-1 text-xs font-mono rounded border focus:outline-none"
                  style={{
                    backgroundColor: 'var(--re-surface)',
                    borderColor: 'var(--re-border)',
                    color: 'var(--re-text-primary)',
                  }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {CURATED_ACCENT_SWATCHES.map((swatch) => {
                const isCurrent = activeAccent.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => handleSelectAccent(swatch.hex)}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: isCurrent ? 'var(--re-surface-elevated)' : 'var(--re-surface)',
                      borderColor: isCurrent ? swatch.hex : 'var(--re-border)',
                      color: 'var(--re-text-primary)',
                    }}
                  >
                    <span
                      className="w-3 h-3 rounded-sm shrink-0"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <span>{isAr ? swatch.nameAr : swatch.nameEn}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Desktop Surface & Layout Controls */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() =>
                onChangePreferences({ ...preferences, showGrid: !preferences.showGrid })
              }
              className="p-3 rounded-lg border text-start transition-colors cursor-pointer space-y-1.5"
              style={{
                backgroundColor: preferences.showGrid ? 'var(--re-accent-soft)' : 'var(--re-canvas)',
                borderColor: preferences.showGrid ? 'var(--re-accent-border)' : 'var(--re-border)',
              }}
            >
              <div className="flex items-center justify-between">
                <Grid3X3 className="w-4 h-4" style={{ color: 'var(--re-accent)' }} />
                <span className="text-[11px] font-mono" style={{ color: 'var(--re-text-muted)' }}>
                  {preferences.showGrid ? 'ON' : 'OFF'}
                </span>
              </div>
              <div className="text-xs font-semibold" style={{ color: 'var(--re-text-primary)' }}>
                {isAr ? 'الشبكة الهندسية' : 'Engineering Grid'}
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                onChangePreferences({
                  ...preferences,
                  density: preferences.density === 'comfortable' ? 'compact' : 'comfortable',
                })
              }
              className="p-3 rounded-lg border text-start transition-colors cursor-pointer space-y-1.5"
              style={{
                backgroundColor: 'var(--re-canvas)',
                borderColor: 'var(--re-border)',
              }}
            >
              <div className="flex items-center justify-between">
                <LayoutGrid className="w-4 h-4" style={{ color: 'var(--re-accent)' }} />
                <span className="text-[11px] font-mono uppercase" style={{ color: 'var(--re-text-muted)' }}>
                  {preferences.density}
                </span>
              </div>
              <div className="text-xs font-semibold" style={{ color: 'var(--re-text-primary)' }}>
                {isAr ? 'كثافة الواجهة' : 'Workspace Density'}
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                onChangePreferences({
                  ...preferences,
                  sidebarCollapsed: !preferences.sidebarCollapsed,
                })
              }
              className="p-3 rounded-lg border text-start transition-colors cursor-pointer space-y-1.5"
              style={{
                backgroundColor: 'var(--re-canvas)',
                borderColor: 'var(--re-border)',
              }}
            >
              <div className="flex items-center justify-between">
                <PanelLeft className="w-4 h-4" style={{ color: 'var(--re-accent)' }} />
                <span className="text-[11px] font-mono uppercase" style={{ color: 'var(--re-text-muted)' }}>
                  {preferences.sidebarCollapsed ? 'RAIL' : 'FULL'}
                </span>
              </div>
              <div className="text-xs font-semibold" style={{ color: 'var(--re-text-primary)' }}>
                {isAr ? 'الشريط الجانبي' : 'Desktop Sidebar'}
              </div>
            </button>
          </section>
        </div>

        {/* Footer Spec Parity Strip */}
        <div
          className="px-5 py-3 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono"
          style={{
            backgroundColor: 'var(--re-chrome)',
            borderColor: 'var(--re-border)',
            color: 'var(--re-text-muted)',
          }}
        >
          <div className="flex items-center gap-2">
            <Monitor className="w-3.5 h-3.5" style={{ color: 'var(--re-accent)' }} />
            <span>
              {TAURI_SYNCED_DESIGN_TOKENS.windowTitle} · {TAURI_SYNCED_DESIGN_TOKENS.desktopFrameMaxWidthPx}×
              {TAURI_SYNCED_DESIGN_TOKENS.desktopBaseHeightPx} · {TAURI_SYNCED_DESIGN_TOKENS.themeMode}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--re-accent)',
              color: 'var(--re-accent-fg)',
            }}
          >
            {isAr ? 'تطبيق وإغلاق' : 'Apply & Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
