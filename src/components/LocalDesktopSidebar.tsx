import React from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  Flame,
  Gamepad2,
  Gauge,
  Network,
  Palette,
  Rocket,
  X,
} from 'lucide-react';
import { ActiveTab, Language, PhysicsConfig } from '../types/engine';
import { EsportBrandLogo } from './EsportBrandLogo';
import { ResolvedLocalTheme } from '../services/localThemeEngine';

interface LocalDesktopSidebarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  language: Language;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeProfileName: string;
  physicsConfig: PhysicsConfig;
  resolvedTheme: ResolvedLocalTheme;
  showHierarchyMap: boolean;
  onToggleHierarchyMap: () => void;
  onOpenThemeStudio: () => void;
  onOpenDownloadModal: () => void;
}

export interface UnifiedDesktopNavItem {
  id: ActiveTab;
  code: string;
  labelEn: string;
  labelAr: string;
  descEn: string;
  descAr: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  isActive: (tab: ActiveTab) => boolean;
}

export const UNIFIED_DESKTOP_NAV_ITEMS: UnifiedDesktopNavItem[] = [
  {
    id: 'dynamic_cockpit',
    code: '01',
    labelEn: 'Dynamic Cockpit',
    labelAr: 'غرفة القيادة الديناميكية',
    descEn: 'Live telemetry & quick macros',
    descAr: 'القياسات الحية والماكرو السريع',
    icon: Flame,
    isActive: (tab) => tab === 'dynamic_cockpit',
  },
  {
    id: 'hardware_health',
    code: '02',
    labelEn: 'Hardware Health & Logitech',
    labelAr: 'صحة الهاردوير و Logitech',
    descEn: 'Thermals, SQLite WAL & LGHUB',
    descAr: 'الحرارة، SQLite WAL والعتاد',
    icon: Gauge,
    isActive: (tab) => tab === 'hardware_health',
  },
  {
    id: 'macro_visualizer',
    code: '03',
    labelEn: 'Macro Timing Visualizer',
    labelAr: 'مخطط توقيتات الماكرو',
    descEn: 'Sub-ms timeline & sequences',
    descAr: 'المخطط الزمني بالمللي ثانية',
    icon: BarChart3,
    isActive: (tab) => tab === 'macro_visualizer',
  },
  {
    id: 'classic_pro',
    code: '04',
    labelEn: 'Classic Pro Engine',
    labelAr: 'المحرك الكلاسيكي الموحد',
    descEn: 'Tier 0 core · 256-LUT & physics',
    descAr: 'النواة الموحدة · المنحنيات والفيزياء',
    icon: Rocket,
    isActive: (tab) =>
      tab === 'classic_pro' ||
      tab === 'physics' ||
      tab === 'layer0' ||
      tab === 'unified_radar' ||
      tab === 'macros' ||
      tab === 'cpp_lua_studio' ||
      tab === 'history_audit' ||
      tab === 'streamer_overlay' ||
      tab === 'mechanics',
  },
  {
    id: 'unreal_symmetric',
    code: '05',
    labelEn: 'Unreal Symmetric 1:-1',
    labelAr: 'إنريل المتناظر 1:-1',
    descEn: 'Bipolar UE3 axis symmetry',
    descAr: 'تناظر محاور Unreal الثنائية',
    icon: Compass,
    isActive: (tab) => tab === 'unreal_symmetric',
  },
  {
    id: 'profiles',
    code: '06',
    labelEn: 'Profiles & TAInput.ini',
    labelAr: 'التهيئة والملفات (TAInput)',
    descEn: 'Local profiles & config sync',
    descAr: 'البروفايلات المحلية ومزامنة الملفات',
    icon: Gamepad2,
    isActive: (tab) => tab === 'profiles' || tab === 'gaming_profiles',
  },
];

export const LocalDesktopSidebar: React.FC<LocalDesktopSidebarProps> = ({
  activeTab,
  setActiveTab,
  language,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  activeProfileName,
  physicsConfig,
  resolvedTheme,
  showHierarchyMap,
  onToggleHierarchyMap,
  onOpenThemeStudio,
  onOpenDownloadModal,
}) => {
  const isAr = language === 'ar';

  const handleSelectNav = (tab: ActiveTab) => {
    setActiveTab(tab);
    onCloseMobile();
  };

  const sidebarBody = (isMobileDrawer: boolean) => {
    const compact = !isMobileDrawer && collapsed;
    return (
      <div
        className="flex flex-col h-full select-none"
        style={{
          backgroundColor: 'var(--re-sidebar)',
          color: 'var(--re-text-primary)',
        }}
      >
        {/* Brand Lockup + Collapse Control */}
        <div
          className={`h-14 px-3 border-b flex items-center ${
            compact ? 'justify-center' : 'justify-between'
          } gap-2 shrink-0`}
          style={{ borderColor: 'var(--re-border)' }}
        >
          <div className="flex items-center min-w-0">
            <EsportBrandLogo size={compact ? 32 : 34} showText={!compact} />
          </div>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label={isAr ? 'إغلاق القائمة' : 'Close navigation'}
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{
                backgroundColor: 'var(--re-surface)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text-muted)',
              }}
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              data-testid="sidebar-collapse-toggle"
              title={
                compact
                  ? isAr
                    ? 'توسيع الشريط الجانبي'
                    : 'Expand Sidebar'
                  : isAr
                  ? 'تصغير الشريط الجانبي'
                  : 'Collapse Sidebar'
              }
              className="p-1.5 rounded-md border transition-colors cursor-pointer shrink-0 hover:opacity-90"
              style={{
                backgroundColor: 'var(--re-surface)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text-muted)',
              }}
            >
              {compact ? (
                isAr ? (
                  <ChevronLeft className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )
              ) : isAr ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronLeft className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>

        {/* Unified 6-Module Navigation List */}
        <nav
          aria-label={isAr ? 'القائمة الموحدة للتطبيق المحلي' : 'Unified Local Desktop Navigation'}
          className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1"
        >
          {!compact && (
            <div
              className="px-2 pb-1.5 text-[10px] font-mono uppercase tracking-wider flex items-center justify-between"
              style={{ color: 'var(--re-text-muted)' }}
            >
              <span>{isAr ? 'واجهات التطبيق الموحدة' : 'Unified Workspaces'}</span>
              <span className="tabular-nums">6 / 6</span>
            </div>
          )}

          {UNIFIED_DESKTOP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.isActive(activeTab);
            const label = isAr ? item.labelAr : item.labelEn;
            const desc = isAr ? item.descAr : item.descEn;

            return (
              <button
                key={item.id}
                type="button"
                data-testid={`desktop-nav-${item.id}`}
                onClick={() => handleSelectNav(item.id)}
                title={compact ? label : undefined}
                className={`w-full flex items-center ${
                  compact ? 'justify-center px-2 py-2.5' : 'justify-between px-2.5 py-2'
                } rounded-lg border text-start transition-colors cursor-pointer`}
                style={
                  active
                    ? {
                        backgroundColor: 'var(--re-accent-soft)',
                        borderColor: 'var(--re-accent-border)',
                        color: 'var(--re-text-primary)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        borderColor: 'transparent',
                        color: 'var(--re-text-secondary)',
                      }
                }
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className="w-4 h-4 shrink-0"
                    style={{ color: active ? 'var(--re-accent)' : 'var(--re-text-muted)' }}
                  />
                  {!compact && (
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate whitespace-nowrap">{label}</div>
                      <div
                        className="text-[10px] truncate"
                        style={{ color: 'var(--re-text-muted)' }}
                      >
                        {desc}
                      </div>
                    </div>
                  )}
                </div>
                {!compact && (
                  <span
                    className="text-[10px] font-mono tabular-nums shrink-0"
                    style={{ color: active ? 'var(--re-accent)' : 'var(--re-text-muted)' }}
                  >
                    {item.code}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Compact Active Profile Telemetry Summary */}
        {!compact && (
          <div
            className="mx-2.5 mb-2.5 p-2.5 rounded-lg border text-[11px] font-mono space-y-1.5"
            style={{
              backgroundColor: 'var(--re-canvas)',
              borderColor: 'var(--re-border)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: 'var(--re-text-muted)' }}>
                {isAr ? 'البروفايل النشط' : 'Active Profile'}
              </span>
              <span className="truncate font-semibold max-w-[120px]" style={{ color: 'var(--re-text-primary)' }}>
                {activeProfileName}
              </span>
            </div>
            <div
              className="grid grid-cols-3 gap-1 pt-1.5 border-t text-center tabular-nums"
              style={{ borderColor: 'var(--re-border)' }}
            >
              <div>
                <div className="text-[9px]" style={{ color: 'var(--re-text-muted)' }}>EXP</div>
                <div className="font-bold" style={{ color: 'var(--re-accent)' }}>
                  {physicsConfig.curveExponent.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[9px]" style={{ color: 'var(--re-text-muted)' }}>DZ</div>
                <div className="font-bold" style={{ color: 'var(--re-text-primary)' }}>
                  {physicsConfig.internalDeadzone.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[9px]" style={{ color: 'var(--re-text-muted)' }}>CAP</div>
                <div className="font-bold text-amber-400">2300</div>
              </div>
            </div>
          </div>
        )}

        {/* Local Desktop Tools Footer */}
        <div
          className="p-2.5 border-t space-y-1.5 shrink-0"
          style={{ borderColor: 'var(--re-border)' }}
        >
          <button
            type="button"
            onClick={() => {
              onOpenThemeStudio();
              onCloseMobile();
            }}
            data-testid="sidebar-theme-studio-btn"
            title={isAr ? 'واجهة الألوان والمظهر' : 'Color & Theme Studio'}
            className={`w-full flex items-center ${
              compact ? 'justify-center px-2 py-2' : 'justify-between px-2.5 py-2'
            } rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap`}
            style={{
              backgroundColor: 'var(--re-surface)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text-primary)',
            }}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Palette className="w-4 h-4 shrink-0" style={{ color: 'var(--re-accent)' }} />
              {!compact && (
                <span className="truncate">
                  {isAr ? 'الألوان والمظهر' : 'Color & Theme'}
                </span>
              )}
            </span>
            {!compact && (
              <span className="flex items-center gap-1.5 shrink-0">
                <span
                  className="w-3 h-3 rounded-sm border"
                  style={{
                    backgroundColor: resolvedTheme.activeAccent,
                    borderColor: 'var(--re-border)',
                  }}
                />
                <span className="text-[10px] font-mono" style={{ color: 'var(--re-text-muted)' }}>
                  {isAr ? resolvedTheme.preset.nameAr.split(' ')[0] : resolvedTheme.preset.nameEn.split(' ')[0]}
                </span>
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleHierarchyMap}
            data-testid="sidebar-hierarchy-map-toggle"
            title={isAr ? 'خريطة البناء الهرمي' : 'Toggle Hierarchy Map'}
            className={`w-full flex items-center ${
              compact ? 'justify-center px-2 py-2' : 'justify-between px-2.5 py-1.5'
            } rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap`}
            style={{
              backgroundColor: showHierarchyMap ? 'var(--re-accent-soft)' : 'transparent',
              borderColor: showHierarchyMap ? 'var(--re-accent-border)' : 'var(--re-border)',
              color: showHierarchyMap ? 'var(--re-text-primary)' : 'var(--re-text-muted)',
            }}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Network className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--re-accent)' }} />
              {!compact && (
                <span className="truncate">
                  {isAr ? 'خريطة المسارات الهرمية' : 'Hierarchy Map'}
                </span>
              )}
            </span>
            {!compact && (
              <span className="text-[10px] font-mono">
                {showHierarchyMap ? (isAr ? 'مفتوح' : 'ON') : isAr ? 'مغلق' : 'OFF'}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenDownloadModal();
              onCloseMobile();
            }}
            title={isAr ? 'تصدير الحزمة المحلية المستقلة' : 'Export Local Standalone Bundle'}
            className={`w-full flex items-center ${
              compact ? 'justify-center px-2 py-2' : 'gap-2 px-2.5 py-1.5'
            } rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap`}
            style={{
              backgroundColor: 'transparent',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text-muted)',
            }}
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            {!compact && (
              <span className="truncate">
                {isAr ? 'حزمة التشغيل المحلية' : 'Local Bundle'}
              </span>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Persistent Desktop Sidebar (lg+) */}
      <aside
        data-testid="local-desktop-sidebar"
        className={`hidden lg:block shrink-0 border-e sticky top-[38px] h-[calc(100vh-38px)] transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[252px]'
        }`}
        style={{ borderColor: 'var(--re-border)' }}
      >
        {sidebarBody(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            className="relative z-10 w-[272px] max-w-[85vw] h-full border-e shadow-2xl"
            style={{ borderColor: 'var(--re-border)' }}
          >
            {sidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
};
