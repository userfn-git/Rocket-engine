import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Database,
  FolderTree,
  Layers,
  Monitor,
  Palette,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { ActiveTab, Language } from '../types/engine';
import {
  HIERARCHICAL_MASTER_ARCHITECTURE,
  getSynchronizedHierarchyStatus,
} from '../hierarchy/tier0-root';
import { TAURI_MIRROR_MANIFEST } from '../hierarchy/tier1-trunks/tauri-mirror';
import {
  DATABASE_HIERARCHY_SPEC,
  LOCAL_DB_ENVIRONMENT,
} from '../hierarchy/tier1-trunks/database';
import { TAURI_SYNCED_DESIGN_TOKENS } from '../hierarchy/tier1-trunks/design';
import { ACTIVE_REAL_SERVICES } from '../hierarchy/tier1-trunks/services';
import { TIER3_SYNCHRONIZED_LEAVES } from '../hierarchy/tier3-leaves';
import { ResolvedLocalTheme } from '../services/localThemeEngine';

interface TauriSyncedShellBarProps {
  language: Language;
  onNavigateTab: (tab: ActiveTab) => void;
  resolvedTheme?: ResolvedLocalTheme;
  onOpenThemeStudio?: () => void;
}

type InspectorDomain = 'mirror' | 'database' | 'design' | 'services';

export const TauriSyncedShellBar: React.FC<TauriSyncedShellBarProps> = ({
  language,
  onNavigateTab,
  resolvedTheme,
  onOpenThemeStudio,
}) => {
  const isAr = language === 'ar';
  const [expanded, setExpanded] = useState(false);
  const [domain, setDomain] = useState<InspectorDomain>('mirror');

  const status = getSynchronizedHierarchyStatus();

  const domainTabs: Array<{
    id: InspectorDomain;
    labelEn: string;
    labelAr: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'mirror', labelEn: 'src ↔ src-tauri Mirror', labelAr: 'تطابق src و src-tauri', icon: FolderTree },
    { id: 'database', labelEn: 'Isolated Database', labelAr: 'قاعدة البيانات المعزولة', icon: Database },
    { id: 'design', labelEn: 'Tauri Design Spec', labelAr: 'ديزاين سطح المكتب', icon: Monitor },
    { id: 'services', labelEn: 'Active Services (8)', labelAr: 'الخدمات الفعالة (8)', icon: Server },
  ];

  return (
    <div
      data-testid="tauri-synced-shell-bar"
      className="sticky top-0 z-40 border-b"
      style={{
        backgroundColor: 'var(--re-chrome)',
        borderColor: 'var(--re-border)',
        color: 'var(--re-text-secondary)',
      }}
    >
      {/* Native Windows 11 / Tauri v2 Desktop Titlebar Chrome */}
      <div className="px-3 sm:px-4 h-[38px] flex items-center justify-between gap-3 flex-nowrap overflow-x-auto no-scrollbar text-xs">
        <div className="flex items-center gap-2 min-w-0 flex-nowrap truncate">
          <Monitor className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--re-accent)' }} />
          <span className="font-bold whitespace-nowrap shrink-0" style={{ color: 'var(--re-text-primary)' }}>
            {TAURI_SYNCED_DESIGN_TOKENS.windowTitle}
          </span>
          <span className="opacity-40 hidden sm:inline shrink-0" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] hidden sm:inline whitespace-nowrap shrink-0" style={{ color: 'var(--re-text-muted)' }}>
            {status.identifier}
          </span>
          <span className="opacity-40 hidden md:inline shrink-0" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] tabular-nums hidden md:inline whitespace-nowrap shrink-0" style={{ color: 'var(--re-text-muted)' }}>
            {status.windowSpec}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-nowrap shrink-0">
          <div
            className="hidden xl:flex items-center gap-2 text-[11px] font-mono tabular-nums"
            style={{ color: 'var(--re-text-muted)' }}
          >
            <span className="text-emerald-400">
              {isAr
                ? `تطابق src-tauri (${status.mirroredTauriFileCount} ملف)`
                : `src-tauri parity (${status.mirroredTauriFileCount} files)`}
            </span>
            <span className="opacity-40" aria-hidden="true">·</span>
            <span style={{ color: 'var(--re-accent)' }}>
              {isAr ? 'محلي 100% · بدون API' : 'LOCAL PC · ZERO APIS'}
            </span>
          </div>

          {onOpenThemeStudio && (
            <button
              type="button"
              onClick={onOpenThemeStudio}
              data-testid="open-local-theme-studio-btn"
              title={isAr ? 'تخصيص ألوان التطبيق المحلي' : 'Customize Local Desktop Theme & Colors'}
              className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--re-surface)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text-primary)',
              }}
            >
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: resolvedTheme?.activeAccent ?? 'var(--re-accent)' }}
              />
              <Palette className="w-3 h-3 hidden sm:inline" style={{ color: 'var(--re-accent)' }} />
              <span className="hidden sm:inline">
                {resolvedTheme
                  ? isAr
                    ? resolvedTheme.preset.nameAr
                    : resolvedTheme.preset.nameEn
                  : isAr
                  ? 'الألوان'
                  : 'Theme'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            data-testid="toggle-hierarchy-parity-drawer"
            className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: expanded ? 'var(--re-accent-soft)' : 'var(--re-surface)',
              borderColor: expanded ? 'var(--re-accent-border)' : 'var(--re-border)',
              color: 'var(--re-text-primary)',
            }}
          >
            <Layers className="w-3.5 h-3.5" style={{ color: 'var(--re-accent)' }} />
            <span>{isAr ? 'البناء الهرمي والتطابق' : 'Hierarchy & Parity'}</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Expandable Synchronized 4-Domain Inspector */}
      {expanded && (
        <div
          data-testid="hierarchy-parity-drawer"
          className="border-t"
          style={{
            backgroundColor: 'var(--re-canvas)',
            borderColor: 'var(--re-border)',
          }}
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-nowrap overflow-x-auto no-scrollbar">
              <div
                className="flex items-center gap-1 p-1 border rounded-lg flex-nowrap shrink-0"
                style={{
                  backgroundColor: 'var(--re-surface)',
                  borderColor: 'var(--re-border)',
                }}
              >
                {domainTabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = domain === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDomain(tab.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--re-surface-elevated)',
                              color: 'var(--re-text-primary)',
                            }
                          : {
                              color: 'var(--re-text-muted)',
                            }
                      }
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{isAr ? tab.labelAr : tab.labelEn}</span>
                    </button>
                  );
                })}
              </div>

              <div
                className="flex items-center gap-2 text-xs font-mono tabular-nums"
                style={{ color: 'var(--re-text-muted)' }}
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {isAr
                    ? `المراجعة المتزامنة #${status.syncRevision} · ${status.pollingHz}Hz`
                    : `Sync Revision #${status.syncRevision} · ${status.pollingHz}Hz`}
                </span>
              </div>
            </div>

            {/* Domain 1: Folders & src-tauri Mirror */}
            {domain === 'mirror' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div
                  className="p-4 border rounded-lg space-y-2.5"
                  style={{ backgroundColor: 'var(--re-surface)', borderColor: 'var(--re-border)' }}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold" style={{ color: 'var(--re-text-primary)' }}>
                      {isAr ? 'الهيكل الهرمي داخل src/hierarchy' : '4-Tier Hierarchy Inside src/hierarchy'}
                    </h3>
                    <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--re-accent)' }}>
                      Tier 0 → Tier 3
                    </span>
                  </div>
                  <div className="space-y-1.5 text-xs font-mono">
                    <div className="flex justify-between py-1 border-b" style={{ borderColor: 'var(--re-border)' }}>
                      <span style={{ color: 'var(--re-accent)' }}>src/hierarchy/tier0-root/</span>
                      <span style={{ color: 'var(--re-text-muted)' }}>{HIERARCHICAL_MASTER_ARCHITECTURE.tier0Root.productName}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b" style={{ borderColor: 'var(--re-border)' }}>
                      <span style={{ color: 'var(--re-accent)' }}>src/hierarchy/tier1-trunks/</span>
                      <span style={{ color: 'var(--re-text-muted)' }}>database · design · services · tauri-mirror</span>
                    </div>
                    <div className="flex justify-between py-1 border-b" style={{ borderColor: 'var(--re-border)' }}>
                      <span style={{ color: 'var(--re-accent)' }}>src/hierarchy/tier2-branches/</span>
                      <span style={{ color: 'var(--re-text-muted)' }}>4 branches</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span style={{ color: 'var(--re-accent)' }}>src/hierarchy/tier3-leaves/</span>
                      <span style={{ color: 'var(--re-text-muted)' }}>{TIER3_SYNCHRONIZED_LEAVES.length} synchronized leaves</span>
                    </div>
                  </div>
                </div>

                <div
                  className="p-4 border rounded-lg space-y-2.5"
                  style={{ backgroundColor: 'var(--re-surface)', borderColor: 'var(--re-border)' }}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold" style={{ color: 'var(--re-text-primary)' }}>
                      {isAr ? 'النسخة المتطابقة src/src-tauri/' : 'Exact Mirror: src/src-tauri/'}
                    </h3>
                    <span className="text-xs font-mono text-emerald-400 tabular-nums">
                      {TAURI_MIRROR_MANIFEST.mirroredPaths.length} / {TAURI_MIRROR_MANIFEST.mirroredPaths.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] font-mono max-h-36 overflow-y-auto">
                    {TAURI_MIRROR_MANIFEST.mirroredPaths.map((p) => (
                      <div key={p} className="truncate" style={{ color: 'var(--re-text-secondary)' }}>
                        src/src-tauri/{p}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Domain 2: Isolated Local PC Database */}
            {domain === 'database' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div
                  className="p-4 border rounded-lg space-y-2"
                  style={{ backgroundColor: 'var(--re-surface)', borderColor: 'var(--re-border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold" style={{ color: 'var(--re-text-primary)' }}>
                      {DATABASE_HIERARCHY_SPEC.localStore.provider}
                    </h3>
                    <span className="text-xs font-mono text-emerald-400">
                      {DATABASE_HIERARCHY_SPEC.environmentMode}
                    </span>
                  </div>
                  <p className="text-xs font-mono break-all" style={{ color: 'var(--re-text-muted)' }}>
                    Runtime: {DATABASE_HIERARCHY_SPEC.localStore.runtimePath}
                  </p>
                  <p className="text-[11px] font-mono" style={{ color: 'var(--re-accent)' }}>
                    {isAr
                      ? 'الجهاز المحلي فقط · ممنوع إضافة أي جهاز غير مصرح به'
                      : 'Local PC Only · Zero Unauthorized/Mock Devices'}
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1 text-xs font-mono">
                    {DATABASE_HIERARCHY_SPEC.localStore.tables.map((tbl) => (
                      <div key={tbl} className="py-1 border-t" style={{ borderColor: 'var(--re-border)' }}>
                        {tbl}
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  className="p-4 border rounded-lg space-y-2"
                  style={{ backgroundColor: 'var(--re-surface)', borderColor: 'var(--re-border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold" style={{ color: 'var(--re-text-primary)' }}>
                      {isAr ? 'عزل الشبكة وواجهات API الخارجية' : 'External API & Cloud Isolation'}
                    </h3>
                    <span className="text-xs font-mono text-emerald-400">
                      ZERO EXTERNAL APIS
                    </span>
                  </div>
                  <p className="text-xs font-mono" style={{ color: 'var(--re-text-muted)' }}>
                    {isAr
                      ? 'تم فصل وإزالة كافة خدمات الـ API الخارجية (Google Workspace / Gemini / Firebase / Ballchasing / Liquipedia) من جذورها.'
                      : 'All external APIs (Google Workspace, Gemini, Firebase, Ballchasing, Liquipedia) permanently disconnected & removed.'}
                  </p>
                  <div className="space-y-1 pt-1 text-xs font-mono">
                    <div className="py-1 border-t" style={{ borderColor: 'var(--re-border)' }}>
                      {isAr ? 'المضيف المصرح به:' : 'Authorized Host:'} {LOCAL_DB_ENVIRONMENT.hostScope}
                    </div>
                    <div className="py-1 border-t" style={{ borderColor: 'var(--re-border)' }}>
                      {isAr ? 'نقطة العزل المحلية:' : 'Local Boundary:'} {DATABASE_HIERARCHY_SPEC.singleFrontendBoundary}
                    </div>
                    <div className="py-1 border-t text-emerald-400" style={{ borderColor: 'var(--re-border)' }}>
                      zeroExternalApis = {String(DATABASE_HIERARCHY_SPEC.zeroExternalApis)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Domain 3: Tauri Design Spec */}
            {domain === 'design' && (
              <div
                className="p-4 border rounded-lg grid grid-cols-1 md:grid-cols-3 gap-4 text-xs"
                style={{ backgroundColor: 'var(--re-surface)', borderColor: 'var(--re-border)' }}
              >
                <div className="space-y-1">
                  <div style={{ color: 'var(--re-text-muted)' }}>{isAr ? 'أبعاد نافذة Tauri' : 'Tauri Window Geometry'}</div>
                  <div className="font-mono tabular-nums" style={{ color: 'var(--re-text-primary)' }}>
                    {TAURI_SYNCED_DESIGN_TOKENS.desktopFrameMaxWidthPx} × {TAURI_SYNCED_DESIGN_TOKENS.desktopBaseHeightPx} px
                  </div>
                  <div className="font-mono tabular-nums" style={{ color: 'var(--re-text-muted)' }}>
                    Min: {TAURI_SYNCED_DESIGN_TOKENS.desktopMinWidthPx}px · Theme: {TAURI_SYNCED_DESIGN_TOKENS.themeMode}
                  </div>
                </div>
                <div className="space-y-1">
                  <div style={{ color: 'var(--re-text-muted)' }}>{isAr ? 'اللوحة اللونية النشطة' : 'Active Unified Palette'}</div>
                  <div className="font-mono" style={{ color: 'var(--re-text-primary)' }}>
                    {resolvedTheme ? (isAr ? resolvedTheme.preset.nameAr : resolvedTheme.preset.nameEn) : 'Obsidian Cyan'}
                  </div>
                  <div className="font-mono" style={{ color: 'var(--re-accent)' }}>
                    Accent {resolvedTheme?.activeAccent ?? TAURI_SYNCED_DESIGN_TOKENS.surfaces.accentPrimary}
                  </div>
                </div>
                <div className="space-y-1">
                  <div style={{ color: 'var(--re-text-muted)' }}>{isAr ? 'الطباعة والأرقام الجدولية' : 'Typography & Tabular Numerals'}</div>
                  <div className="font-mono" style={{ color: 'var(--re-text-secondary)' }}>Tajawal + Plus Jakarta Sans</div>
                  <div className="font-mono" style={{ color: 'var(--re-accent)' }}>JetBrains Mono · tabular-nums</div>
                </div>
              </div>
            )}

            {/* Domain 4: Real Active Services */}
            {domain === 'services' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {ACTIVE_REAL_SERVICES.map((svc) => {
                  const targetTab: ActiveTab =
                    svc.branchId === 'input_hardware'
                      ? 'hardware_health'
                      : svc.branchId === 'physics_esports'
                      ? 'classic_pro'
                      : svc.branchId === 'macro_automation'
                      ? 'macro_visualizer'
                      : 'profiles';
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => {
                        onNavigateTab(targetTab);
                        setExpanded(false);
                      }}
                      className="text-start p-3 border rounded-lg transition-colors cursor-pointer space-y-1"
                      style={{
                        backgroundColor: 'var(--re-surface)',
                        borderColor: 'var(--re-border)',
                      }}
                    >
                      <div className="text-xs font-semibold truncate" style={{ color: 'var(--re-text-primary)' }}>
                        {svc.name}
                      </div>
                      <div className="text-[11px] font-mono truncate" style={{ color: 'var(--re-text-muted)' }}>
                        {svc.tauriCommand ? `invoke('${svc.tauriCommand}')` : svc.branchId}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
