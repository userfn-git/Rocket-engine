import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  FolderOpen,
  GitCompare,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { Language, MacroTemplate } from '../types/engine';
import {
  buildMacroTemplateTimeline,
  computeComparisonMetrics,
  getActiveSegmentAtTime,
  TimelineSegmentColor,
  TimelineTrackMode,
} from '../services/macroTemplates';

export interface MacroTemplateTimelineComparisonProps {
  language: Language;
  templates: MacroTemplate[];
  selectedTemplateIds: string[];
  activeTemplateId: string | null;
  onToggleSelectTemplate: (templateId: string) => void;
  onLoadTemplate: (template: MacroTemplate) => void;
}

const SEGMENT_BAR_CLASSES: Record<TimelineSegmentColor, string> = {
  cyan: 'bg-cyan-500/85 hover:bg-cyan-400 text-slate-950',
  indigo: 'bg-indigo-500/85 hover:bg-indigo-400 text-white',
  amber: 'bg-amber-400/90 hover:bg-amber-300 text-slate-950',
  emerald: 'bg-emerald-500/85 hover:bg-emerald-400 text-slate-950',
  rose: 'bg-rose-500/85 hover:bg-rose-400 text-white',
};

const SEGMENT_SWATCH_CLASSES: Record<TimelineSegmentColor, string> = {
  cyan: 'bg-cyan-400',
  indigo: 'bg-indigo-400',
  amber: 'bg-amber-400',
  emerald: 'bg-emerald-400',
  rose: 'bg-rose-400',
};

const TRACK_MODES: Array<{
  id: TimelineTrackMode;
  labelEn: string;
  labelAr: string;
}> = [
  { id: 'primary', labelEn: 'Primary Sequence', labelAr: 'التسلسل الأساسي' },
  { id: 'speedflip', labelEn: 'Speedflip', labelAr: 'سبيد فليب' },
  { id: 'fast_aerial', labelEn: 'Fast Aerial', labelAr: 'طيران سريع' },
  { id: 'chain_dash', labelEn: 'Wave-Dash', labelAr: 'Wave-Dash' },
];

export const MacroTemplateTimelineComparison: React.FC<
  MacroTemplateTimelineComparisonProps
> = ({
  language,
  templates,
  selectedTemplateIds,
  activeTemplateId,
  onToggleSelectTemplate,
  onLoadTemplate,
}) => {
  const isAr = language === 'ar';
  const [trackMode, setTrackMode] = useState<TimelineTrackMode>('primary');
  const [playheadMs, setPlayheadMs] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);

  const selectedTemplates = useMemo(() => {
    const byId = new Map(templates.map((t) => [t.id, t]));
    return selectedTemplateIds
      .map((id) => byId.get(id))
      .filter((t): t is MacroTemplate => Boolean(t));
  }, [templates, selectedTemplateIds]);

  const timelines = useMemo(
    () => selectedTemplates.map((tpl) => buildMacroTemplateTimeline(tpl, trackMode)),
    [selectedTemplates, trackMode]
  );

  const metrics = useMemo(() => computeComparisonMetrics(timelines), [timelines]);

  // Clamp playhead when scale changes
  useEffect(() => {
    setPlayheadMs((prev) => Math.min(prev, metrics.scaleMaxMs));
  }, [metrics.scaleMaxMs]);

  // Smooth synchronized playback loop across all compared templates
  useEffect(() => {
    if (!isPlaying || metrics.scaleMaxMs <= 0) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    lastFrameTimeRef.current = performance.now();
    // Run at 0.5x real-time slow motion so 26ms-600ms Rocket League windows are easy to inspect visually
    const PLAYBACK_SPEED = 0.45;

    const tick = (now: number) => {
      const dtMs = (now - lastFrameTimeRef.current) * PLAYBACK_SPEED;
      lastFrameTimeRef.current = now;
      setPlayheadMs((prev) => {
        const next = prev + dtMs;
        if (next >= metrics.scaleMaxMs) {
          setIsPlaying(false);
          return metrics.scaleMaxMs;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying, metrics.scaleMaxMs]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (playheadMs >= metrics.scaleMaxMs) {
      setPlayheadMs(0);
    }
    setIsPlaying(true);
  };

  const handleResetPlayhead = () => {
    setIsPlaying(false);
    setPlayheadMs(0);
  };

  const axisTicks = useMemo(() => {
    const max = metrics.scaleMaxMs;
    return [0, Math.round(max * 0.25), Math.round(max * 0.5), Math.round(max * 0.75), max];
  }, [metrics.scaleMaxMs]);

  const playheadPercent =
    metrics.scaleMaxMs > 0
      ? Math.min(100, Math.max(0, (playheadMs / metrics.scaleMaxMs) * 100))
      : 0;

  const gridColsClass =
    selectedTemplates.length >= 3
      ? 'grid-cols-1 lg:grid-cols-3'
      : 'grid-cols-1 lg:grid-cols-2';

  return (
    <section
      aria-label={
        isAr
          ? 'معاينة ومقارنة الخط الزمني لقوالب الماكرو'
          : 'Macro Template Timeline Side-by-Side Comparison'
      }
      data-testid="macro-template-comparison-section"
      className="bg-[#040714] border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      {/* Header & Track Mode Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/90 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <GitCompare className="w-5 h-5 text-cyan-400 shrink-0" aria-hidden="true" />
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              {isAr
                ? 'المعاينة الزمنية ومقارنة القوالب جنباً إلى جنب'
                : 'Side-by-Side Macro Template Timeline Preview'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="tabular-nums" data-testid="comparison-selected-count">
              {isAr
                ? `${selectedTemplates.length} من 4 قوالب محددة للمقارنة`
                : `${selectedTemplates.length} of 4 templates selected`}
            </span>
            <span aria-hidden="true">·</span>
            <span dir="ltr" className="font-mono tabular-nums text-cyan-300">
              0ms – {metrics.scaleMaxMs}ms shared axis
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isAr
                ? 'اضغط على القوالب أدناه للتبديل بينها في المقارنة الفورية'
                : 'Toggle templates below to compare phase windows in lockstep'}
            </span>
          </div>
        </div>

        {/* Track Mode Segmented Control */}
        <div
          role="group"
          aria-label={isAr ? 'مسار المقارنة' : 'Comparison track mode'}
          className="flex flex-wrap items-center gap-1 p-1 bg-[#070d1d] border border-slate-800 rounded-xl w-fit"
        >
          {TRACK_MODES.map((mode) => {
            const active = trackMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setTrackMode(mode.id)}
                data-testid={`timeline-track-mode-${mode.id}`}
                className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
                }`}
              >
                {isAr ? mode.labelAr : mode.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      {/* Template Multi-Selector Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-semibold text-slate-200">
            {isAr
              ? 'اختر القوالب المراد مقارنتها (حتى 4 قوالب):'
              : 'Select templates to compare (up to 4):'}
          </span>
          <span className="font-mono tabular-nums text-[11px]">
            {isAr ? 'المعيار المرجعي: أول قالب محدد' : 'Baseline: first selected'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {templates.map((tpl) => {
            const isSelected = selectedTemplateIds.includes(tpl.id);
            const atLimit = !isSelected && selectedTemplateIds.length >= 4;
            return (
              <button
                key={tpl.id}
                type="button"
                disabled={atLimit}
                aria-pressed={isSelected}
                onClick={() => onToggleSelectTemplate(tpl.id)}
                data-testid={`comparison-selector-${tpl.id}`}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'border-cyan-500/80 bg-cyan-950/45 text-cyan-100 cursor-pointer'
                    : atLimit
                    ? 'border-slate-800 bg-[#070d1d]/50 text-slate-500 opacity-50 cursor-not-allowed'
                    : 'border-slate-800 bg-[#070d1d] hover:border-slate-600 text-slate-300 hover:text-white cursor-pointer'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                    isSelected
                      ? 'border-cyan-400 bg-cyan-500 text-slate-950'
                      : 'border-slate-600 bg-slate-900'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
                <span className="max-w-[200px] truncate">
                  {isAr ? tpl.nameAr : tpl.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State if Zero Selected */}
      {selectedTemplates.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#070d1d] p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-200">
            {isAr
              ? 'اختر قالبين أو أكثر من الشريط أعلاه لعرض المقارنة الزمنية.'
              : 'Select two or more Macro Templates above to preview their timelines side-by-side.'}
          </p>
          <p className="text-xs text-slate-400">
            {isAr
              ? 'ستظهر جميع المراحل على محور مللي ثانية موحد لقياس الفارق بدقة.'
              : 'All phases align to a shared millisecond scale with a synchronized scrub cursor.'}
          </p>
        </div>
      ) : (
        <>
          {/* Shared Synchronized Scrub & Playback Controls + Aligned Multi-Track Race Preview */}
          <div className="rounded-xl border border-slate-800 bg-[#070d1d] p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  data-testid="timeline-play-btn"
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{isAr ? 'إيقاف مؤقت' : 'Pause'}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{isAr ? 'تشغيل المقارنة' : 'Play Sync'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleResetPlayhead}
                  data-testid="timeline-reset-btn"
                  className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>0ms</span>
                </button>
              </div>

              <div className="flex-1 flex items-center gap-3 min-w-0" dir="ltr">
                <span className="text-xs font-mono tabular-nums text-cyan-300 font-bold w-16 shrink-0" data-testid="timeline-playhead-readout">
                  {Math.round(playheadMs)}ms
                </span>
                <input
                  type="range"
                  min={0}
                  max={metrics.scaleMaxMs}
                  step={1}
                  value={Math.round(playheadMs)}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setPlayheadMs(Number(e.target.value));
                  }}
                  aria-label={isAr ? 'مؤشر التوقيت بالمللي ثانية' : 'Timeline scrub position in milliseconds'}
                  data-testid="timeline-scrub-slider"
                  className="flex-1 accent-cyan-400 cursor-pointer h-2 bg-slate-800 rounded-lg"
                />
                <span className="text-xs font-mono tabular-nums text-slate-400 w-16 text-right shrink-0">
                  {metrics.scaleMaxMs}ms
                </span>
              </div>
            </div>

            {/* Aligned Multi-Track Race Axis (Exact Vertical Alignment across Selected Templates) */}
            <div dir="ltr" className="space-y-2.5 pt-1">
              {/* Millisecond Axis Ruler */}
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 border-b border-slate-800 pb-1.5">
                {axisTicks.map((tick) => (
                  <span key={tick}>{tick}ms</span>
                ))}
              </div>

              {/* Stacked Proportional Tracks with Unified Vertical Playhead */}
              <div className="relative space-y-2.5">
                {/* Unified Playhead Line */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 w-px bg-cyan-300/90 z-20"
                  style={{ left: `${playheadPercent}%` }}
                />

                {selectedTemplates.map((tpl, idx) => {
                  const tl = timelines[idx];
                  const delta = metrics.deltasByTemplateId[tpl.id] ?? 0;
                  const activeSeg = getActiveSegmentAtTime(tl, playheadMs);

                  return (
                    <div
                      key={tpl.id}
                      data-testid={`aligned-timeline-row-${tpl.id}`}
                      className="space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-semibold text-slate-100 truncate">
                            {isAr ? tpl.nameAr : tpl.name}
                          </span>
                          <span className="text-slate-500" aria-hidden="true">·</span>
                          <span className="text-slate-400 truncate">
                            {activeSeg
                              ? isAr
                                ? activeSeg.labelAr
                                : activeSeg.labelEn
                              : playheadMs >= tl.totalDurationMs && playheadMs > 0
                              ? isAr
                                ? 'مكتمل'
                                : 'Completed'
                              : isAr
                              ? 'جاهز'
                              : 'Ready'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 font-mono tabular-nums text-[11px] shrink-0">
                          <span className="text-slate-200 font-bold">
                            {tl.totalDurationMs}ms
                          </span>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <span
                            className={
                              idx === 0
                                ? 'text-slate-400'
                                : delta < 0
                                ? 'text-emerald-400 font-semibold'
                                : delta > 0
                                ? 'text-amber-400 font-semibold'
                                : 'text-slate-400'
                            }
                          >
                            {idx === 0
                              ? isAr
                                ? 'مرجعي'
                                : 'Baseline'
                              : delta === 0
                              ? '±0ms'
                              : `${delta > 0 ? '+' : ''}${delta}ms`}
                          </span>
                        </div>
                      </div>

                      <div className="relative h-7 w-full rounded-lg bg-[#030611] border border-slate-800/90 overflow-hidden flex items-stretch">
                        {tl.segments.map((seg) => {
                          const widthPct = (seg.durationMs / metrics.scaleMaxMs) * 100;
                          const isCurrent = activeSeg?.id === seg.id;
                          return (
                            <button
                              key={seg.id}
                              type="button"
                              onClick={() => {
                                setIsPlaying(false);
                                setPlayheadMs(seg.startMs + Math.floor(seg.durationMs / 2));
                              }}
                              title={`${isAr ? seg.labelAr : seg.labelEn}: ${seg.startMs}ms → ${seg.endMs}ms (${seg.durationMs}ms)`}
                              style={{ width: `${widthPct}%` }}
                              className={`h-full text-[10px] font-mono font-bold truncate px-1.5 border-r border-slate-950/60 transition-opacity cursor-pointer ${
                                SEGMENT_BAR_CLASSES[seg.colorKey]
                              } ${isCurrent ? 'ring-1 ring-inset ring-white/90' : 'opacity-90'}`}
                            >
                              {widthPct >= 11 ? `${seg.durationMs}ms` : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Side-by-Side Detailed Comparison Columns */}
          <div
            data-testid="comparison-columns-grid"
            className={`grid ${gridColsClass} gap-4`}
          >
            {selectedTemplates.map((tpl, idx) => {
              const tl = timelines[idx];
              const delta = metrics.deltasByTemplateId[tpl.id] ?? 0;
              const isFastest =
                selectedTemplates.length > 1 && metrics.fastestTemplateId === tpl.id;
              const isActiveInProfile = tpl.id === activeTemplateId;
              const activeSeg = getActiveSegmentAtTime(tl, playheadMs);

              return (
                <article
                  key={tpl.id}
                  data-testid={`comparison-column-${tpl.id}`}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-4 ${
                    isActiveInProfile
                      ? 'bg-[#081326] border-cyan-500/70'
                      : 'bg-[#070d1d] border-slate-800'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Column Header */}
                    <div className="space-y-1 border-b border-slate-800/80 pb-3">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                        <div className="flex items-center gap-1.5 min-w-0 truncate">
                          <span className="text-cyan-300 font-semibold">
                            {tpl.mechanicCategory}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span dir="ltr" className="font-mono tabular-nums">
                            {tpl.microsoftGameInputBinding.apiTarget}
                          </span>
                        </div>
                        {isFastest && (
                          <span className="text-emerald-400 font-semibold shrink-0">
                            {isAr ? 'الأسرع' : 'Fastest'}
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-bold text-white leading-snug">
                        {isAr ? tpl.nameAr : tpl.name}
                      </h3>

                      <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
                        <span dir="ltr" className="font-mono tabular-nums text-slate-200 font-bold">
                          {tl.totalDurationMs}ms {isAr ? 'إجمالي' : 'total'}
                        </span>
                        <span
                          dir="ltr"
                          data-testid={`comparison-delta-${tpl.id}`}
                          className={`font-mono tabular-nums text-xs ${
                            idx === 0
                              ? 'text-slate-400'
                              : delta < 0
                              ? 'text-emerald-400 font-semibold'
                              : delta > 0
                              ? 'text-amber-400 font-semibold'
                              : 'text-slate-400'
                          }`}
                        >
                          {idx === 0
                            ? isAr
                              ? 'مرجع المقارنة'
                              : 'Baseline'
                            : delta === 0
                            ? '0ms vs baseline'
                            : `${delta > 0 ? '+' : ''}${delta}ms vs baseline`}
                        </span>
                      </div>
                    </div>

                    {/* Column Proportional Mini Timeline Strip */}
                    <div dir="ltr" className="space-y-1.5">
                      <div className="relative h-4 w-full rounded bg-[#030611] border border-slate-800 overflow-hidden flex">
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white z-10"
                          style={{ left: `${playheadPercent}%` }}
                        />
                        {tl.segments.map((seg) => (
                          <div
                            key={seg.id}
                            style={{
                              width: `${(seg.durationMs / metrics.scaleMaxMs) * 100}%`,
                            }}
                            className={`h-full border-r border-slate-950/60 ${
                              SEGMENT_BAR_CLASSES[seg.colorKey]
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex justify-between text-[10px] font-mono tabular-nums text-slate-500">
                        <span>0ms</span>
                        <span>{tl.totalDurationMs}ms / {metrics.scaleMaxMs}ms</span>
                      </div>
                    </div>

                    {/* Phase-by-Phase Breakdown List */}
                    <div className="divide-y divide-slate-800/70 border-t border-slate-800/70">
                      {tl.segments.map((seg) => {
                        const isCurrent = activeSeg?.id === seg.id;
                        return (
                          <div
                            key={seg.id}
                            className={`py-2 flex items-center justify-between gap-2 text-xs transition-colors ${
                              isCurrent ? 'text-white font-semibold' : 'text-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                aria-hidden="true"
                                className={`w-2.5 h-2.5 rounded-sm shrink-0 ${
                                  SEGMENT_SWATCH_CLASSES[seg.colorKey]
                                }`}
                              />
                              <span className="truncate">
                                {isAr ? seg.labelAr : seg.labelEn}
                              </span>
                            </div>
                            <div
                              dir="ltr"
                              className="flex items-center gap-2 font-mono tabular-nums text-[11px] shrink-0"
                            >
                              <span className="text-slate-500">
                                {seg.startMs}–{seg.endMs}ms
                              </span>
                              <span className="text-cyan-300 font-bold w-11 text-right">
                                {seg.durationMs}ms
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Direct Load Action */}
                  <button
                    type="button"
                    onClick={() => onLoadTemplate(tpl)}
                    data-testid={`comparison-load-template-${tpl.id}`}
                    className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                      isActiveInProfile
                        ? 'bg-emerald-600/90 hover:bg-emerald-500 text-white'
                        : 'bg-slate-800 hover:bg-cyan-600 text-slate-100 hover:text-white'
                    }`}
                  >
                    <FolderOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {isActiveInProfile
                        ? isAr
                          ? 'مُحمّل في GameInput'
                          : 'Loaded in GameInput'
                        : isAr
                        ? 'تحميل هذا القالب'
                        : 'Load This Template'}
                    </span>
                  </button>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
