import React, { useEffect, useState } from 'react';
import { ActiveTab, Language, PhysicsConfig } from '../types/engine';
import {
  globalTreeSynchronizer,
  TreeEngineTelemetry,
} from '../services/treeSynchronizerEngine';
import { buildAllInLine1WithWindowsExe } from '../services/windowsExeBuilder';
import { executeUnifiedOneLinePipeline } from '../services/oneLinePipeline';
import {
  Rocket,
  ChevronRight,
  ChevronLeft,
  Flame,
  Gauge,
  BarChart3,
  Compass,
  Gamepad2,
  Download,
  Check,
  RefreshCw,
} from 'lucide-react';

export type ClassicProPipelineLineId =
  | 'dynamic_cockpit'
  | 'hardware_health'
  | 'macro_visualizer'
  | 'classic_pro'
  | 'unreal_symmetric'
  | 'profiles';

interface ClassicProLineConnectorProps {
  currentLine: ClassicProPipelineLineId;
  language: Language;
  physicsConfig?: PhysicsConfig;
  onNavigateTab?: (tab: ActiveTab) => void;
  onOpenInClassicPro?: () => void;
}

interface LineMeta {
  id: ClassicProPipelineLineId;
  index: number;
  labelEn: string;
  labelAr: string;
  shortEn: string;
  shortAr: string;
  icon: React.FC<{ className?: string }>;
}

const PIPELINE_LINES: LineMeta[] = [
  {
    id: 'dynamic_cockpit',
    index: 1,
    labelEn: 'Dynamic Cockpit',
    labelAr: 'غرفة القيادة',
    shortEn: 'Cockpit',
    shortAr: 'القيادة',
    icon: Flame,
  },
  {
    id: 'hardware_health',
    index: 2,
    labelEn: 'Hardware & Logitech',
    labelAr: 'الهاردوير و Logitech',
    shortEn: 'Hardware',
    shortAr: 'الهاردوير',
    icon: Gauge,
  },
  {
    id: 'macro_visualizer',
    index: 3,
    labelEn: 'Macro Timing',
    labelAr: 'مخطط الماكرو',
    shortEn: 'Macros',
    shortAr: 'الماكرو',
    icon: BarChart3,
  },
  {
    id: 'classic_pro',
    index: 4,
    labelEn: 'Classic Pro Engine',
    labelAr: 'المحرك الكلاسيكي',
    shortEn: 'Classic Pro',
    shortAr: 'كلاسيك برو',
    icon: Rocket,
  },
  {
    id: 'unreal_symmetric',
    index: 5,
    labelEn: 'Unreal Symmetric 1:-1',
    labelAr: 'إنريل المتناظر 1:-1',
    shortEn: 'Symmetric',
    shortAr: 'المتناظر',
    icon: Compass,
  },
  {
    id: 'profiles',
    index: 6,
    labelEn: 'Profiles & TAInput.ini',
    labelAr: 'البروفايلات و TAInput',
    shortEn: 'Profiles',
    shortAr: 'البروفايلات',
    icon: Gamepad2,
  },
];

export const ClassicProLineConnector: React.FC<ClassicProLineConnectorProps> = ({
  currentLine,
  language,
  physicsConfig,
  onNavigateTab,
  onOpenInClassicPro,
}) => {
  const isAr = language === 'ar';
  const [telemetry, setTelemetry] = useState<TreeEngineTelemetry>(() =>
    globalTreeSynchronizer.getSnapshot()
  );
  const [isBuildingExe, setIsBuildingExe] = useState<boolean>(false);
  const [builtExeDone, setBuiltExeDone] = useState<boolean>(false);
  const [syncedOneLineDone, setSyncedOneLineDone] = useState<boolean>(false);

  useEffect(() => {
    const unsub = globalTreeSynchronizer.subscribe(setTelemetry);
    return unsub;
  }, []);

  const currentMeta =
    PIPELINE_LINES.find((l) => l.id === currentLine) || PIPELINE_LINES[0];
  const StepChevron = isAr ? ChevronLeft : ChevronRight;

  const handleOpenClassicPro = () => {
    if (onOpenInClassicPro) {
      onOpenInClassicPro();
    } else {
      onNavigateTab?.('classic_pro');
    }
  };

  const handleSyncAllOneLine = () => {
    executeUnifiedOneLinePipeline({
      physicsConfig,
      source: `one_line_connector_${currentLine}`,
    });
    setSyncedOneLineDone(true);
    setTimeout(() => setSyncedOneLineDone(false), 2000);
  };

  const handleBuildAllExe = async () => {
    if (isBuildingExe) return;
    setIsBuildingExe(true);
    try {
      await buildAllInLine1WithWindowsExe({
        physicsConfig,
        sourceLine: currentLine,
      });
      setBuiltExeDone(true);
      setTimeout(() => setBuiltExeDone(false), 2600);
    } finally {
      setIsBuildingExe(false);
    }
  };

  return (
    <div
      data-testid={`classic-pro-line-connector-${currentLine}`}
      className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2.5 flex-nowrap overflow-x-auto no-scrollbar"
      style={{
        backgroundColor: 'var(--re-surface)',
        borderColor: 'var(--re-border)',
      }}
    >
      {/* Left + Center: All 6 Modules Connected in ONE Continuous Horizontal Line */}
      <div className="flex items-center gap-1.5 flex-nowrap shrink-0 text-xs">
        <span
          className="font-mono font-bold whitespace-nowrap shrink-0 tabular-nums"
          style={{ color: 'var(--re-accent)' }}
        >
          {isAr ? `الخط الموحد ${currentMeta.index}/6` : `ONE LINE ${currentMeta.index}/6`}
        </span>
        <span className="text-slate-600 shrink-0" aria-hidden="true">
          ·
        </span>

        {/* Continuous 1 -> 2 -> 3 -> 4 -> 5 -> 6 Inline Pipeline */}
        <div
          data-testid="one-line-pipeline-strip"
          className="flex items-center gap-1 flex-nowrap shrink-0 p-0.5 rounded-lg border"
          style={{
            backgroundColor: 'var(--re-canvas)',
            borderColor: 'var(--re-border)',
          }}
        >
          {PIPELINE_LINES.map((line, idx) => {
            const isCurrent = line.id === currentLine;
            const LineIcon = line.icon;
            return (
              <React.Fragment key={line.id}>
                <button
                  type="button"
                  onClick={() =>
                    line.id === 'classic_pro'
                      ? handleOpenClassicPro()
                      : onNavigateTab?.(line.id)
                  }
                  title={isAr ? line.labelAr : line.labelEn}
                  className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  style={
                    isCurrent
                      ? {
                          backgroundColor: 'var(--re-accent-soft)',
                          color: 'var(--re-text-primary)',
                          fontWeight: 700,
                        }
                      : {
                          color: 'var(--re-text-muted)',
                        }
                  }
                >
                  <LineIcon
                    className={`w-3 h-3 shrink-0 ${
                      isCurrent ? 'text-cyan-300' : 'opacity-70'
                    }`}
                  />
                  <span>{isAr ? line.shortAr : line.shortEn}</span>
                </button>
                {idx < PIPELINE_LINES.length - 1 && (
                  <StepChevron
                    className="w-3 h-3 text-slate-600 shrink-0"
                    aria-hidden="true"
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Live Single-Line Telemetry Summary */}
        <span className="text-slate-700 hidden xl:inline shrink-0" aria-hidden="true">
          ·
        </span>
        <span
          className="font-mono text-[11px] tabular-nums hidden xl:inline whitespace-nowrap shrink-0"
          style={{ color: 'var(--re-text-muted)' }}
        >
          Rev #{telemetry.hierarchy.syncRevision}
          {physicsConfig
            ? ` · Exp ${physicsConfig.curveExponent.toFixed(2)} · DZ ${physicsConfig.internalDeadzone.toFixed(2)}`
            : ''}
          {` · ${telemetry.logitechSync.pollingRateHz}Hz`}
        </span>
      </div>

      {/* Right: Single-Line Actions (Sync All + Build EXE + Open Classic Pro) */}
      <div className="flex items-center gap-1.5 flex-nowrap shrink-0">
        <button
          type="button"
          data-testid="one-line-sync-all-btn"
          onClick={handleSyncAllOneLine}
          title={
            isAr
              ? 'مزامنة وتشغيل جميع المسارات الـ 6 في خط واحد الآن'
              : 'Sync and run all 6 modules together in one line'
          }
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            backgroundColor: syncedOneLineDone
              ? 'var(--re-accent-soft)'
              : 'var(--re-canvas)',
            borderColor: syncedOneLineDone
              ? 'var(--re-accent-border)'
              : 'var(--re-border)',
            color: 'var(--re-text-primary)',
          }}
        >
          {syncedOneLineDone ? (
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--re-accent)' }} />
          )}
          <span>
            {syncedOneLineDone
              ? isAr
                ? 'تم التوحيد (6/6)'
                : 'Synced 6/6'
              : isAr
              ? 'مزامنة الكل'
              : 'Sync All'}
          </span>
        </button>

        <button
          type="button"
          data-testid="line-build-windows-exe-btn"
          onClick={handleBuildAllExe}
          disabled={isBuildingExe}
          title={
            isAr
              ? 'بناء جميع المسارات الستة في حزمة Classic Pro EXE باستخدام ClassicPro.ps1'
              : 'Build ALL 6 lines into Classic Pro EXE via ClassicPro.ps1'
          }
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {builtExeDone ? (
            <Check className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Download className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>
            {isBuildingExe
              ? isAr
                ? 'جاري تجهيز EXE...'
                : 'Packaging...'
              : builtExeDone
              ? isAr
                ? 'تم التجهيز'
                : 'Ready'
              : isAr
              ? 'بناء EXE (Classic Pro)'
              : 'Build EXE (Classic Pro)'}
          </span>
        </button>

        {currentLine !== 'classic_pro' && (
          <button
            type="button"
            data-testid="line-to-classic-pro-btn"
            onClick={handleOpenClassicPro}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-xs transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--re-accent)',
              color: 'var(--re-accent-fg)',
            }}
          >
            <Rocket className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? 'فتح في Classic Pro' : 'Open Classic Pro'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
