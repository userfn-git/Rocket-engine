import React, { useState, useEffect, useMemo } from 'react';
import {
  ActiveTab,
  PhysicsConfig,
  Language,
  KeyBinding,
  MacroTimingConfig,
  GameProfile,
  MacroTemplate,
} from '../types/engine';
import {
  CLASSIC_ESPORTS_PHYSICS_CONFIG,
  INITIAL_KEYBINDINGS,
  INITIAL_MACRO_TIMINGS,
  INITIAL_GAME_PROFILES,
} from '../data/initialData';
import { recordAuditEntry } from '../utils/engineAuditLog';
import { generateCurvePoints, applyProfessionalCurve } from '../utils/mathEngine';
import {
  globalTreeSynchronizer,
  TreeEngineTelemetry,
} from '../services/treeSynchronizerEngine';
import { UnifiedMasterProfileArm } from '../services/unifiedProfileArm';
import { buildAllInLine1WithWindowsExe } from '../services/windowsExeBuilder';
import { KeybindLayerZero } from './KeybindLayerZero';
import { UnifiedRadarCodexHub } from './UnifiedRadarCodexHub';
import { LiveGameMonitor } from './LiveGameMonitor';
import { NativeCppLuaStudio } from './NativeCppLuaStudio';
import { EngineAuditHistoryPanel } from './EngineAuditHistoryPanel';
import { EngineTreeVisualizer } from './EngineTreeVisualizer';
import { MacroTimingVisualizer } from './MacroTimingVisualizer';
import { DynamicMasterCockpit } from './DynamicMasterCockpit';
import { HardwareHealthDashboard } from './HardwareHealthDashboard';
import { UnrealSymmetricEngine } from './UnrealSymmetricEngine';
import { TauriInputProfileManager } from './TauriInputProfileManager';
import { PhysicsBenchmark } from './PhysicsBenchmark';
import { AutonomousDualPipelinePanel } from './AutonomousDualPipelinePanel';
import {
  Rocket,
  RotateCcw,
  CheckCircle2,
  Zap,
  Lock,
  Unlock,
  TrendingUp,
  Keyboard,
  Crosshair,
  Tv,
  Code2,
  History,
  GitBranch,
  BarChart3,
  Flame,
  Gauge,
  Compass,
  Gamepad2,
  Radio,
  Radar,
  Sliders,
  Download,
  Layers,
  RefreshCw,
} from 'lucide-react';

interface ClassicProEngineProps {
  config?: PhysicsConfig;
  onChangeConfig?: (newConfig: PhysicsConfig) => void;
  keybindings?: KeyBinding[];
  onChangeKeybindings?: (bindings: KeyBinding[]) => void;
  macroTimings?: MacroTimingConfig;
  onChangeTimings?: (newTimings: MacroTimingConfig) => void;
  profiles?: GameProfile[];
  activeProfileId?: string;
  onSelectProfile?: (id: string) => void;
  onUpdateProfile?: (profile: GameProfile) => void;
  onAddNewProfile?: (profile: GameProfile) => void;
  onDeleteProfile?: (id: string) => void;
  onImportProfiles?: (profiles: GameProfile[]) => void;
  macroTemplates?: MacroTemplate[];
  activeMacroTemplateId?: string | null;
  onUpdateMacroTemplates?: (templates: MacroTemplate[], activeTemplateId: string | null) => void;
  unifiedProfileArm?: UnifiedMasterProfileArm;
  onNavigateTab?: (tab: ActiveTab) => void;
  initialBranch?: string;
  language: Language;
  onDispatchToast?: (msg: string) => void;
}

const STORAGE_KEY_CLASSIC = 'fnpro_classic_pro_config_v2';
const STORAGE_BRANCH_KEY = 'fnpro_classic_active_branch_v2';

// LOCKED FACTORY ESPORTS REFERENCE CONSTANTS (Aligned 1:1 with CLASSIC_ESPORTS_PHYSICS_CONFIG)
const LOCKED_MASTER_REFERENCE: PhysicsConfig = {
  ...CLASSIC_ESPORTS_PHYSICS_CONFIG,
};

export const ClassicProEngine: React.FC<ClassicProEngineProps> = ({
  config: propConfig,
  onChangeConfig: propOnChangeConfig,
  keybindings = INITIAL_KEYBINDINGS,
  onChangeKeybindings,
  macroTimings = INITIAL_MACRO_TIMINGS,
  onChangeTimings,
  profiles = INITIAL_GAME_PROFILES,
  activeProfileId = INITIAL_GAME_PROFILES[0]?.id || 'my_unified_profile',
  onSelectProfile,
  onUpdateProfile,
  onAddNewProfile,
  onDeleteProfile,
  onImportProfiles,
  macroTemplates,
  activeMacroTemplateId,
  onUpdateMacroTemplates,
  unifiedProfileArm,
  onNavigateTab,
  initialBranch,
  language,
  onDispatchToast,
}) => {
  const isAr = language === 'ar';

  const [activeBranch, setActiveBranch] = useState<string>(() => {
    if (initialBranch) return initialBranch;
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_BRANCH_KEY);
      if (saved) return saved;
    }
    return 'physics_curve';
  });

  // Sync activeBranch whenever initialBranch prop changes from parent navigation
  useEffect(() => {
    if (initialBranch) {
      setActiveBranch(initialBranch);
      try {
        localStorage.setItem(STORAGE_BRANCH_KEY, initialBranch);
      } catch {}
    }
  }, [initialBranch]);

  // Switch active branch and persist
  const handleSelectBranch = (branchId: string) => {
    setActiveBranch(branchId);
    try {
      localStorage.setItem(STORAGE_BRANCH_KEY, branchId);
    } catch {}
  };

  const [internalConfig, setInternalConfig] = useState<PhysicsConfig>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_CLASSIC);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed.curveExponent === 'number') {
            return parsed;
          }
        }
      } catch (e) {
        console.error('Failed to load classic pro config:', e);
      }
    }
    return propConfig || CLASSIC_ESPORTS_PHYSICS_CONFIG;
  });

  const config = propConfig || internalConfig;

  useEffect(() => {
    if (propConfig) {
      setInternalConfig(propConfig);
    }
  }, [propConfig]);

  const [telemetry, setTelemetry] = useState<TreeEngineTelemetry>(() =>
    globalTreeSynchronizer.getSnapshot()
  );

  useEffect(() => {
    const unsub = globalTreeSynchronizer.subscribe(setTelemetry);
    return unsub;
  }, []);

  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [isCurveLocked, setIsCurveLocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('fnpro_classic_curve_locked') === 'true';
  });

  // Deterministic manual deflection probe (0–100%) used when live hardware input is idle or frozen
  const [manualProbeInput, setManualProbeInput] = useState<number>(65);

  const hasLiveHardwareInput =
    telemetry.controller.inputSource !== 'idle' &&
    (telemetry.controller.leftStick.magnitude > 0.01 || telemetry.activeKeysCount > 0);

  const liveProbeInput = isCurveLocked
    ? manualProbeInput
    : hasLiveHardwareInput
    ? Math.max(0, Math.min(100, Math.round(telemetry.controller.leftStick.magnitude * 100)))
    : manualProbeInput;

  const handleUpdateConfigDirect = (updated: PhysicsConfig) => {
    if (propOnChangeConfig) {
      propOnChangeConfig(updated);
    }
    setInternalConfig(updated);
    try {
      localStorage.setItem(STORAGE_KEY_CLASSIC, JSON.stringify(updated));
    } catch (err) {
      console.error('Storage error:', err);
    }
  };

  const handleUpdateParam = (key: keyof PhysicsConfig, value: number, labelAr: string, labelEn: string) => {
    if (isCurveLocked) {
      const lockMsg = isAr
        ? 'لا يمكن التعديل: المنحنى والمحرك مقفل حالياً لمنع العبث العرضي'
        : 'Modification blocked: Live curve is currently locked.';
      setSaveToast(lockMsg);
      onDispatchToast?.(lockMsg);
      setTimeout(() => setSaveToast(null), 2500);
      return;
    }
    const oldVal = config[key];
    const updated = {
      ...config,
      [key]: value,
    };
    handleUpdateConfigDirect(updated);

    recordAuditEntry({
      section: 'classic_pro',
      sectionNameAr: 'المحرك الكلاسيكي المعتمد (الرئيسي)',
      sectionNameEn: 'Classic Pro Standard Engine',
      paramKey: String(key),
      paramLabelAr: labelAr,
      paramLabelEn: labelEn,
      oldValue: oldVal,
      newValue: value,
      changeType: 'param_tune',
    });

    const toast = isAr
      ? `تم حفظ ${labelAr}: ${value} ومزامنة كافة المسارات تلقائياً`
      : `Saved ${labelEn}: ${value} & synchronized all 6 lines`;
    setSaveToast(toast);
    onDispatchToast?.(toast);
    setTimeout(() => setSaveToast(null), 2500);
  };

  const handleResetToLockedMaster = () => {
    handleUpdateConfigDirect(LOCKED_MASTER_REFERENCE);
    recordAuditEntry({
      section: 'classic_pro',
      sectionNameAr: 'المحرك الكلاسيكي المعتمد (الرئيسي)',
      sectionNameEn: 'Classic Pro Standard Engine',
      paramKey: 'ALL_PARAMETERS',
      paramLabelAr: 'إعادة ضبط المحرك لمعايير المصنع المقفلة',
      paramLabelEn: 'Reset Engine to Locked Master Reference',
      oldValue: 'Custom',
      newValue: 'Locked Esports Baseline',
      changeType: 'engine_switch',
    });
    const toast = isAr
      ? 'تم استعادة معايير المصنع المرجعية المقفلة ومزامنة كافة المسارات'
      : 'Restored locked master reference baseline across all 6 lines';
    setSaveToast(toast);
    onDispatchToast?.(toast);
    setTimeout(() => setSaveToast(null), 3000);
  };

  const handleForceTier0RootSync = () => {
    globalTreeSynchronizer.updateConfig(config, macroTimings, keybindings);
    const freshSnapshot = globalTreeSynchronizer.getSnapshot();
    setTelemetry(freshSnapshot);
    recordAuditEntry({
      section: 'classic_pro',
      sectionNameAr: 'المحرك الكلاسيكي (المركز الموحد · Tier 0 Root Core)',
      sectionNameEn: 'Classic Pro Engine (Tier 0 · Root Core)',
      paramKey: 'TIER_0_ROOT_SYNC',
      paramLabelAr: 'مزامنة جذرية قسرية من المستوى 0 (Root Core) إلى كافة المسارات',
      paramLabelEn: 'Tier 0 Root Core Forced Propagation Across All 6 Lines',
      oldValue: `Rev #${Math.max(1, freshSnapshot.hierarchy.syncRevision - 1)}`,
      newValue: `Rev #${freshSnapshot.hierarchy.syncRevision}`,
      changeType: 'engine_switch',
    });
    const toast = isAr
      ? `تمت المزامنة من Tier 0 · Root Core إلى كافة المسارات الستة (Rev #${freshSnapshot.hierarchy.syncRevision} · ${freshSnapshot.measuredComputeUs.toFixed(0)}µs)`
      : `Tier 0 · Root Core synchronized all 6 lines (Rev #${freshSnapshot.hierarchy.syncRevision} · ${freshSnapshot.measuredComputeUs.toFixed(0)}µs)`;
    setSaveToast(toast);
    onDispatchToast?.(toast);
    setTimeout(() => setSaveToast(null), 3000);
  };

  const handleToggleTier0Lock = () => {
    const nextVal = !isCurveLocked;
    setIsCurveLocked(nextVal);
    try {
      localStorage.setItem('fnpro_classic_curve_locked', String(nextVal));
    } catch {}
    const toast = nextVal
      ? isAr
        ? 'تم قفل نواة Tier 0 · Root Core والمعايير لحمايتها من أي تعديل عرضي'
        : 'Tier 0 · Root Core & calibration locked against accidental edits'
      : isAr
      ? 'تم إلغاء قفل نواة Tier 0 · Root Core — المعايرة جاهزة للتعديل'
      : 'Tier 0 · Root Core unlocked for live calibration';
    setSaveToast(toast);
    onDispatchToast?.(toast);
    setTimeout(() => setSaveToast(null), 3000);
  };

  // Generate SVG curve points for Live Tuned Config
  const tunedCurvePoints = useMemo(() => {
    return generateCurvePoints(config, 60);
  }, [config]);

  // Generate SVG curve points for Locked Master Reference
  const masterCurvePoints = useMemo(() => {
    return generateCurvePoints(LOCKED_MASTER_REFERENCE, 60);
  }, []);

  const tunedSvgPath = useMemo(() => {
    if (tunedCurvePoints.length === 0) return '';
    return tunedCurvePoints.reduce((acc, pt, idx) => {
      const x = 180 + (pt.rawInput / 127) * 160;
      const y = 90 - (pt.groundOutput / 195) * 80;
      return idx === 0 ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
    }, '');
  }, [tunedCurvePoints]);

  const masterSvgPath = useMemo(() => {
    if (masterCurvePoints.length === 0) return '';
    return masterCurvePoints.reduce((acc, pt, idx) => {
      const x = 180 + (pt.rawInput / 127) * 160;
      const y = 90 - (pt.groundOutput / 195) * 80;
      return idx === 0 ? `M ${x} ${y}` : `${acc} L ${x} ${y}`;
    }, '');
  }, [masterCurvePoints]);

  const liveProbeCurved = useMemo(() => {
    const rawVal = (liveProbeInput / 100) * 127;
    const curved = applyProfessionalCurve(rawVal, config.groundSense, config);
    return Math.round((curved / 127) * 100);
  }, [liveProbeInput, config]);

  const masterProbeCurved = useMemo(() => {
    const rawVal = (liveProbeInput / 100) * 127;
    const curved = applyProfessionalCurve(rawVal, LOCKED_MASTER_REFERENCE.groundSense, LOCKED_MASTER_REFERENCE);
    return Math.round((curved / 127) * 100);
  }, [liveProbeInput]);

  const getDeltaBadge = (currentVal: number, masterVal: number, unit = '') => {
    const diff = +(currentVal - masterVal).toFixed(2);
    if (diff === 0) {
      return (
        <span className="text-[10px] font-mono text-slate-500 bg-slate-900 px-2 py-0.5 rounded border border-slate-800 tabular-nums">
          = {isAr ? 'مطابق للمرجع' : 'Exact Match'}
        </span>
      );
    }
    const isPositive = diff > 0;
    return (
      <span
        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border tabular-nums ${
          isPositive
            ? 'text-cyan-400 bg-cyan-950/60 border-cyan-500/30'
            : 'text-amber-400 bg-amber-950/60 border-amber-500/30'
        }`}
      >
        {isPositive ? `+${diff}` : diff}
        {unit} {isAr ? 'عن المرجع' : 'vs Master'}
      </span>
    );
  };

  // All 6 Core Pipeline Lines converged directly into Classic Pro Engine
  const primaryConnectedLines = [
    {
      id: 'physics_curve',
      lineNum: 4,
      label: isAr ? 'الفيزياء والمنحنى الحي (الأساس)' : 'Classic Pro Core Physics',
      icon: Rocket,
      metric: `Exp ${config.curveExponent.toFixed(2)} · DZ ${config.internalDeadzone.toFixed(2)}`,
    },
    {
      id: 'dynamic_cockpit',
      lineNum: 1,
      label: isAr ? 'غرفة القيادة الديناميكية' : 'Dynamic Cockpit',
      icon: Flame,
      metric: `${telemetry.activeKeysCount} keys · ${Math.round(telemetry.currentVelocityUu)} uu/s`,
    },
    {
      id: 'hardware_health',
      lineNum: 2,
      label: isAr ? 'صحة الهاردوير و Logitech' : 'Hardware Health & Logitech',
      icon: Gauge,
      metric: `${telemetry.logitechSync.pollingRateHz}Hz · ${telemetry.measuredComputeUs.toFixed(0)}µs`,
    },
    {
      id: 'macro_visualizer',
      lineNum: 3,
      label: isAr ? 'مخطط توقيتات الماكرو' : 'Macro Timing Visualizer',
      icon: BarChart3,
      metric: `${macroTimings.fastAerial.firstJumpSleep}ms / ${macroTimings.forwardSpeedflip.cancelHold}ms`,
    },
    {
      id: 'unreal_symmetric',
      lineNum: 5,
      label: isAr ? 'إنريل المتناظر 1:-1' : 'Unreal Symmetric 1:-1',
      icon: Compass,
      metric: `[-1.0 ↔ +1.0] · G ${config.groundSense.toFixed(2)}x`,
    },
    {
      id: 'profiles_tainput',
      lineNum: 6,
      label: isAr ? 'البروفايلات و TAInput.ini' : 'Profiles & TAInput.ini',
      icon: Gamepad2,
      metric: `${profiles.length} profiles · ${keybindings.length} binds`,
    },
  ];

  // Deep Classic Pro Engine Subsystems
  const deepSubsystems = [
    {
      id: 'pro_zone_lut',
      label: isAr ? 'مترجم منحنيات Pro Zone 256-LUT' : 'Pro Zone 256-LUT Compiler',
      icon: Sliders,
      desc: isAr ? 'تجميع C++/Lua/Rust/JSON لجميع البناءات' : 'C++/Lua/Rust/JSON 256-LUT across all builds',
    },
    {
      id: 'physics_benchmark',
      label: isAr ? 'اختبار الأداء الفيزيائي (رادار D3)' : 'Physics Benchmark (D3 Radar)',
      icon: Radar,
      desc: isAr ? 'التسارع، نصف قطر الدوران وكفاءة اللف الهوائي' : 'Accel time, turn radius & air roll',
    },
    {
      id: 'keyboard_macros',
      label: isAr ? 'كيبورد زيرو والماكرو' : 'Keyboard Zero & Macros',
      icon: Keyboard,
      desc: isAr ? 'مصفوفة 1000Hz وسكريبتات Logitech (LGHUB)' : '1000Hz matrix & Logitech (LGHUB)',
    },
    {
      id: 'radar_codex',
      label: isAr ? 'رادار المتجهات وكوديكس' : 'Radar & Codex Hub',
      icon: Crosshair,
      desc: isAr ? 'فضاء القوة والحركات العشر' : 'Polar scope & fleet',
    },
    {
      id: 'directx_monitor',
      label: isAr ? 'مراقب DirectX والتليمينتري' : 'DirectX Live Monitor',
      icon: Tv,
      desc: isAr ? '2300 uu/s وحزم الإشارات الحية' : 'DirectX 11/12 & hardware feed',
    },
    {
      id: 'cpp_lua_studio',
      label: isAr ? 'استوديو C++ و Lua 5.4' : '5 C++ & Lua 5.4 Studio',
      icon: Code2,
      desc: isAr ? 'محركات الذاكرة المنخفضة DLL' : 'Native C++ engines & Lua',
    },
    {
      id: 'audit_trail',
      label: isAr ? 'سجل العمليات والتدقيق' : 'Audit Trail & History',
      icon: History,
      desc: isAr ? 'سجل SQLite والتاريخ الكامل' : 'SQLite WAL change history',
    },
  ];

  const handleEmbeddedNavigate = (tab: ActiveTab) => {
    if (tab === 'dynamic_cockpit') handleSelectBranch('dynamic_cockpit');
    else if (tab === 'hardware_health') handleSelectBranch('hardware_health');
    else if (tab === 'macro_visualizer') handleSelectBranch('macro_visualizer');
    else if (tab === 'unreal_symmetric') handleSelectBranch('unreal_symmetric');
    else if (tab === 'profiles' || tab === 'gaming_profiles') handleSelectBranch('profiles_tainput');
    else if (tab === 'classic_pro' || tab === 'physics') handleSelectBranch('physics_curve');
    else if (tab === 'layer0' || tab === 'macros') handleSelectBranch('keyboard_macros');
    else if (tab === 'unified_radar' || tab === 'mechanics') handleSelectBranch('radar_codex');
    else if (tab === 'cpp_lua_studio') handleSelectBranch('cpp_lua_studio');
    else if (tab === 'history_audit') handleSelectBranch('audit_trail');
    else onNavigateTab?.(tab);
  };

  return (
    <div className="space-y-6" data-testid="classic-pro-master-hub">
      {/* Save Notification Toast */}
      {saveToast && (
        <div className="bg-emerald-950/90 border border-emerald-500/60 rounded-xl p-3 text-center text-xs font-bold text-emerald-300 flex items-center justify-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{saveToast}</span>
        </div>
      )}

      {/* Main Engine Hub Banner */}
      <div className="bg-slate-900 border border-cyan-500/40 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-cyan-500/15 text-cyan-400 border border-cyan-500/40 rounded-xl shrink-0">
            <Rocket className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-bold text-white tracking-wide">
                {isAr
                  ? 'المحرك الكلاسيكي (المركز الموحد)'
                  : 'Classic Pro Standard Engine (Unified Hub)'}
              </h1>
              <span className="text-xs font-mono font-bold text-cyan-300 tabular-nums">
                TIER 0 · ROOT CORE
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-xs font-mono text-emerald-400 tabular-nums">
                {telemetry.logitechSync.pollingRateHz}Hz · Rev #{telemetry.hierarchy.syncRevision}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
              {isAr
                ? 'نواة المستوى 0 (Tier 0 · Root Core) التي تقود كافة المسارات الستة (غرفة القيادة، صحة الهاردوير و Logitech، مخطط توقيتات الماكرو، إنريل المتناظر 1:-1، والبروفايلات و TAInput.ini) بمزامنة لحظية موحدة.'
                : 'Tier 0 · Root Core master hub uniting all 6 core lines (Dynamic Cockpit, Hardware Health & Logitech, Macro Timing Visualizer, Classic Pro Core, Unreal Symmetric 1:-1, and Profiles & TAInput.ini) on one synchronized state.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-nowrap overflow-x-auto no-scrollbar shrink-0">
          <button
            type="button"
            data-testid="classic-pro-build-exe-btn"
            onClick={async () => {
              const res = await buildAllInLine1WithWindowsExe({
                physicsConfig: config,
                keybindings,
                macroTimings,
                unifiedProfileArm,
                sourceLine: 'classic_pro',
                launchAfterBuild: true,
              });
              const msg = isAr ? res.messageAr : res.messageEn;
              setSaveToast(msg);
              onDispatchToast?.(msg);
              setTimeout(() => setSaveToast(null), 4500);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-mono font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? 'بناء EXE (Classic Pro)' : 'Build EXE (Classic Pro)'}</span>
          </button>

          <button
            type="button"
            onClick={handleResetToLockedMaster}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30 rounded-xl text-xs font-mono font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>{isAr ? 'استعادة معايير المصنع' : 'Reset to Esports Baseline'}</span>
          </button>
        </div>
      </div>

      {/* TIER 0 · ROOT CORE COMMAND PANEL */}
      <section
        data-testid="classic-pro-tier0-root-core"
        aria-label={isAr ? 'نواة المستوى 0 — Root Core' : 'Tier 0 Root Core'}
        className="bg-[#050a16] border border-cyan-500/45 rounded-2xl p-5 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
          <div className="flex items-start gap-3 min-w-0">
            <div className="p-2.5 bg-cyan-950/70 border border-cyan-400/45 rounded-xl text-cyan-300 shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-cyan-400 font-bold">
                <span>TIER 0 · ROOT CORE</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-400">{telemetry.hierarchy.root.id}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    telemetry.hierarchy.root.status === 'ACTIVE'
                      ? 'text-emerald-400'
                      : 'text-cyan-300'
                  }
                >
                  {telemetry.hierarchy.root.status}
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-bold text-white mt-0.5">
                {isAr
                  ? telemetry.hierarchy.root.labelAr
                  : telemetry.hierarchy.root.labelEn}
              </h2>
              <p className="text-xs font-mono text-slate-400 tabular-nums mt-0.5">
                {isAr
                  ? `الهرمية: 1 نواة جذرية (Tier 0) → 2 جذع → 4 فروع → 8 أوراق · آخر مصدر مزامنة: ${telemetry.hierarchy.lastSyncSource}`
                  : `Topology: 1 Root Core (Tier 0) → 2 Trunks → 4 Branches → 8 Leaves · Last Sync Source: ${telemetry.hierarchy.lastSyncSource}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-nowrap overflow-x-auto no-scrollbar shrink-0">
            <button
              type="button"
              data-testid="tier0-force-sync-btn"
              onClick={handleForceTier0RootSync}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-mono font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'مزامنة Tier 0 Root الآن' : 'Sync Tier 0 Root'}</span>
            </button>

            <button
              type="button"
              data-testid="tier0-lock-core-btn"
              onClick={handleToggleTier0Lock}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isCurveLocked
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 hover:bg-amber-500/30'
                  : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
              }`}
            >
              {isCurveLocked ? <Lock className="w-3.5 h-3.5 shrink-0" /> : <Unlock className="w-3.5 h-3.5 shrink-0" />}
              <span>
                {isCurveLocked
                  ? isAr
                    ? 'النواة مقفلة'
                    : 'Core Locked'
                  : isAr
                  ? 'قفل النواة'
                  : 'Lock Core'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectBranch('physics_curve')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono font-semibold text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Rocket className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'معايرة النواة' : 'Core Calibration'}</span>
            </button>
          </div>
        </div>

        {/* Tier 0 Root Core Real-Time Telemetry Strip (Strict One Line) */}
        <div className="flex items-center justify-between gap-4 flex-nowrap overflow-x-auto no-scrollbar font-mono tabular-nums">
          <div className="space-y-0.5 whitespace-nowrap shrink-0">
            <div className="text-[11px] text-slate-400">
              {isAr ? 'مراجعة النواة / الانتشار' : 'Root Rev / Propagation'}
            </div>
            <div className="text-sm font-bold text-cyan-300">
              Rev #{telemetry.hierarchy.syncRevision} · {telemetry.hierarchy.lastPropagationUs.toFixed(0)}µs
            </div>
          </div>

          <div className="space-y-0.5 whitespace-nowrap shrink-0">
            <div className="text-[11px] text-slate-400">
              {isAr ? 'عتاد Logitech والتردد' : 'Logitech Bus & Polling'}
            </div>
            <div className="text-sm font-bold text-emerald-400">
              {telemetry.logitechSync.pollingRateHz}Hz · {config.pollingRateAdj}ms
            </div>
          </div>

          <div className="space-y-0.5 whitespace-nowrap shrink-0">
            <div className="text-[11px] text-slate-400">
              {isAr ? 'البروفايل المرتبط بالنواة' : 'Bound Profile Arm'}
            </div>
            <div className="text-sm font-bold text-white max-w-[200px] truncate">
              {unifiedProfileArm?.activeProfile.name || profiles.find((p) => p.id === activeProfileId)?.name || 'Classic Pro'}
            </div>
          </div>

          <div className="space-y-0.5 whitespace-nowrap shrink-0">
            <div className="text-[11px] text-slate-400">
              {isAr ? 'الإدخال والسرعة الحية' : 'Live Input / Velocity'}
            </div>
            <div className="text-sm font-bold text-amber-300">
              {telemetry.activeKeysCount} keys · {Math.round(telemetry.currentVelocityUu)} uu/s
            </div>
          </div>

          <div className="space-y-0.5 whitespace-nowrap shrink-0">
            <div className="text-[11px] text-slate-400">
              {isAr ? 'حالة الفيزياء الجذرية' : 'Root Physics Spec'}
            </div>
            <div className="text-sm font-bold text-slate-200">
              DZ {config.internalDeadzone.toFixed(2)} · Exp {config.curveExponent.toFixed(2)}
            </div>
          </div>
        </div>

        {/* TIER 0 · LINE 2: ALL 6 CORE MODULES IN ONE LINE */}
        <div
          data-testid="tier0-line2-modules"
          className="pt-3.5 border-t border-slate-800/80 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 flex-nowrap text-[11px] font-mono">
            <span className="text-cyan-400 font-bold truncate">
              {isAr
                ? 'TIER 0 · LINE 2 — الوحدات الست الأساسية المتصلة بالنواة الجذرية (في خط واحد)'
                : 'TIER 0 · LINE 2 — 6 Core Modules Bound to Root Core (One Line)'}
            </span>
            <span className="text-slate-400 tabular-nums whitespace-nowrap shrink-0">6/6 · Rev #{telemetry.hierarchy.syncRevision}</span>
          </div>

          <div className="flex items-center gap-2 flex-nowrap overflow-x-auto no-scrollbar pb-0.5">
            {[
              {
                id: 'dynamic_cockpit',
                labelEn: 'Dynamic Cockpit',
                labelAr: 'غرفة القيادة الديناميكية',
                icon: Flame,
                metric: `${telemetry.activeKeysCount} keys`,
              },
              {
                id: 'hardware_health',
                labelEn: 'Hardware Health & Logitech',
                labelAr: 'صحة الهاردوير و Logitech',
                icon: Gauge,
                metric: `${telemetry.logitechSync.pollingRateHz}Hz`,
              },
              {
                id: 'macro_visualizer',
                labelEn: 'Macro Timing Visualizer',
                labelAr: 'مخطط توقيتات الماكرو',
                icon: BarChart3,
                metric: `${macroTimings.fastAerial.firstJumpSleep}ms`,
              },
              {
                id: 'physics_curve',
                labelEn: 'Classic Pro Engine',
                labelAr: 'المحرك الكلاسيكي',
                icon: Rocket,
                metric: `Exp ${config.curveExponent.toFixed(2)}`,
              },
              {
                id: 'unreal_symmetric',
                labelEn: 'Unreal Symmetric 1:-1',
                labelAr: 'إنريل المتناظر 1:-1',
                icon: Compass,
                metric: `[-1:+1]`,
              },
              {
                id: 'profiles_tainput',
                labelEn: 'Profiles & TAInput.ini',
                labelAr: 'البروفايلات و TAInput.ini',
                icon: Gamepad2,
                metric: `${profiles.length} prof`,
              },
            ].map((mod) => {
              const ModIcon = mod.icon;
              const isSelected = activeBranch === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  data-testid={`tier0-line2-btn-${mod.id}`}
                  onClick={() => handleSelectBranch(mod.id)}
                  className={`flex-1 min-w-max px-3 py-2 rounded-xl border text-start transition-colors cursor-pointer flex items-center justify-between gap-2 whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-cyan-500/20 border-cyan-400 text-white'
                      : 'bg-slate-950/80 border-slate-800 hover:border-cyan-500/50 text-slate-300 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ModIcon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-cyan-300' : 'text-cyan-400/80'}`} />
                    <span className="text-xs font-semibold whitespace-nowrap">
                      {isAr ? mod.labelAr : mod.labelEn}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                    {mod.metric}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ALL 6 CONNECTED LINES CONVERGENCE STRIP (ALL LINES IN ONE LINE -> CLASSIC PRO ENGINE) */}
      <div
        data-testid="classic-pro-all-lines-strip"
        className="bg-[#070d1b] border border-slate-800 rounded-2xl p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2 flex-nowrap overflow-x-auto no-scrollbar border-b border-slate-800/80 pb-2.5">
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-cyan-400 whitespace-nowrap shrink-0">
            <GitBranch className="w-4 h-4 shrink-0" />
            <span>
              {isAr
                ? 'المسارات الستة المتصلة في خط واحد بالمحرك الكلاسيكي (All Lines → Classic Pro Engine)'
                : 'All 6 Core Lines Connected in One Line to Classic Pro Engine'}
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-400 tabular-nums whitespace-nowrap shrink-0">
            {telemetry.logitechSync.deviceName} · {telemetry.logitechSync.pollingRateHz}Hz · Sync Rev #
            {telemetry.hierarchy.syncRevision}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-nowrap overflow-x-auto no-scrollbar pb-0.5">
          {primaryConnectedLines.map((line) => {
            const Icon = line.icon;
            const isActive = activeBranch === line.id;
            return (
              <button
                key={line.id}
                type="button"
                data-testid={`classic-pro-line-btn-${line.id}`}
                onClick={() => handleSelectBranch(line.id)}
                className={`flex-1 min-w-[185px] px-3 py-2.5 rounded-xl border text-start transition-colors cursor-pointer flex items-center justify-between gap-2 whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-cyan-950/50 border-cyan-400/70 text-white'
                    : 'bg-slate-900/70 border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`p-1.5 rounded-lg border shrink-0 ${
                      isActive
                        ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{line.label}</div>
                    <div className="text-[10px] font-mono text-slate-400 truncate tabular-nums">
                      {line.metric}
                    </div>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border shrink-0 tabular-nums ${
                    isActive
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                      : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  L{line.lineNum}/6
                </span>
              </button>
            );
          })}
        </div>

        {/* Secondary Classic Pro Deep Subsystems Bar */}
        <div className="pt-2 border-t border-slate-800/70 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="text-[10px] font-mono text-slate-500 uppercase shrink-0">
            {isAr ? 'أغصان داخلية:' : 'Subsystems:'}
          </span>
          {deepSubsystems.map((b) => {
            const Icon = b.icon;
            const isActive = activeBranch === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => handleSelectBranch(b.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-slate-950' : 'text-cyan-400'}`} />
                <span>{b.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* DYNAMIC HIERARCHY TREE VISUALIZER (1 -> 2 -> 4 -> 8) */}
      <EngineTreeVisualizer
        language={language}
        config={config}
        activeBranch={activeBranch}
        onSelectBranch={handleSelectBranch}
      />

      {/* ========================================================================= */}
      {/* LINE 4 (CORE): CORE PHYSICS CALIBRATION & REAL-TIME LIVE TELEMETRY CURVE  */}
      {/* ========================================================================= */}
      {activeBranch === 'physics_curve' && (
        <div className="space-y-6">
          {/* PART 1: LOCKED MASTER REFERENCE BASELINE */}
          <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-amber-500/20 text-amber-400 rounded-lg border border-amber-500/40">
                  <Lock className="w-4 h-4 text-amber-400" />
                </div>
                <div>
                  <h2 className="text-sm font-bold font-mono text-white uppercase tracking-wider flex items-center gap-2 flex-wrap">
                    <span>
                      {isAr
                        ? 'الجزء 1: المعايير المرجعية المقفلة للمحرك (Locked Master Reference)'
                        : 'Part 1: Locked Master Reference (Esports Standard)'}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-950/80 text-amber-300 border border-amber-500/30">
                      {isAr ? 'مرجع ثابت' : 'LOCKED SPEC'}
                    </span>
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {isAr
                      ? 'هذه القيم القياسية لمصنع البطولة مطابقة تماماً لإعدادات CLASSIC_ESPORTS_PHYSICS_CONFIG وتُستخدم كمعيار مرجعي لقياس التعديلات.'
                      : 'Factory esports reference aligned 1:1 with CLASSIC_ESPORTS_PHYSICS_CONFIG as an unalterable benchmark.'}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-mono text-slate-400 bg-slate-950 px-2.5 py-1 rounded border border-slate-800">
                RLCS Esports Factory Spec
              </span>
            </div>

            {/* Read-Only Reference Cards Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1">
                <span className="text-[10px] font-mono text-slate-500 uppercase block">
                  {isAr ? 'الديد زون المرجعي' : 'Ref Deadzone'}
                </span>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-mono font-bold text-amber-300 tabular-nums">
                    {LOCKED_MASTER_REFERENCE.internalDeadzone.toFixed(2)}
                  </span>
                  <Lock className="w-3.5 h-3.5 text-slate-600" />
                </div>
                <span className="text-[9px] font-mono text-slate-500">Fixed 0.05 True</span>
              </div>

              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1">
                <span className="text-[10px] font-mono text-slate-500 uppercase block">
                  {isAr ? 'دودج ديد زون المرجعي' : 'Ref Dodge Deadzone'}
                </span>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-mono font-bold text-amber-300 tabular-nums">
                    {LOCKED_MASTER_REFERENCE.dodgeDeadzone.toFixed(2)}
                  </span>
                  <Lock className="w-3.5 h-3.5 text-slate-600" />
                </div>
                <span className="text-[9px] font-mono text-slate-500">Fixed 0.05 Flip</span>
              </div>

              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1">
                <span className="text-[10px] font-mono text-slate-500 uppercase block">
                  {isAr ? 'الحساسية الأرضية' : 'Ref Ground Sens'}
                </span>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-mono font-bold text-amber-300 tabular-nums">
                    {LOCKED_MASTER_REFERENCE.groundSense.toFixed(2)}x
                  </span>
                  <Lock className="w-3.5 h-3.5 text-slate-600" />
                </div>
                <span className="text-[9px] font-mono text-slate-500">Fixed 1.50 Ground</span>
              </div>

              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1">
                <span className="text-[10px] font-mono text-slate-500 uppercase block">
                  {isAr ? 'الحساسية الجوية' : 'Ref Aerial Sens'}
                </span>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-mono font-bold text-amber-300 tabular-nums">
                    {LOCKED_MASTER_REFERENCE.aerialSense.toFixed(2)}x
                  </span>
                  <Lock className="w-3.5 h-3.5 text-slate-600" />
                </div>
                <span className="text-[9px] font-mono text-slate-500">Fixed 1.30 Aerial</span>
              </div>
            </div>
          </div>

          {/* PART 2: DYNAMIC CALIBRATION & LIVE TUNING LAYER */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Sliders Panel (8 Cols) */}
            <div className="lg:col-span-8 bg-slate-900 border border-cyan-500/40 rounded-2xl p-5 space-y-5">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div
                    className={`p-1.5 rounded-lg border ${
                      isCurveLocked
                        ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                        : 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30'
                    }`}
                  >
                    {isCurveLocked ? (
                      <Lock className="w-4 h-4 text-amber-400" />
                    ) : (
                      <Unlock className="w-4 h-4 text-cyan-400" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold font-mono text-white uppercase tracking-wider flex items-center gap-2">
                      <span>
                        {isAr
                          ? 'الجزء 2: طبقة المعايرة والتعديل الديناميكي الحي'
                          : 'Part 2: Dynamic Calibration & Tuning Layer'}
                      </span>
                      {isCurveLocked && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-950/80 text-amber-300 border border-amber-500/30">
                          LOCKED
                        </span>
                      )}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {isAr
                        ? 'كل تعديل ينعكس لحظياً على كافة المسارات الستة ورادار المتجهات وملف TAInput.ini.'
                        : 'Every parameter edit propagates immediately across all 6 lines, Polar Radar, and TAInput.ini.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextVal = !isCurveLocked;
                      setIsCurveLocked(nextVal);
                      try {
                        localStorage.setItem('fnpro_classic_curve_locked', String(nextVal));
                      } catch {}
                      const toast = nextVal
                        ? isAr
                          ? 'تم قفل المنحنى والمعايير لحمايتها من أي تعديل عرضي'
                          : 'Live Curve & Calibration locked against accidental edits'
                        : isAr
                        ? 'تم إلغاء قفل المنحنى - المعايرة جاهزة للتعديل'
                        : 'Live Curve unlocked for calibration';
                      setSaveToast(toast);
                      onDispatchToast?.(toast);
                      setTimeout(() => setSaveToast(null), 3000);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                      isCurveLocked
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50 hover:bg-amber-500/30'
                        : 'bg-slate-800 text-slate-300 hover:text-white border border-slate-700'
                    }`}
                  >
                    {isCurveLocked ? (
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5 text-cyan-400" />
                    )}
                    <span>
                      {isCurveLocked
                        ? isAr
                          ? 'قفل المنحنى نشط'
                          : 'Curve Locked'
                        : isAr
                        ? 'قفل المنحنى المباشر'
                        : 'Lock Live Curve'}
                    </span>
                  </button>

                  <span className="text-[11px] font-mono text-emerald-400 font-bold bg-emerald-950/80 px-2 py-1 rounded border border-emerald-500/30 hidden sm:inline-block">
                    6-LINE SYNC
                  </span>
                </div>
              </div>

              {/* Protective Lock Banner */}
              {isCurveLocked && (
                <div className="p-3 bg-amber-950/40 border border-amber-500/40 rounded-xl flex items-center gap-2.5 text-xs text-amber-300 font-mono">
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    {isAr
                      ? 'تم قفل المنحنى والمعايير لحمايتها من التعديل العرضي أثناء المباريات. انقر على إلغاء القفل للتعديل.'
                      : 'Live Curve is locked to prevent accidental tampering during matches. Click Unlock to adjust parameters.'}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Slider 1: Internal Deadzone */}
                <div
                  className={`p-3.5 bg-slate-950 border rounded-xl space-y-2 transition-all ${
                    isCurveLocked ? 'border-slate-800/60 opacity-60' : 'border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-300 font-bold">
                      {isAr ? 'المنطقة الميتة الداخلية:' : 'Internal Deadzone:'}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-cyan-400 font-bold text-sm tabular-nums">
                        {config.internalDeadzone.toFixed(2)}
                      </span>
                      {getDeltaBadge(config.internalDeadzone, LOCKED_MASTER_REFERENCE.internalDeadzone)}
                    </div>
                  </div>
                  <input
                    type="range"
                    min="0.01"
                    max="0.25"
                    step="0.01"
                    disabled={isCurveLocked}
                    value={config.internalDeadzone}
                    onChange={(e) =>
                      handleUpdateParam(
                        'internalDeadzone',
                        parseFloat(e.target.value),
                        'المنطقة الميتة الداخلية',
                        'Internal Deadzone'
                      )
                    }
                    className={`w-full accent-cyan-400 ${isCurveLocked ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'}`}
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
                    <span>0.01 (Precision)</span>
                    <span>Master: {LOCKED_MASTER_REFERENCE.internalDeadzone.toFixed(2)}</span>
                    <span>0.25 (Loose)</span>
                  </div>
                </div>

                {/* Slider 2: Dodge Deadzone */}
                <div
                  className={`p-3.5 bg-slate-950 border rounded-xl space-y-2 transition-all ${
                    isCurveLocked ? 'border-slate-800/60 opacity-60' : 'border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-300 font-bold">
                      {isAr ? 'منطقة الفليب دودج:' : 'Dodge Deadzone:'}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-amber-400 font-bold text-sm tabular-nums">
                        {config.dodgeDeadzone.toFixed(2)}
                      </span>
                      {getDeltaBadge(config.dodgeDeadzone, LOCKED_MASTER_REFERENCE.dodgeDeadzone)}
                    </div>
                  </div>
                  <input
                    type="range"
                    min="0.05"
                    max="0.90"
                    step="0.05"
                    disabled={isCurveLocked}
                    value={config.dodgeDeadzone}
                    onChange={(e) =>
                      handleUpdateParam(
                        'dodgeDeadzone',
                        parseFloat(e.target.value),
                        'منطقة الفليب دودج',
                        'Dodge Deadzone'
                      )
                    }
                    className={`w-full accent-amber-400 ${isCurveLocked ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'}`}
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
                    <span>0.05 (Instant Flip)</span>
                    <span>Master: {LOCKED_MASTER_REFERENCE.dodgeDeadzone.toFixed(2)}</span>
                    <span>0.90 (Safe Aerial)</span>
                  </div>
                </div>

                {/* Slider 3: Ground Sensitivity */}
                <div
                  className={`p-3.5 bg-slate-950 border rounded-xl space-y-2 transition-all ${
                    isCurveLocked ? 'border-slate-800/60 opacity-60' : 'border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-300 font-bold">
                      {isAr ? 'حساسية التوجيه الأرضي:' : 'Ground Steering Sensitivity:'}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-400 font-bold text-sm tabular-nums">
                        {config.groundSense.toFixed(2)}x
                      </span>
                      {getDeltaBadge(config.groundSense, LOCKED_MASTER_REFERENCE.groundSense, 'x')}
                    </div>
                  </div>
                  <input
                    type="range"
                    min="1.00"
                    max="3.00"
                    step="0.05"
                    disabled={isCurveLocked}
                    value={config.groundSense}
                    onChange={(e) =>
                      handleUpdateParam(
                        'groundSense',
                        parseFloat(e.target.value),
                        'حساسية التوجيه الأرضي',
                        'Ground Sensitivity'
                      )
                    }
                    className={`w-full accent-emerald-400 ${isCurveLocked ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'}`}
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
                    <span>1.00x</span>
                    <span>Master: {LOCKED_MASTER_REFERENCE.groundSense.toFixed(2)}x</span>
                    <span>3.00x</span>
                  </div>
                </div>

                {/* Slider 4: Aerial Sensitivity */}
                <div
                  className={`p-3.5 bg-slate-950 border rounded-xl space-y-2 transition-all ${
                    isCurveLocked ? 'border-slate-800/60 opacity-60' : 'border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-300 font-bold">
                      {isAr ? 'حساسية المناورة الجوية:' : 'Aerial Sensitivity:'}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-purple-400 font-bold text-sm tabular-nums">
                        {config.aerialSense.toFixed(2)}x
                      </span>
                      {getDeltaBadge(config.aerialSense, LOCKED_MASTER_REFERENCE.aerialSense, 'x')}
                    </div>
                  </div>
                  <input
                    type="range"
                    min="1.00"
                    max="3.00"
                    step="0.05"
                    disabled={isCurveLocked}
                    value={config.aerialSense}
                    onChange={(e) =>
                      handleUpdateParam(
                        'aerialSense',
                        parseFloat(e.target.value),
                        'حساسية المناورة الجوية',
                        'Aerial Sensitivity'
                      )
                    }
                    className={`w-full accent-purple-400 ${isCurveLocked ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'}`}
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
                    <span>1.00x</span>
                    <span>Master: {LOCKED_MASTER_REFERENCE.aerialSense.toFixed(2)}x</span>
                    <span>3.00x</span>
                  </div>
                </div>

                {/* Slider 5: Curve Exponent */}
                <div
                  className={`p-3.5 bg-slate-950 border rounded-xl space-y-2 transition-all ${
                    isCurveLocked ? 'border-slate-800/60 opacity-60' : 'border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-300 font-bold">
                      {isAr ? 'معامل تقوس الاستجابة:' : 'Curve Exponent:'}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-cyan-400 font-bold text-sm tabular-nums">
                        {config.curveExponent.toFixed(2)}
                      </span>
                      {getDeltaBadge(config.curveExponent, LOCKED_MASTER_REFERENCE.curveExponent)}
                    </div>
                  </div>
                  <input
                    type="range"
                    min="1.00"
                    max="2.50"
                    step="0.05"
                    disabled={isCurveLocked}
                    value={config.curveExponent}
                    onChange={(e) =>
                      handleUpdateParam(
                        'curveExponent',
                        parseFloat(e.target.value),
                        'معامل تقوس الاستجابة',
                        'Curve Exponent'
                      )
                    }
                    className={`w-full accent-cyan-400 ${isCurveLocked ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'}`}
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
                    <span>1.00 (Linear 1:1)</span>
                    <span>Master: {LOCKED_MASTER_REFERENCE.curveExponent.toFixed(2)}</span>
                    <span>2.50 (Exponential)</span>
                  </div>
                </div>

                {/* Slider 6: Jitter Filtering */}
                <div
                  className={`p-3.5 bg-slate-950 border rounded-xl space-y-2 transition-all ${
                    isCurveLocked ? 'border-slate-800/60 opacity-60' : 'border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-300 font-bold">
                      {isAr ? 'فلترة اهتزاز العتاد (Jitter):' : 'Hardware Jitter Damping:'}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-amber-400 font-bold text-sm tabular-nums">
                        {config.hardwareJitter} counts
                      </span>
                      {getDeltaBadge(config.hardwareJitter, LOCKED_MASTER_REFERENCE.hardwareJitter, 'c')}
                    </div>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="20"
                    step="1"
                    disabled={isCurveLocked}
                    value={config.hardwareJitter}
                    onChange={(e) =>
                      handleUpdateParam(
                        'hardwareJitter',
                        parseInt(e.target.value, 10),
                        'فلترة الاهتزاز',
                        'Jitter Damping'
                      )
                    }
                    className={`w-full accent-amber-400 ${isCurveLocked ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'}`}
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
                    <span>0 (Raw)</span>
                    <span>Master: {LOCKED_MASTER_REFERENCE.hardwareJitter} counts</span>
                    <span>20 (Damped)</span>
                  </div>
                </div>
              </div>

              {/* Real-time Dynamic Feedback Notice */}
              <div className="p-3 bg-cyan-950/30 border border-cyan-500/30 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="text-slate-300 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>{isAr ? 'التزامن الموحد مع 6 مسارات:' : 'Unified 6-Line Sync:'}</span>
                  <strong className="text-cyan-300 font-bold tabular-nums">
                    {isAr
                      ? `${telemetry.logitechSync.pollingRateHz}Hz · ديد زون ${config.internalDeadzone.toFixed(2)} · Rev #${telemetry.hierarchy.syncRevision}`
                      : `${telemetry.logitechSync.pollingRateHz}Hz · DZ ${config.internalDeadzone.toFixed(2)} · Rev #${telemetry.hierarchy.syncRevision}`}
                  </strong>
                </span>
                <span className="text-emerald-400 font-bold tabular-nums">
                  {telemetry.measuredComputeUs.toFixed(0)}µs
                </span>
              </div>
            </div>

            {/* Live Response Comparison Curve (4 Cols) — Driven by Real Input or Manual Deflection Slider */}
            <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <span className="text-xs font-bold font-mono text-white uppercase tracking-wider flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-amber-400" />
                  <span>{isAr ? 'منحنى المقارنة المباشر' : 'Live Curve Comparison'}</span>
                </span>
                <div className="flex items-center gap-1.5 text-[10px] font-mono">
                  {isCurveLocked ? (
                    <span className="px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-500/40 font-bold">
                      {isAr ? 'مقفل' : 'LOCKED'}
                    </span>
                  ) : hasLiveHardwareInput ? (
                    <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/40 font-bold flex items-center gap-1">
                      <Radio className="w-3 h-3" />
                      <span>{telemetry.controller.inputSource.toUpperCase()}</span>
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-slate-950 text-cyan-300 border border-slate-800 font-bold">
                      {isAr ? 'اختبار يدوي' : 'MANUAL PROBE'}
                    </span>
                  )}
                </div>
              </div>

              {/* SVG Comparative Graph */}
              <div className="h-44 w-full bg-slate-950 rounded-xl p-2 border border-slate-800 flex items-center justify-center relative overflow-hidden">
                <svg viewBox="0 0 360 180" className="w-full h-full">
                  {/* Grid Lines */}
                  <line x1="20" y1="90" x2="340" y2="90" stroke="#1e293b" strokeDasharray="3 3" />
                  <line x1="180" y1="10" x2="180" y2="170" stroke="#1e293b" strokeDasharray="3 3" />

                  {/* Master Reference Curve (Amber Dashed) */}
                  <path
                    d={masterSvgPath}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="1.8"
                    strokeDasharray="4 3"
                    opacity="0.7"
                  />

                  {/* Live Tuned Curve (Cyan Solid) */}
                  <path d={tunedSvgPath} fill="none" stroke="#22d3ee" strokeWidth="2.5" />

                  {/* Real Input / Manual Test Probe Point */}
                  <circle
                    cx={180 + (liveProbeInput / 100) * 160}
                    cy={90 - Math.min(80, (liveProbeCurved / 100) * 80)}
                    r="5"
                    fill={isCurveLocked ? '#f59e0b' : '#06b6d4'}
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                </svg>
              </div>

              {/* Deterministic Test Deflection Slider + Real Output Readout */}
              <div className="space-y-2.5 pt-1 font-mono text-xs">
                <div className="flex items-center justify-between text-slate-400">
                  <span>{isAr ? 'مقدار الانحراف (إدخال حي / يدوي):' : 'Input Deflection (Live / Test):'}</span>
                  <span className="text-white font-bold tabular-nums">{liveProbeInput}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  aria-label={isAr ? 'شريط اختبار الانحراف' : 'Test deflection probe slider'}
                  value={manualProbeInput}
                  onChange={(e) => setManualProbeInput(parseInt(e.target.value, 10))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
                <div className="grid grid-cols-2 gap-2 text-center pt-1 text-[11px] tabular-nums">
                  <div className="p-2 bg-slate-950 rounded border border-slate-800">
                    <span className="text-[10px] text-slate-500 block">MASTER OUT</span>
                    <span className="text-amber-400 font-bold">{masterProbeCurved}%</span>
                  </div>
                  <div className="p-2 bg-slate-950 rounded border border-slate-800">
                    <span className="text-[10px] text-slate-500 block">TUNED OUT</span>
                    <span className="text-cyan-400 font-bold">{liveProbeCurved}%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* PART 3: SIMULATED INPUT PHYSICS BENCHMARK & D3.JS RADAR CHART */}
          <PhysicsBenchmark
            config={config}
            language={language}
            onBenchmarkComplete={(res) => {
              const msg = isAr
                ? `اكتمل اختبار الفيزياء: تسارع ${res.accelerationTimeSec.toFixed(3)}ث · دوران ${Math.round(res.turnRadiusUu)} uu · لف هوائي ${res.airRollEfficiencyPct.toFixed(1)}%`
                : `Physics Benchmark: ${res.accelerationTimeSec.toFixed(3)}s accel · ${Math.round(res.turnRadiusUu)} uu turn · ${res.airRollEfficiencyPct.toFixed(1)}% air roll`;
              setSaveToast(msg);
              onDispatchToast?.(msg);
              setTimeout(() => setSaveToast(null), 3500);
            }}
          />
        </div>
      )}

      {/* ========================================================================= */}
      {/* LINE 1 CONNECTED: DYNAMIC MASTER COCKPIT                                  */}
      {/* ========================================================================= */}
      {activeBranch === 'dynamic_cockpit' && (
        <DynamicMasterCockpit
          language={language}
          physicsConfig={config}
          onUpdateConfig={handleUpdateConfigDirect}
          keybindings={keybindings}
          macroTimings={macroTimings}
          onUpdateMacroTimings={onChangeTimings}
          macroTemplates={macroTemplates}
          activeMacroTemplateId={activeMacroTemplateId}
          onUpdateMacroTemplates={onUpdateMacroTemplates}
          unifiedProfileArm={unifiedProfileArm}
          onNavigateTab={handleEmbeddedNavigate}
          hideLineConnector={true}
        />
      )}

      {/* ========================================================================= */}
      {/* LINE 2 CONNECTED: HARDWARE HEALTH & LOGITECH                              */}
      {/* ========================================================================= */}
      {activeBranch === 'hardware_health' && (
        <HardwareHealthDashboard
          language={language}
          physicsConfig={config}
          keybindings={keybindings}
          onNavigateTab={handleEmbeddedNavigate}
          hideLineConnector={true}
        />
      )}

      {/* ========================================================================= */}
      {/* LINE 3 CONNECTED: INTERACTIVE MACRO TIMING VISUALIZER                     */}
      {/* ========================================================================= */}
      {activeBranch === 'macro_visualizer' && (
        <MacroTimingVisualizer
          timings={macroTimings}
          onChangeTimings={onChangeTimings}
          physicsConfig={config}
          language={language}
          onDispatchToast={onDispatchToast}
          onNavigateTab={handleEmbeddedNavigate}
          hideLineConnector={true}
        />
      )}

      {/* ========================================================================= */}
      {/* LINE 5 CONNECTED: UNREAL SYMMETRIC 1:-1                                   */}
      {/* ========================================================================= */}
      {activeBranch === 'unreal_symmetric' && (
        <UnrealSymmetricEngine
          config={config}
          onChangeConfig={handleUpdateConfigDirect}
          language={language}
          onDispatchToast={onDispatchToast}
          onNavigateTab={handleEmbeddedNavigate}
          hideLineConnector={true}
        />
      )}

      {/* ========================================================================= */}
      {/* LINE 6 CONNECTED: PROFILES & TAINPUT.INI                                  */}
      {/* ========================================================================= */}
      {activeBranch === 'profiles_tainput' && (
        <TauriInputProfileManager
          profiles={profiles}
          activeProfileId={activeProfileId}
          onSelectProfile={onSelectProfile || (() => {})}
          onUpdateProfile={onUpdateProfile || (() => {})}
          onAddNewProfile={onAddNewProfile || (() => {})}
          onDeleteProfile={onDeleteProfile || (() => {})}
          onImportProfiles={onImportProfiles}
          onRestorePhysicsConfig={handleUpdateConfigDirect}
          onRestoreKeybindings={onChangeKeybindings}
          physicsConfig={config}
          keybindings={keybindings}
          language={language}
          onNavigateTab={handleEmbeddedNavigate}
          hideLineConnector={true}
        />
      )}

      {/* ========================================================================= */}
      {/* SUBSYSTEM: KEYBOARD ZERO & HARDWARE MACROS (LOGITECH LGHUB SCRIPTS)       */}
      {/* ========================================================================= */}
      {activeBranch === 'keyboard_macros' && (
        <KeybindLayerZero
          keybindings={keybindings}
          onChangeKeybindings={onChangeKeybindings || (() => {})}
          physicsConfig={config}
          macroTimings={macroTimings}
          onChangeTimings={onChangeTimings}
          language={language}
        />
      )}

      {/* ========================================================================= */}
      {/* SUBSYSTEM: UNIFIED POLAR RADAR & CODEX HUB                                */}
      {/* ========================================================================= */}
      {activeBranch === 'radar_codex' && (
        <UnifiedRadarCodexHub
          physicsConfig={config}
          macroTimings={macroTimings}
          onApplyTimings={onChangeTimings}
          keybindings={keybindings}
          language={language}
        />
      )}

      {/* ========================================================================= */}
      {/* SUBSYSTEM: DIRECTX 11/12 LIVE TELEMETRY & HARDWARE MONITOR                */}
      {/* ========================================================================= */}
      {activeBranch === 'directx_monitor' && (
        <LiveGameMonitor physicsConfig={config} language={language} />
      )}

      {/* ========================================================================= */}
      {/* SUBSYSTEM: 5 C++ NATIVE ENGINES & LUA 5.4 WORKBENCH                       */}
      {/* ========================================================================= */}
      {activeBranch === 'cpp_lua_studio' && <NativeCppLuaStudio language={language} />}

      {/* ========================================================================= */}
      {/* SUBSYSTEM: SIMULATED INPUT PHYSICS BENCHMARK (D3.JS RADAR CHART)          */}
      {/* ========================================================================= */}
      {activeBranch === 'physics_benchmark' && (
        <PhysicsBenchmark
          config={config}
          language={language}
          onBenchmarkComplete={(res) => {
            const msg = isAr
              ? `اكتمل اختبار الفيزياء: تسارع ${res.accelerationTimeSec.toFixed(3)}ث · دوران ${Math.round(res.turnRadiusUu)} uu · لف هوائي ${res.airRollEfficiencyPct.toFixed(1)}%`
              : `Physics Benchmark: ${res.accelerationTimeSec.toFixed(3)}s accel · ${Math.round(res.turnRadiusUu)} uu turn · ${res.airRollEfficiencyPct.toFixed(1)}% air roll`;
            setSaveToast(msg);
            onDispatchToast?.(msg);
            setTimeout(() => setSaveToast(null), 3500);
          }}
        />
      )}

      {/* ========================================================================= */}
      {/* SUBSYSTEM: PRO ZONE 256-LUT CURVE COMPILER (ALL BUILDS)                   */}
      {/* ========================================================================= */}
      {activeBranch === 'pro_zone_lut' && (
        <AutonomousDualPipelinePanel
          language={language}
          telemetry={telemetry}
          physicsConfig={config}
          macroTimings={macroTimings}
          onDispatchToast={(msg) => {
            setSaveToast(msg);
            onDispatchToast?.(msg);
            setTimeout(() => setSaveToast(null), 3500);
          }}
        />
      )}

      {/* ========================================================================= */}
      {/* SUBSYSTEM: ENGINE AUDIT HISTORY & SQLITE WAL TRAIL                        */}
      {/* ========================================================================= */}
      {activeBranch === 'audit_trail' && <EngineAuditHistoryPanel language={language} />}
    </div>
  );
};

