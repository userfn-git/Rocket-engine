import React, { useState, useEffect } from 'react';
import {
  PhysicsConfig,
  KeyBinding,
  MacroTemplate,
  MacroTimingConfig,
  GameProfile,
  ActiveTab,
  Language,
} from './types/engine';
import {
  INITIAL_PHYSICS_CONFIG,
  INITIAL_KEYBINDINGS,
  INITIAL_MACRO_TIMINGS,
  INITIAL_GAME_PROFILES,
} from './data/initialData';
import { Header } from './components/Header';
import { ClassicProEngine } from './components/ClassicProEngine';
import { UnrealSymmetricEngine } from './components/UnrealSymmetricEngine';
import { TauriInputProfileManager } from './components/TauriInputProfileManager';
import { DynamicMasterCockpit } from './components/DynamicMasterCockpit';
import { HardwareHealthDashboard } from './components/HardwareHealthDashboard';
import { MacroTimingVisualizer } from './components/MacroTimingVisualizer';
import { StandalonePackageDownloadModal } from './components/StandalonePackageDownloadModal';
import { AdminExportModal, AdminHubTab } from './components/AdminExportModal';
import { Zap } from 'lucide-react';
import { initTempScratchBuffers, getHardwareFingerprint } from './services/fnproNativeBridge';
import { initTelemetryDb } from './hierarchy/tier1-trunks/database';
import { HIERARCHICAL_MASTER_ARCHITECTURE } from './hierarchy/tier0-root';
import { TauriSyncedShellBar } from './components/TauriSyncedShellBar';
import { LocalDesktopSidebar } from './components/LocalDesktopSidebar';
import { LocalThemeStudio } from './components/LocalThemeStudio';
import {
  LocalThemePreferences,
  applyLocalThemeToDocument,
  loadLocalThemePreferences,
  persistLocalThemePreferences,
  resolveLocalTheme,
} from './services/localThemeEngine';
import { recordAuditEntry } from './utils/engineAuditLog';
import {
  buildUnifiedMasterProfileSnapshot,
  loadUnifiedMasterProfileSnapshot,
  persistUnifiedMasterProfileArm,
  syncProfilesWithPhysicsAndBindings,
} from './services/unifiedProfileArm';
import {
  DEFAULT_MACRO_TEMPLATES,
  mergeWithBuiltInMacroTemplates,
} from './services/macroTemplates';
import { globalTreeSynchronizer } from './services/treeSynchronizerEngine';
import { HierarchicalSystemMap } from './components/HierarchicalSystemMap';

const STORAGE_KEY_PHYSICS = 'fnpro_unified_physics_config';
const STORAGE_KEY_KEYBINDINGS = 'fnpro_unified_keybindings';
const STORAGE_KEY_MACRO_TIMINGS = 'fnpro_unified_macro_timings';
const STORAGE_KEY_PROFILES = 'fnpro_unified_game_profiles';
const STORAGE_KEY_ACTIVE_PROFILE = 'fnpro_unified_active_profile_id';
const STORAGE_KEY_LANGUAGE = 'fnpro_unified_language';

export default function App() {
  const [physicsConfig, setPhysicsConfig] = useState<PhysicsConfig>(() => {
    const unified = loadUnifiedMasterProfileSnapshot();
    if (unified?.physicsConfig) return unified.physicsConfig;
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_PHYSICS) || localStorage.getItem('fnpro_classic_pro_config_v2');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed.curveExponent === 'number') {
            return parsed;
          }
        }
      } catch (e) {
        console.error('Error loading physics config from storage:', e);
      }
    }
    return INITIAL_PHYSICS_CONFIG;
  });

  const [keybindings, setKeybindings] = useState<KeyBinding[]>(() => {
    const unified = loadUnifiedMasterProfileSnapshot();
    if (unified?.keybindings && unified.keybindings.length > 0) return unified.keybindings;
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_KEYBINDINGS);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed;
          }
        }
      } catch (e) {
        console.error('Error loading keybindings from storage:', e);
      }
    }
    return INITIAL_KEYBINDINGS;
  });

  const [macroTimings, setMacroTimings] = useState<MacroTimingConfig>(() => {
    const unified = loadUnifiedMasterProfileSnapshot();
    if (unified?.macroTimings?.fastAerial) return unified.macroTimings;
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_MACRO_TIMINGS);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && parsed.fastAerial && typeof parsed.fastAerial.firstJumpSleep === 'number') {
            return parsed;
          }
        }
      } catch (e) {
        console.error('Error loading macro timings from storage:', e);
      }
    }
    return INITIAL_MACRO_TIMINGS;
  });

  const [macroTemplates, setMacroTemplates] = useState<MacroTemplate[]>(() => {
    const unified = loadUnifiedMasterProfileSnapshot();
    if (unified?.microsoftGameInput?.macroTemplates?.length) {
      return mergeWithBuiltInMacroTemplates(unified.microsoftGameInput.macroTemplates);
    }
    return mergeWithBuiltInMacroTemplates(DEFAULT_MACRO_TEMPLATES);
  });

  const [activeMacroTemplateId, setActiveMacroTemplateId] = useState<string | null>(() => {
    const unified = loadUnifiedMasterProfileSnapshot();
    if (unified?.microsoftGameInput?.activeTemplateId !== undefined) {
      return unified.microsoftGameInput.activeTemplateId;
    }
    return DEFAULT_MACRO_TEMPLATES[0]?.id ?? null;
  });

  const [gameProfiles, setGameProfiles] = useState<GameProfile[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_PROFILES);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed;
          }
        }
      } catch (e) {
        console.error('Error loading profiles from storage:', e);
      }
    }
    return INITIAL_GAME_PROFILES;
  });

  const [activeProfileId, setActiveProfileId] = useState<string>(() => {
    const unified = loadUnifiedMasterProfileSnapshot();
    if (unified?.activeProfile?.id) return unified.activeProfile.id;
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_KEY_ACTIVE_PROFILE);
      if (saved) return saved;
    }
    return 'my_unified_profile';
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam) {
        return tabParam as ActiveTab;
      }
      if (params.get('streamer_overlay') === '1') {
        return 'unified_radar';
      }
    }
    return 'dynamic_cockpit';
  });

  const [language, setLanguage] = useState<Language>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_KEY_LANGUAGE);
      if (saved === 'ar' || saved === 'en') return saved;
    }
    return 'ar';
  });

  // Unified Local Color & Desktop Appearance Preferences (Tauri-matched)
  const [themePreferences, setThemePreferences] = useState<LocalThemePreferences>(() =>
    loadLocalThemePreferences()
  );
  const [showThemeStudio, setShowThemeStudio] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [showHierarchyMap, setShowHierarchyMap] = useState<boolean>(false);

  const [showDownloadModal, setShowDownloadModal] = useState<boolean>(false);
  const [devHubInitialTab, setDevHubInitialTab] = useState<AdminHubTab>('zip_exporter');
  const [showDevHub, setShowDevHub] = useState<boolean>(false);
  const [f12Notification, setF12Notification] = useState<string | null>(null);

  const resolvedTheme = React.useMemo(
    () => resolveLocalTheme(themePreferences),
    [themePreferences]
  );

  // Sync active local theme tokens directly to document root CSS variables + localStorage
  useEffect(() => {
    persistLocalThemePreferences(themePreferences);
    applyLocalThemeToDocument(themePreferences);
  }, [themePreferences]);

  const handleNavigateTab = (tab: ActiveTab) => {
    setActiveTab(tab);
  };

  const isAr = language === 'ar';

  const synchronizedProfiles = React.useMemo(
    () => syncProfilesWithPhysicsAndBindings(gameProfiles, activeProfileId, physicsConfig, keybindings),
    [gameProfiles, activeProfileId, physicsConfig, keybindings]
  );

  const activeProfileName =
    synchronizedProfiles.find((p) => p.id === activeProfileId)?.name || 'FNPro Master Profile';

  const unifiedProfileArm = React.useMemo(
    () =>
      buildUnifiedMasterProfileSnapshot({
        profiles: synchronizedProfiles,
        activeProfileId,
        physicsConfig,
        keybindings,
        macroTimings,
        macroTemplates,
        activeMacroTemplateId,
      }),
    [
      synchronizedProfiles,
      activeProfileId,
      physicsConfig,
      keybindings,
      macroTimings,
      macroTemplates,
      activeMacroTemplateId,
    ]
  );

  // Persistent synchronization across Single Master Profile Arm, localStorage, Tauri, and localhost server
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PHYSICS, JSON.stringify(physicsConfig));
      localStorage.setItem('fnpro_classic_pro_config_v2', JSON.stringify(physicsConfig));
      localStorage.setItem('fnpro_unreal_symmetric_config_v2', JSON.stringify(physicsConfig));
      localStorage.setItem(STORAGE_KEY_KEYBINDINGS, JSON.stringify(keybindings));
      localStorage.setItem(STORAGE_KEY_MACRO_TIMINGS, JSON.stringify(macroTimings));
      localStorage.setItem(STORAGE_KEY_PROFILES, JSON.stringify(synchronizedProfiles));
      localStorage.setItem(STORAGE_KEY_ACTIVE_PROFILE, activeProfileId);
      localStorage.setItem(STORAGE_KEY_LANGUAGE, language);
    } catch {}
    globalTreeSynchronizer.updateConfig(physicsConfig, macroTimings, keybindings);
    persistUnifiedMasterProfileArm(unifiedProfileArm);
  }, [physicsConfig, keybindings, macroTimings, synchronizedProfiles, activeProfileId, language, unifiedProfileArm]);

  // Initialize Local PC Temp Scratch Buffers, Local SQLite WAL Database & Hardware Fingerprint on mount
  // (100% LOCAL_PC_ONLY: Zero external APIs or cloud SDK connections)
  useEffect(() => {
    initTempScratchBuffers().catch(console.error);
    initTelemetryDb().catch(console.error);
    getHardwareFingerprint().catch(console.error);
  }, []);

  // Global F12 hotkey listener for mechanical sequence check
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F12' || e.code === 'F12') {
        e.preventDefault();
        setF12Notification(
          isAr
            ? '⚡ تم تشغيل اختبار التسلسل الفيزيائي F12: (تيربو 2300 uu/s -> قفز عمودي -> درفت وانجراف -> استعادة التوازن)'
            : '⚡ F12 Mechanical Sequence Triggered: (2300 uu/s Boost -> Liftoff -> Drift -> Ground Recovery)'
        );
        setTimeout(() => setF12Notification(null), 4000);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isAr]);

  const handleUpdateProfile = (updated: GameProfile) => {
    const oldProf = gameProfiles.find((p) => p.id === updated.id);
    setGameProfiles(gameProfiles.map((p) => (p.id === updated.id ? updated : p)));
    recordAuditEntry({
      section: 'profiles',
      sectionNameAr: 'التهيئة وملفات اللعبة',
      sectionNameEn: 'Profiles & Configurations',
      paramKey: `profile_${updated.id}`,
      paramLabelAr: `بروفايل: ${updated.nameAr || updated.name}`,
      paramLabelEn: `Profile: ${updated.name}`,
      oldValue: oldProf?.tier || 'Custom',
      newValue: updated.tier,
      changeType: 'param_tune',
    });
  };

  const handleAddNewProfile = (newProf: GameProfile) => {
    setGameProfiles([...gameProfiles, newProf]);
    setActiveProfileId(newProf.id);
    recordAuditEntry({
      section: 'profiles',
      sectionNameAr: 'التهيئة وملفات اللعبة',
      sectionNameEn: 'Profiles & Configurations',
      paramKey: `profile_${newProf.id}`,
      paramLabelAr: `إنشاء بروفايل: ${newProf.nameAr || newProf.name}`,
      paramLabelEn: `Create Profile: ${newProf.name}`,
      oldValue: 'None',
      newValue: newProf.tier,
      changeType: 'preset_apply',
    });
  };

  const handleDeleteProfile = (id: string) => {
    const target = gameProfiles.find((p) => p.id === id);
    setGameProfiles(gameProfiles.filter((p) => p.id !== id));
    if (activeProfileId === id) {
      setActiveProfileId('my_unified_profile');
    }
    if (target) {
      recordAuditEntry({
        section: 'profiles',
        sectionNameAr: 'التهيئة وملفات اللعبة',
        sectionNameEn: 'Profiles & Configurations',
        paramKey: `profile_${target.id}`,
        paramLabelAr: `حذف بروفايل: ${target.nameAr || target.name}`,
        paramLabelEn: `Delete Profile: ${target.name}`,
        oldValue: target.name,
        newValue: 'Deleted',
        changeType: 'preset_apply',
      });
    }
  };

  const handleImportProfiles = (importedProfiles: GameProfile[]) => {
    const existingMap = new Map(gameProfiles.map((p) => [p.id, p]));
    importedProfiles.forEach((p) => existingMap.set(p.id, p));
    const merged = Array.from(existingMap.values());
    setGameProfiles(merged);
    if (importedProfiles.length > 0) {
      setActiveProfileId(importedProfiles[0].id);
      recordAuditEntry({
        section: 'profiles',
        sectionNameAr: 'التهيئة وملفات اللعبة',
        sectionNameEn: 'Profiles & Configurations',
        paramKey: 'batch_import',
        paramLabelAr: 'استيراد جماعي للملفات',
        paramLabelEn: 'Batch Profile Import',
        oldValue: `${gameProfiles.length} profiles`,
        newValue: `${merged.length} profiles`,
        changeType: 'preset_apply',
      });
    }
  };

  return (
    <div
      data-testid="unified-local-desktop-app"
      className={`min-h-screen flex flex-col re-canvas ${themePreferences.showGrid ? 'carbon-grid' : ''}`}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Layer 1: Native Windows 11 / Tauri-Matched Desktop Window Chrome Bar */}
      <TauriSyncedShellBar
        language={language}
        onNavigateTab={handleNavigateTab}
        resolvedTheme={resolvedTheme}
        onOpenThemeStudio={() => setShowThemeStudio(true)}
      />

      {/* Layer 2: Unified Local Desktop Application Shell (Persistent Sidebar + Main Viewport) */}
      <div className="flex-1 flex min-w-0">
        <LocalDesktopSidebar
          activeTab={activeTab}
          setActiveTab={handleNavigateTab}
          language={language}
          collapsed={themePreferences.sidebarCollapsed}
          onToggleCollapse={() =>
            setThemePreferences((prev) => ({ ...prev, sidebarCollapsed: !prev.sidebarCollapsed }))
          }
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
          activeProfileName={activeProfileName}
          physicsConfig={physicsConfig}
          resolvedTheme={resolvedTheme}
          showHierarchyMap={showHierarchyMap}
          onToggleHierarchyMap={() => setShowHierarchyMap((prev) => !prev)}
          onOpenThemeStudio={() => setShowThemeStudio(true)}
          onOpenDownloadModal={() => setShowDownloadModal(true)}
        />

        {/* Primary Desktop Workspace Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Single-Row Contextual Workspace Top Bar */}
          <Header
            activeTab={activeTab}
            setActiveTab={handleNavigateTab}
            language={language}
            setLanguage={setLanguage}
            resolvedTheme={resolvedTheme}
            onOpenMobileNav={() => setMobileNavOpen(true)}
            onOpenThemeStudio={() => setShowThemeStudio(true)}
            onOpenDeveloperHub={() => {
              setDevHubInitialTab('zip_exporter');
              setShowDevHub(true);
            }}
          />

          {/* Main Unified Viewport (1440px Tauri Desktop Baseline) */}
          <main className="tauri-desktop-shell re-workspace-viewport flex-1 px-4 sm:px-6 py-5 space-y-5">
            {/* F12 Global Sequence Trigger Notification */}
            {f12Notification && (
              <div
                className="border rounded-xl p-3 text-center text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
                style={{
                  backgroundColor: 'var(--re-accent-soft)',
                  borderColor: 'var(--re-accent-border)',
                  color: 'var(--re-text-primary)',
                }}
              >
                <Zap className="w-4 h-4 shrink-0" style={{ color: 'var(--re-accent)' }} />
                <span>{f12Notification}</span>
              </div>
            )}

            {/* Collapsible 4-Tier Hierarchical Backbone (Toggleable from Sidebar without crowding viewport) */}
            {showHierarchyMap && (
              <HierarchicalSystemMap
                language={language}
                activeTab={activeTab}
                onNavigateRoute={(route) => {
                  if (route === 'cockpit') handleNavigateTab('dynamic_cockpit');
                  else if (route === 'hardware') handleNavigateTab('hardware_health');
                  else if (route === 'macro_visualizer') handleNavigateTab('macro_visualizer');
                  else if (route === 'keyboard') handleNavigateTab('layer0');
                  else if (route === 'classic_pro') handleNavigateTab('classic_pro');
                  else if (route === 'symmetric') handleNavigateTab('unreal_symmetric');
                  else if (route === 'profiles') handleNavigateTab('profiles');
                  else if (route === 'logitech_settings') {
                    window.dispatchEvent(
                      new CustomEvent('fnpro_open_engine_settings', {
                        detail: { tab: 'logitech' },
                      })
                    );
                  }
                }}
              />
            )}

            {/* Unified Master Engine Views */}
            <div className="transition-opacity duration-150">
              {activeTab === 'dynamic_cockpit' && (
                <DynamicMasterCockpit
                  language={language}
                  physicsConfig={physicsConfig}
                  onUpdateConfig={setPhysicsConfig}
                  keybindings={keybindings}
                  macroTimings={macroTimings}
                  onUpdateMacroTimings={setMacroTimings}
                  macroTemplates={macroTemplates}
                  activeMacroTemplateId={activeMacroTemplateId}
                  onUpdateMacroTemplates={(nextTemplates, nextActiveId) => {
                    setMacroTemplates(nextTemplates);
                    setActiveMacroTemplateId(nextActiveId);
                  }}
                  unifiedProfileArm={unifiedProfileArm}
                  onNavigateTab={handleNavigateTab}
                />
              )}

              {activeTab === 'hardware_health' && (
                <HardwareHealthDashboard
                  language={language}
                  physicsConfig={physicsConfig}
                  keybindings={keybindings}
                  onNavigateTab={handleNavigateTab}
                />
              )}

              {activeTab === 'macro_visualizer' && (
                <MacroTimingVisualizer
                  timings={macroTimings}
                  onChangeTimings={setMacroTimings}
                  physicsConfig={physicsConfig}
                  language={language}
                  onNavigateTab={handleNavigateTab}
                  onDispatchToast={(msg) => {
                    setF12Notification(msg);
                    setTimeout(() => setF12Notification(null), 3500);
                  }}
                />
              )}

              {(activeTab === 'classic_pro' ||
                activeTab === 'physics' ||
                activeTab === 'layer0' ||
                activeTab === 'unified_radar' ||
                activeTab === 'streamer_overlay' ||
                activeTab === 'mechanics' ||
                activeTab === 'macros' ||
                activeTab === 'history_audit' ||
                activeTab === 'cpp_lua_studio') && (
                <ClassicProEngine
                  config={physicsConfig}
                  onChangeConfig={setPhysicsConfig}
                  keybindings={keybindings}
                  onChangeKeybindings={setKeybindings}
                  macroTimings={macroTimings}
                  onChangeTimings={setMacroTimings}
                  profiles={synchronizedProfiles}
                  activeProfileId={activeProfileId}
                  onSelectProfile={setActiveProfileId}
                  onUpdateProfile={handleUpdateProfile}
                  onAddNewProfile={handleAddNewProfile}
                  onDeleteProfile={handleDeleteProfile}
                  onImportProfiles={handleImportProfiles}
                  macroTemplates={macroTemplates}
                  activeMacroTemplateId={activeMacroTemplateId}
                  onUpdateMacroTemplates={(nextTemplates, nextActiveId) => {
                    setMacroTemplates(nextTemplates);
                    setActiveMacroTemplateId(nextActiveId);
                  }}
                  unifiedProfileArm={unifiedProfileArm}
                  onNavigateTab={handleNavigateTab}
                  initialBranch={
                    activeTab === 'layer0' || activeTab === 'macros'
                      ? 'keyboard_macros'
                      : activeTab === 'unified_radar' ||
                        activeTab === 'streamer_overlay' ||
                        activeTab === 'mechanics'
                      ? 'radar_codex'
                      : activeTab === 'cpp_lua_studio'
                      ? 'cpp_lua_studio'
                      : activeTab === 'history_audit'
                      ? 'audit_trail'
                      : activeTab === 'classic_pro' || activeTab === 'physics'
                      ? 'physics_curve'
                      : undefined
                  }
                  language={language}
                  onDispatchToast={(msg) => {
                    setF12Notification(msg);
                    setTimeout(() => setF12Notification(null), 3500);
                  }}
                />
              )}

              {activeTab === 'unreal_symmetric' && (
                <UnrealSymmetricEngine
                  config={physicsConfig}
                  onChangeConfig={setPhysicsConfig}
                  language={language}
                  onNavigateTab={handleNavigateTab}
                  onDispatchToast={(msg) => {
                    setF12Notification(msg);
                    setTimeout(() => setF12Notification(null), 3500);
                  }}
                />
              )}

              {(activeTab === 'profiles' || activeTab === 'gaming_profiles') && (
                <TauriInputProfileManager
                  profiles={synchronizedProfiles}
                  activeProfileId={activeProfileId}
                  onSelectProfile={setActiveProfileId}
                  onUpdateProfile={handleUpdateProfile}
                  onAddNewProfile={handleAddNewProfile}
                  onDeleteProfile={handleDeleteProfile}
                  onImportProfiles={handleImportProfiles}
                  onRestorePhysicsConfig={setPhysicsConfig}
                  onRestoreKeybindings={setKeybindings}
                  physicsConfig={physicsConfig}
                  keybindings={keybindings}
                  language={language}
                  onNavigateTab={handleNavigateTab}
                />
              )}
            </div>

            {/* Slim Native Desktop Status Footer (Strict One Line) */}
            <footer
              className="pt-4 pb-2 border-t text-xs flex items-center justify-between gap-3 flex-nowrap overflow-x-auto no-scrollbar"
              style={{ borderColor: 'var(--re-border)', color: 'var(--re-text-muted)' }}
            >
              <div className="font-mono text-[11px] whitespace-nowrap shrink-0">
                {HIERARCHICAL_MASTER_ARCHITECTURE.tier0Root.windowTitle} · v
                {HIERARCHICAL_MASTER_ARCHITECTURE.tier0Root.version} (
                {HIERARCHICAL_MASTER_ARCHITECTURE.tier0Root.identifier})
              </div>
              <div className="flex items-center gap-2.5 text-[11px] font-mono flex-nowrap whitespace-nowrap shrink-0">
                <span>DirectInput 1000Hz</span>
                <span aria-hidden="true">·</span>
                <span>Logitech LGHUB</span>
                <span aria-hidden="true">·</span>
                <span>Local SQLite WAL · Zero External APIs</span>
              </div>
            </footer>
          </main>
        </div>
      </div>

      {/* Local Color & Appearance Studio Modal */}
      <LocalThemeStudio
        isOpen={showThemeStudio}
        onClose={() => setShowThemeStudio(false)}
        language={language}
        resolvedTheme={resolvedTheme}
        onChangePreferences={setThemePreferences}
      />

      {/* Local Engine Admin & Dev Suite Source Exporter & System Restore Modal */}
      <AdminExportModal
        isOpen={showDevHub}
        onClose={() => setShowDevHub(false)}
        language={language}
        initialTab={devHubInitialTab}
        profiles={synchronizedProfiles}
        physicsConfig={physicsConfig}
        keybindings={keybindings}
        activeProfileId={activeProfileId}
        unifiedProfileArm={unifiedProfileArm}
        onRestorePhysicsConfig={setPhysicsConfig}
        onRestoreKeybindings={setKeybindings}
        onRestoreMacroTimings={setMacroTimings}
        onRestoreProfiles={setGameProfiles}
        onImportProfiles={handleImportProfiles}
        onDispatchToast={(msg) => {
          setF12Notification(msg);
          setTimeout(() => setF12Notification(null), 3500);
        }}
      />

      {/* Standalone Package Download Modal */}
      {showDownloadModal && (
        <StandalonePackageDownloadModal
          isOpen={showDownloadModal}
          onClose={() => setShowDownloadModal(false)}
          physicsConfig={physicsConfig}
          keybindings={keybindings}
          timings={macroTimings}
          language={language}
        />
      )}
    </div>
  );
}
