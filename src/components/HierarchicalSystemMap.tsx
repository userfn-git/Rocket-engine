import React, { useState, useEffect } from 'react';
import { Language } from '../types/engine';
import {
  globalTreeSynchronizer,
  TreeEngineTelemetry,
} from '../services/treeSynchronizerEngine';
import {
  GitBranch,
  ChevronDown,
  ChevronUp,
  Layers,
  Cpu,
  MousePointer2,
  Database,
  Activity,
  Flame,
  Gauge,
  BarChart3,
  Rocket,
  Compass,
  Gamepad2,
} from 'lucide-react';

interface HierarchicalSystemMapProps {
  language: Language;
  activeTab: string;
  onNavigateRoute: (route: string) => void;
}

export const HierarchicalSystemMap: React.FC<HierarchicalSystemMapProps> = ({
  language,
  activeTab,
  onNavigateRoute,
}) => {
  const isAr = language === 'ar';
  const [expanded, setExpanded] = useState<boolean>(false);
  const [telemetry, setTelemetry] = useState<TreeEngineTelemetry>(() =>
    globalTreeSynchronizer.getSnapshot()
  );

  useEffect(() => {
    const unsub = globalTreeSynchronizer.subscribe((data) => {
      setTelemetry(data);
    });
    return unsub;
  }, []);

  const { hierarchy } = telemetry;

  return (
    <section
      aria-label={isAr ? 'النظام الهرمي المتزامن' : 'Synchronized Hierarchical System'}
      className="bg-[#070d1a] border border-slate-800 rounded-2xl overflow-hidden"
    >
      {/* Compact Always-Synced Spine Bar */}
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 rounded-xl bg-cyan-950/60 border border-cyan-500/35 text-cyan-400 shrink-0">
            <GitBranch className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white flex items-center gap-2 flex-wrap">
              <span>
                {isAr
                  ? 'النظام الهرمي المتزامن — جميع المسارات متصلة بـ Classic Pro Engine'
                  : 'Synchronized Hierarchy — All Lines Connected to Classic Pro Engine'}
              </span>
            </div>
            <div className="text-[11px] font-mono text-slate-400 tabular-nums truncate">
              Rev #{hierarchy.syncRevision} · {telemetry.measuredComputeUs.toFixed(0)}µs ·{' '}
              {telemetry.logitechSync.deviceName} ({telemetry.logitechSync.pollingRateHz}Hz) ·{' '}
              {isAr ? 'بيئة محلية معزولة: SQLite WAL' : 'Local PC Isolated: SQLite WAL'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-mono text-slate-300 tabular-nums hidden sm:inline">
            {isAr
              ? `${telemetry.activeKeysCount} مدخل نشط · ${telemetry.currentVelocityUu} uu/s`
              : `${telemetry.activeKeysCount} active inputs · ${telemetry.currentVelocityUu} uu/s`}
          </span>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-cyan-300 transition-colors cursor-pointer"
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>
              {expanded
                ? isAr
                  ? 'طي الخريطة الهرمية'
                  : 'Collapse Map'
                : isAr
                ? 'عرض الهيكل الهرمي'
                : 'Inspect Hierarchy'}
            </span>
          </button>
        </div>
      </div>

      {/* Tier 0 · Line 2: Direct 6-Module Navigation Strip */}
      <div
        data-testid="hierarchy-tier0-line2"
        className="px-4 py-2.5 border-t border-slate-800/80 bg-[#050a16] flex flex-wrap items-center gap-2"
      >
        <span className="text-[10px] font-mono font-bold text-cyan-400 whitespace-nowrap shrink-0 me-1">
          TIER 0 · LINE 2
        </span>
        {[
          { route: 'cockpit', tabId: 'dynamic_cockpit', labelEn: 'Dynamic Cockpit', labelAr: 'غرفة القيادة الديناميكية', icon: Flame },
          { route: 'hardware', tabId: 'hardware_health', labelEn: 'Hardware Health & Logitech', labelAr: 'صحة الهاردوير و Logitech', icon: Gauge },
          { route: 'macro_visualizer', tabId: 'macro_visualizer', labelEn: 'Macro Timing Visualizer', labelAr: 'مخطط توقيتات الماكرو', icon: BarChart3 },
          { route: 'classic_pro', tabId: 'classic_pro', labelEn: 'Classic Pro Engine', labelAr: 'المحرك الكلاسيكي', icon: Rocket },
          { route: 'symmetric', tabId: 'unreal_symmetric', labelEn: 'Unreal Symmetric 1:-1', labelAr: 'إنريل المتناظر 1:-1', icon: Compass },
          { route: 'profiles', tabId: 'profiles', labelEn: 'Profiles & TAInput.ini', labelAr: 'البروفايلات و TAInput.ini', icon: Gamepad2 },
        ].map((item) => {
          const Icon = item.icon;
          const isCurrent = activeTab === item.tabId;
          return (
            <button
              key={item.route}
              type="button"
              data-testid={`hierarchy-tier0-line2-${item.tabId}`}
              onClick={() => onNavigateRoute(item.route)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isCurrent
                  ? 'bg-cyan-500/20 border-cyan-400/70 text-white font-semibold'
                  : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-cyan-500/40 hover:text-white'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${isCurrent ? 'text-cyan-300' : 'text-cyan-400/80'}`} />
              <span>{isAr ? item.labelAr : item.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* Expandable 4-Tier Interactive Synchronized Tree */}
      {expanded && (
        <div className="px-4 pb-4 pt-3 border-t border-slate-800/80 space-y-4">
          {/* Tier 0: Root Core */}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => onNavigateRoute(hierarchy.root.targetRoute)}
              className={`w-full max-w-2xl p-3 rounded-xl border text-start transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                activeTab === hierarchy.root.targetRoute
                  ? 'bg-cyan-950/40 border-cyan-400/70'
                  : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Layers className="w-4 h-4 text-cyan-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] font-mono text-cyan-400 uppercase">
                    TIER 0 · ROOT CORE
                  </div>
                  <div className="text-xs font-bold text-white truncate">
                    {isAr ? hierarchy.root.labelAr : hierarchy.root.labelEn}
                  </div>
                </div>
              </div>
              <div className="text-[11px] font-mono text-emerald-400 tabular-nums shrink-0">
                {hierarchy.root.liveValue}
              </div>
            </button>
          </div>

          {/* Tier 1: Two Primary Trunks */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {hierarchy.trunks.map((trunk, idx) => (
              <button
                key={trunk.id}
                type="button"
                onClick={() => onNavigateRoute(trunk.targetRoute)}
                className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-cyan-500/40 text-start transition-colors cursor-pointer flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {idx === 0 ? (
                    <MousePointer2 className="w-4 h-4 text-cyan-400 shrink-0" />
                  ) : (
                    <Cpu className="w-4 h-4 text-emerald-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono text-slate-400 uppercase">
                      TIER 1 · TRUNK {idx + 1}/2
                    </div>
                    <div className="text-xs font-bold text-white truncate">
                      {isAr ? trunk.labelAr : trunk.labelEn}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-cyan-300 tabular-nums shrink-0">
                  {trunk.liveValue}
                </span>
              </button>
            ))}
          </div>

          {/* Tier 2: Four Synchronized Subsystems */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {hierarchy.branches.map((branch, idx) => (
              <button
                key={branch.id}
                type="button"
                onClick={() => onNavigateRoute(branch.targetRoute)}
                className={`p-2.5 rounded-xl border text-start transition-colors cursor-pointer space-y-1 ${
                  activeTab === branch.targetRoute
                    ? 'bg-slate-900 border-cyan-400/70'
                    : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span>TIER 2 · B{idx + 1}</span>
                  <span
                    className={
                      branch.status === 'ACTIVE'
                        ? 'text-emerald-400 font-bold'
                        : 'text-slate-400'
                    }
                  >
                    {branch.status}
                  </span>
                </div>
                <div className="text-xs font-bold text-white truncate">
                  {isAr ? branch.labelAr : branch.labelEn}
                </div>
                <div className="text-[11px] font-mono text-cyan-300 truncate tabular-nums">
                  {branch.liveValue}
                </div>
              </button>
            ))}
          </div>

          {/* Tier 3: Eight Real Functional Leaf Modules */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {hierarchy.leaves.map((leaf, idx) => (
              <button
                key={leaf.id}
                type="button"
                onClick={() => onNavigateRoute(leaf.targetRoute)}
                className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800/90 hover:border-cyan-500/40 text-start transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-slate-500">L{idx + 1}/8</span>
                  <span
                    className={
                      leaf.status === 'ACTIVE'
                        ? 'text-emerald-400 font-semibold'
                        : leaf.status === 'SYNCED'
                        ? 'text-cyan-400'
                        : 'text-slate-500'
                    }
                  >
                    {leaf.status}
                  </span>
                </div>
                <div className="text-[11px] font-semibold text-slate-100 truncate flex items-center gap-1.5">
                  {leaf.id === 'leaf_local_sqlite_wal' ? (
                    <Database className="w-3 h-3 text-emerald-400 shrink-0" />
                  ) : (
                    <Activity className="w-3 h-3 text-cyan-400 shrink-0" />
                  )}
                  <span className="truncate">{isAr ? leaf.labelAr : leaf.labelEn}</span>
                </div>
                <div className="text-[10px] font-mono text-slate-400 truncate tabular-nums">
                  {leaf.liveValue}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
