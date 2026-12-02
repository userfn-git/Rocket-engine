import React, { useState, useEffect } from 'react';
import { Language, PhysicsConfig } from '../types/engine';
import {
  globalTreeSynchronizer,
  TreeEngineTelemetry,
} from '../services/treeSynchronizerEngine';
import {
  Rocket,
  GitBranch,
  Cpu,
  Keyboard,
  Crosshair,
  Tv,
  Code2,
  ChevronDown,
  ChevronUp,
  Flame,
  Gauge,
  BarChart3,
  Compass,
  Gamepad2,
} from 'lucide-react';

interface EngineTreeVisualizerProps {
  language: Language;
  config: PhysicsConfig;
  activeBranch: string;
  onSelectBranch: (branchId: string) => void;
}

export const EngineTreeVisualizer: React.FC<EngineTreeVisualizerProps> = ({
  language,
  config,
  activeBranch,
  onSelectBranch,
}) => {
  const isAr = language === 'ar';
  const [isTreeExpanded, setIsTreeExpanded] = useState<boolean>(true);
  const [telemetry, setTelemetry] = useState<TreeEngineTelemetry>(() =>
    globalTreeSynchronizer.getSnapshot()
  );

  useEffect(() => {
    const unsub = globalTreeSynchronizer.subscribe(setTelemetry);
    return unsub;
  }, []);

  const branchCards = [
    {
      id: 'keyboard_macros',
      code: 'BRANCH 1/4',
      metric: `${telemetry.logitechSync.pollingRateHz}Hz`,
      titleAr: 'كيبورد زيرو وماكرو Logitech',
      titleEn: 'Keyboard Layer 0 & Logitech Macros',
      descAr: `${telemetry.logitechSync.deviceName} · LGHUB Lua`,
      descEn: `${telemetry.logitechSync.deviceName} · LGHUB Lua`,
      icon: Keyboard,
    },
    {
      id: 'radar_codex',
      code: 'BRANCH 2/4',
      metric: `${telemetry.slipAngleDeg.toFixed(1)}°`,
      titleAr: 'رادار المتجهات وزاوية الانجراف',
      titleEn: 'Polar Vectors & D3 Slip',
      descAr: `السرعة الحالية ${telemetry.currentVelocityUu} uu/s`,
      descEn: `Live speed ${telemetry.currentVelocityUu} uu/s`,
      icon: Crosshair,
    },
    {
      id: 'directx_monitor',
      code: 'BRANCH 3/4',
      metric: `${telemetry.activeKeysCount} active`,
      titleAr: 'مراقب DirectInput الحقيقي',
      titleEn: 'Live DirectInput Monitor',
      descAr: `مصدر الإشارة: ${telemetry.controller.inputSource}`,
      descEn: `Signal source: ${telemetry.controller.inputSource}`,
      icon: Tv,
    },
    {
      id: 'cpp_lua_studio',
      code: 'BRANCH 4/4',
      metric: `Rev #${telemetry.hierarchy.syncRevision}`,
      titleAr: 'استوديو C++ و Logitech Lua',
      titleEn: 'C++ & Logitech Lua Studio',
      descAr: `تخزين محلي معزول · SQLite WAL (${telemetry.dbMutationCount} ops)`,
      descEn: `Isolated Local PC · SQLite WAL (${telemetry.dbMutationCount} ops)`,
      icon: Code2,
    },
  ];

  return (
    <div className="bg-[#050914] border border-slate-800 rounded-2xl p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-cyan-950/60 border border-cyan-500/40 rounded-xl text-cyan-400">
            <GitBranch className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">
              {isAr
                ? 'شجرة المحرك الكلاسيكي المتزامنة (1 ← 2 ← 4 ← 8)'
                : 'Classic Pro Synchronized Hierarchy Tree (1 → 2 → 4 → 8)'}
            </h2>
            <p className="text-xs font-mono text-slate-400 mt-0.5 tabular-nums">
              Rev #{telemetry.hierarchy.syncRevision} · {telemetry.measuredComputeUs.toFixed(0)}µs ·{' '}
              {telemetry.activeKeysCount} active inputs · {telemetry.logitechSync.deviceName}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsTreeExpanded(!isTreeExpanded)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-700 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0"
        >
          {isTreeExpanded ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>{isAr ? 'طي الشجرة' : 'Collapse Tree'}</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>{isAr ? 'توسيع الشجرة' : 'Expand Tree'}</span>
            </>
          )}
        </button>
      </div>

      {isTreeExpanded && (
        <div className="space-y-5">
          {/* TIER 0: ROOT CORE */}
          <div className="flex flex-col items-center">
            <button
              type="button"
              data-testid="tree-tier0-root-core"
              onClick={() => onSelectBranch('physics_curve')}
              className={`w-full max-w-2xl p-4 rounded-xl border text-start transition-colors cursor-pointer ${
                activeBranch === 'physics_curve'
                  ? 'bg-cyan-950/35 border-cyan-400/70'
                  : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-2 gap-2">
                <span className="text-cyan-400 font-bold">
                  TIER 0 · ROOT CORE [1/1] · {isAr ? 'النواة الجذرية المتزامنة' : 'MASTER ENGINE ROOT CORE'}
                </span>
                <span className="tabular-nums text-emerald-400 shrink-0">
                  {telemetry.hierarchy.root.status} · {telemetry.logitechSync.pollingRateHz}Hz · Rev #{telemetry.hierarchy.syncRevision}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-sm font-bold text-white mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Rocket className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span className="truncate">
                    {isAr
                      ? 'المحرك الكلاسيكي (المركز الموحد · Tier 0 Root Core)'
                      : 'Classic Pro Standard Engine (Tier 0 · Root Core)'}
                  </span>
                </div>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                  {telemetry.hierarchy.root.id}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                <div className="p-2 bg-slate-950 rounded-lg border border-slate-800">
                  <div className="text-slate-400 text-[10px]">Ground Sens</div>
                  <div className="text-cyan-300 font-bold">{config.groundSense}x</div>
                </div>
                <div className="p-2 bg-slate-950 rounded-lg border border-slate-800">
                  <div className="text-slate-400 text-[10px]">Deadzone</div>
                  <div className="text-emerald-300 font-bold">{config.internalDeadzone}</div>
                </div>
                <div className="p-2 bg-slate-950 rounded-lg border border-slate-800">
                  <div className="text-slate-400 text-[10px]">Exponent</div>
                  <div className="text-amber-300 font-bold">{config.curveExponent}</div>
                </div>
                <div className="p-2 bg-slate-950 rounded-lg border border-slate-800">
                  <div className="text-slate-400 text-[10px]">Live Velocity</div>
                  <div className="text-white font-bold">{telemetry.currentVelocityUu} uu/s</div>
                </div>
              </div>
            </button>

            {/* TIER 0 · LINE 2: 6 CORE MODULES */}
            <div
              data-testid="tree-tier0-line2"
              className="w-full max-w-5xl mt-3 pt-3 border-t border-slate-800/70 space-y-2"
            >
              <div className="text-center text-[10px] font-mono font-bold text-cyan-400">
                {isAr
                  ? 'TIER 0 · LINE 2 — الوحدات الأساسية الست'
                  : 'TIER 0 · LINE 2 — 6 CORE MODULES'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {[
                  { id: 'dynamic_cockpit', labelEn: 'Dynamic Cockpit', labelAr: 'غرفة القيادة الديناميكية', icon: Flame },
                  { id: 'hardware_health', labelEn: 'Hardware Health & Logitech', labelAr: 'صحة الهاردوير و Logitech', icon: Gauge },
                  { id: 'macro_visualizer', labelEn: 'Macro Timing Visualizer', labelAr: 'مخطط توقيتات الماكرو', icon: BarChart3 },
                  { id: 'physics_curve', labelEn: 'Classic Pro Engine', labelAr: 'المحرك الكلاسيكي', icon: Rocket },
                  { id: 'unreal_symmetric', labelEn: 'Unreal Symmetric 1:-1', labelAr: 'إنريل المتناظر 1:-1', icon: Compass },
                  { id: 'profiles_tainput', labelEn: 'Profiles & TAInput.ini', labelAr: 'البروفايلات و TAInput.ini', icon: Gamepad2 },
                ].map((mod) => {
                  const Icon = mod.icon;
                  const active = activeBranch === mod.id;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onSelectBranch(mod.id)}
                      className={`px-2.5 py-2 rounded-lg border text-start transition-colors cursor-pointer flex items-center gap-1.5 ${
                        active
                          ? 'bg-cyan-500/20 border-cyan-400 text-white'
                          : 'bg-slate-950/80 border-slate-800 hover:border-cyan-500/50 text-slate-300 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span className="text-[11px] font-semibold truncate">
                        {isAr ? mod.labelAr : mod.labelEn}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* TIER 1: TWO TRUNKS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-4xl mx-auto">
            <div className="p-3.5 bg-slate-900/60 border border-slate-800 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-cyan-400 font-bold">
                  TIER 1 · TRUNK 1/2 · {isAr ? 'المدخلات وعتاد Logitech' : 'INPUT & LOGITECH'}
                </span>
                <span className="text-slate-300 tabular-nums">
                  {telemetry.logitechSync.pollingRateHz}Hz
                </span>
              </div>
              <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                <Keyboard className="w-4 h-4 text-cyan-400" />
                <span>{isAr ? telemetry.hierarchy.trunks[0]?.labelAr : telemetry.hierarchy.trunks[0]?.labelEn}</span>
              </h4>
              <p className="text-[11px] text-slate-400">
                {isAr
                  ? `متزامن مع ${telemetry.logitechSync.deviceName} (مجلد LGHUB منفصل عن Google GHub).`
                  : `Synced to ${telemetry.logitechSync.deviceName} (Logitech LGHUB peripheral driver).`}
              </p>
            </div>

            <div className="p-3.5 bg-slate-900/60 border border-slate-800 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-emerald-400 font-bold">
                  TIER 1 · TRUNK 2/2 · {isAr ? 'الفيزياء وقاعدة SQLite WAL' : 'PHYSICS & LOCAL SQLITE WAL'}
                </span>
                <span className="text-slate-300">LOCAL_PC_ONLY</span>
              </div>
              <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-emerald-400" />
                <span>{isAr ? telemetry.hierarchy.trunks[1]?.labelAr : telemetry.hierarchy.trunks[1]?.labelEn}</span>
              </h4>
              <p className="text-[11px] text-slate-400">
                {isAr
                  ? `حساب حقيقي لمنحنى التناظر، سرعة ${telemetry.currentVelocityUu} uu/s، وقاعدة SQLite WAL محلية معزولة بالكامل.`
                  : `Real symmetric curve math, ${telemetry.currentVelocityUu} uu/s kinematics, and isolated local SQLite WAL store.`}
              </p>
            </div>
          </div>

          {/* LEVEL 2: FOUR BRANCHES */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {branchCards.map((branch) => {
              const Icon = branch.icon;
              const active = activeBranch === branch.id;
              return (
                <button
                  key={branch.id}
                  type="button"
                  onClick={() => onSelectBranch(branch.id)}
                  className={`p-3 rounded-xl border text-start transition-colors cursor-pointer space-y-1.5 ${
                    active
                      ? 'bg-cyan-950/40 border-cyan-400/70'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span>{branch.code}</span>
                    <span className="text-cyan-300 font-bold tabular-nums">{branch.metric}</span>
                  </div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Icon className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span className="truncate">{isAr ? branch.titleAr : branch.titleEn}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {isAr ? branch.descAr : branch.descEn}
                  </div>
                </button>
              );
            })}
          </div>

          {/* LEVEL 3: EIGHT REAL SYNCHRONIZED LEAVES */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
            {telemetry.leaves.map((leaf, idx) => (
              <div
                key={leaf.id}
                onClick={() => {
                  if (leaf.id === 'leaf_local_sqlite_wal') onSelectBranch('hardware_health');
                  else if (leaf.id === 'leaf_code_syncer') onSelectBranch('audit_trail');
                }}
                className="p-2.5 bg-slate-950 rounded-xl border border-slate-800 space-y-1 cursor-pointer hover:border-slate-700 transition-colors"
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-slate-500">LEAF {idx + 1}/8</span>
                  <span
                    className={
                      leaf.status === 'ACTIVE'
                        ? 'text-emerald-400 font-bold'
                        : leaf.status === 'SYNCED'
                        ? 'text-cyan-400'
                        : 'text-slate-500'
                    }
                  >
                    {leaf.status}
                  </span>
                </div>
                <div className="text-xs font-bold text-white truncate">
                  {isAr ? leaf.nameAr : leaf.nameEn}
                </div>
                <div className="text-[10px] text-slate-400 font-mono truncate tabular-nums">
                  {leaf.liveMetric}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
