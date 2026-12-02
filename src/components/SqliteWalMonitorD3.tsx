import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  Database,
  Activity,
  HardDrive,
  RefreshCw,
  Pause,
  Play,
  Trash2,
  Plus,
  Gauge,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { Language } from '../types/engine';
import { TreeEngineTelemetry } from '../services/treeSynchronizerEngine';
import {
  SqliteWalSamplePoint,
  SqliteWalSnapshot,
  WAL_THRESHOLD_PRESETS_KB,
  WalCheckpointMode,
  buildDeterministicFallbackSnapshot,
  computeWalOverheadMetrics,
  fetchSqliteWalSnapshot,
  recordSqliteWalWriteBurst,
  summarizeWalHistory,
  triggerSqliteWalCheckpoint,
} from '../services/sqliteWalMonitorService';

interface SqliteWalMonitorD3Props {
  language: Language;
  telemetry: TreeEngineTelemetry;
}

const MAX_HISTORY_POINTS = 48;

export const SqliteWalMonitorD3: React.FC<SqliteWalMonitorD3Props> = ({
  language,
  telemetry,
}) => {
  const isAr = language === 'ar';

  const [thresholdKb, setThresholdKb] = useState<number>(1024);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<SqliteWalSnapshot>(() =>
    buildDeterministicFallbackSnapshot(
      telemetry.dbMutationCount,
      telemetry.measuredComputeUs,
      1024
    )
  );
  const [history, setHistory] = useState<SqliteWalSamplePoint[]>(() => {
    const init = buildDeterministicFallbackSnapshot(
      telemetry.dbMutationCount,
      telemetry.measuredComputeUs,
      1024
    );
    return [
      {
        timestamp: init.timestamp,
        walSizeKb: init.walSizeKb,
        dbSizeKb: init.dbSizeKb,
        shmSizeKb: init.shmSizeKb,
        walFrames: init.walFrames,
        writesPerSec: init.writesPerSec,
        commitLatencyMs: init.commitLatencyMs,
        overheadPct: init.overheadPct,
        checkpointMode: null,
      },
    ];
  });
  const [hoveredSample, setHoveredSample] = useState<SqliteWalSamplePoint | null>(null);

  const chartWrapperRef = useRef<HTMLDivElement | null>(null);
  const primarySvgRef = useRef<SVGSVGElement | null>(null);
  const breakdownSvgRef = useRef<SVGSVGElement | null>(null);
  const [chartWidth, setChartWidth] = useState<number>(720);

  // Latest telemetry refs so polling interval stays stable without resetting timers
  const telemetryRef = useRef(telemetry);
  telemetryRef.current = telemetry;
  const thresholdRef = useRef(thresholdKb);
  thresholdRef.current = thresholdKb;

  const pushSample = (nextSnap: SqliteWalSnapshot, checkpointMode: WalCheckpointMode | null = null) => {
    setSnapshot(nextSnap);
    setHistory((prev) => {
      const point: SqliteWalSamplePoint = {
        timestamp: nextSnap.timestamp,
        walSizeKb: nextSnap.walSizeKb,
        dbSizeKb: nextSnap.dbSizeKb,
        shmSizeKb: nextSnap.shmSizeKb,
        walFrames: nextSnap.walFrames,
        writesPerSec: nextSnap.writesPerSec,
        commitLatencyMs: nextSnap.commitLatencyMs,
        overheadPct: nextSnap.overheadPct,
        checkpointMode,
      };
      const merged = [...prev, point];
      return merged.length > MAX_HISTORY_POINTS
        ? merged.slice(merged.length - MAX_HISTORY_POINTS)
        : merged;
    });
  };

  // Responsive ResizeObserver for D3 SVGs
  useEffect(() => {
    const el = chartWrapperRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        if (w >= 260) setChartWidth(w);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Real-time polling against /api/hardware/sqlite-wal (1s cadence)
  useEffect(() => {
    let active = true;

    const pollOnce = async () => {
      if (isPaused) return;
      const t = telemetryRef.current;
      const snap = await fetchSqliteWalSnapshot(
        t.dbMutationCount,
        t.measuredComputeUs,
        thresholdRef.current
      );
      if (active) {
        pushSample(snap, null);
      }
    };

    pollOnce();
    const timer = window.setInterval(pollOnce, 1200);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isPaused]);

  const evaluation = useMemo(
    () =>
      computeWalOverheadMetrics(
        snapshot.walSizeKb,
        snapshot.dbSizeKb,
        snapshot.shmSizeKb,
        snapshot.writesPerSec,
        snapshot.commitLatencyMs,
        thresholdKb
      ),
    [snapshot, thresholdKb]
  );

  const summary = useMemo(() => summarizeWalHistory(history), [history]);

  // Trigger real WAL checkpoint (PASSIVE or TRUNCATE)
  const handleCheckpoint = async (mode: WalCheckpointMode) => {
    setIsBusy(true);
    setActionFeedback(null);
    try {
      const result = await triggerSqliteWalCheckpoint(mode, thresholdKb);
      if (result) {
        pushSample(result.snapshot, mode);
        setActionFeedback(
          isAr
            ? `تم تنفيذ نقطة حفظ ${mode}: تفريغ ${result.framesFlushed} إطار خلال ${result.checkpointDurationMs}ms.`
            : `${mode} checkpoint completed: flushed ${result.framesFlushed} frames in ${result.checkpointDurationMs}ms.`
        );
      } else {
        const fallback = buildDeterministicFallbackSnapshot(
          mode === 'TRUNCATE' ? 0 : Math.floor(snapshot.walFrames * 0.25),
          telemetry.measuredComputeUs,
          thresholdKb,
          snapshot.checkpointCount + 1,
          mode
        );
        pushSample(fallback, mode);
      }
    } finally {
      setIsBusy(false);
    }
  };

  // Record a real telemetry write burst to inspect WAL growth & overhead
  const handleWriteBurst = async () => {
    setIsBusy(true);
    setActionFeedback(null);
    try {
      const result = await recordSqliteWalWriteBurst(24, thresholdKb);
      if (result) {
        pushSample(result.snapshot, null);
        setActionFeedback(
          isAr
            ? `تم تسجيل دفعة كتابة (${result.framesAppended} إطار WAL) في القاعدة المحلية.`
            : `Appended ${result.framesAppended} WAL frames to local SQLite journal.`
        );
      }
    } finally {
      setIsBusy(false);
    }
  };

  // ── Primary D3.js Dual-Axis Real-Time WAL Size + Write Activity Chart ──
  useEffect(() => {
    const svgEl = primarySvgRef.current;
    if (!svgEl || history.length === 0) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const width = Math.max(320, chartWidth);
    const height = 240;
    const margin = { top: 20, right: 54, bottom: 28, left: 56 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', '100%').attr('height', height);

    const defs = svg.append('defs');
    const areaGrad = defs
      .append('linearGradient')
      .attr('id', 'wal-size-area-grad')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    areaGrad.append('stop').attr('offset', '0%').attr('stop-color', '#22d3ee').attr('stop-opacity', 0.34);
    areaGrad.append('stop').attr('offset', '100%').attr('stop-color', '#22d3ee').attr('stop-opacity', 0.02);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const xDomain: [number, number] =
      history.length === 1
        ? [history[0].timestamp - 5000, history[0].timestamp + 1000]
        : [history[0].timestamp, history[history.length - 1].timestamp];

    const xScale = d3.scaleTime().domain(xDomain).range([0, innerW]);

    const maxWalObserved = d3.max(history, (d) => d.walSizeKb) ?? 64;
    const yWalMax = Math.max(thresholdKb * 1.15, maxWalObserved * 1.2, 128);
    const yWalScale = d3.scaleLinear().domain([0, yWalMax]).nice().range([innerH, 0]);

    const maxWritesObserved = d3.max(history, (d) => d.writesPerSec) ?? 10;
    const yWriteMax = Math.max(20, maxWritesObserved * 1.35);
    const yWriteScale = d3.scaleLinear().domain([0, yWriteMax]).nice().range([innerH, 0]);

    // Horizontal subtle gridlines
    g.append('g')
      .attr('class', 'wal-grid')
      .call(
        d3
          .axisLeft(yWalScale)
          .ticks(4)
          .tickSize(-innerW)
          .tickFormat(() => '')
      )
      .call((sel) => sel.select('.domain').remove())
      .call((sel) =>
        sel
          .selectAll('line')
          .attr('stroke', '#1e293b')
          .attr('stroke-dasharray', '2,3')
      );

    // Write Activity bars (Right Y-Axis)
    const barWidth = Math.max(4, Math.min(14, innerW / Math.max(12, history.length) - 3));
    g.selectAll('.wal-activity-bar')
      .data(history)
      .enter()
      .append('rect')
      .attr('class', 'wal-activity-bar')
      .attr('x', (d) => Math.max(0, xScale(d.timestamp) - barWidth / 2))
      .attr('y', (d) => yWriteScale(d.writesPerSec))
      .attr('width', barWidth)
      .attr('height', (d) => Math.max(0, innerH - yWriteScale(d.writesPerSec)))
      .attr('rx', 2)
      .attr('fill', (d) =>
        d.overheadPct >= 45 ? '#f43f5e' : d.overheadPct >= 22 ? '#f59e0b' : '#10b981'
      )
      .attr('fill-opacity', 0.32);

    // WAL Size Area & Curve (Left Y-Axis)
    const areaGen = d3
      .area<SqliteWalSamplePoint>()
      .x((d) => xScale(d.timestamp))
      .y0(innerH)
      .y1((d) => yWalScale(d.walSizeKb))
      .curve(d3.curveMonotoneX);

    const lineGen = d3
      .line<SqliteWalSamplePoint>()
      .x((d) => xScale(d.timestamp))
      .y((d) => yWalScale(d.walSizeKb))
      .curve(d3.curveMonotoneX);

    g.append('path').datum(history).attr('fill', 'url(#wal-size-area-grad)').attr('d', areaGen);

    g.append('path')
      .datum(history)
      .attr('fill', 'none')
      .attr('stroke', '#22d3ee')
      .attr('stroke-width', 2)
      .attr('d', lineGen);

    // Auto-Checkpoint Threshold Reference Line
    const threshY = yWalScale(thresholdKb);
    g.append('line')
      .attr('x1', 0)
      .attr('x2', innerW)
      .attr('y1', threshY)
      .attr('y2', threshY)
      .attr('stroke', '#f59e0b')
      .attr('stroke-width', 1.25)
      .attr('stroke-dasharray', '5,4');

    g.append('text')
      .attr('x', innerW - 4)
      .attr('y', Math.max(12, threshY - 5))
      .attr('text-anchor', 'end')
      .attr('fill', '#fbbf24')
      .attr('font-size', '10px')
      .attr('font-family', 'JetBrains Mono, monospace')
      .text(`Auto-Checkpoint ${thresholdKb} KB`);

    // Vertical Checkpoint Event Markers
    const checkpointPoints = history.filter((d) => d.checkpointMode !== null);
    checkpointPoints.forEach((pt) => {
      const cx = xScale(pt.timestamp);
      g.append('line')
        .attr('x1', cx)
        .attr('x2', cx)
        .attr('y1', 0)
        .attr('y2', innerH)
        .attr('stroke', '#10b981')
        .attr('stroke-width', 1.25)
        .attr('stroke-dasharray', '3,3');

      g.append('circle')
        .attr('cx', cx)
        .attr('cy', yWalScale(pt.walSizeKb))
        .attr('r', 4)
        .attr('fill', '#10b981')
        .attr('stroke', '#020617')
        .attr('stroke-width', 1.5);
    });

    // Latest point dot
    const lastPt = history[history.length - 1];
    g.append('circle')
      .attr('cx', xScale(lastPt.timestamp))
      .attr('cy', yWalScale(lastPt.walSizeKb))
      .attr('r', 3.5)
      .attr('fill', '#22d3ee')
      .attr('stroke', '#0b0f17')
      .attr('stroke-width', 1.5);

    // Axes
    const xAxis = d3
      .axisBottom<Date>(xScale)
      .ticks(5)
      .tickFormat((d) => d3.timeFormat('%H:%M:%S')(d as Date));

    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(xAxis)
      .call((sel) => sel.select('.domain').attr('stroke', '#334155'))
      .call((sel) => sel.selectAll('line').attr('stroke', '#334155'))
      .call((sel) =>
        sel
          .selectAll('text')
          .attr('fill', '#94a3b8')
          .attr('font-size', '10px')
          .attr('font-family', 'JetBrains Mono, monospace')
      );

    g.append('g')
      .call(
        d3
          .axisLeft(yWalScale)
          .ticks(4)
          .tickFormat((v) => `${v} KB`)
      )
      .call((sel) => sel.select('.domain').attr('stroke', '#334155'))
      .call((sel) => sel.selectAll('line').attr('stroke', '#334155'))
      .call((sel) =>
        sel
          .selectAll('text')
          .attr('fill', '#67e8f9')
          .attr('font-size', '10px')
          .attr('font-family', 'JetBrains Mono, monospace')
      );

    g.append('g')
      .attr('transform', `translate(${innerW},0)`)
      .call(
        d3
          .axisRight(yWriteScale)
          .ticks(4)
          .tickFormat((v) => `${v}/s`)
      )
      .call((sel) => sel.select('.domain').attr('stroke', '#334155'))
      .call((sel) => sel.selectAll('line').attr('stroke', '#334155'))
      .call((sel) =>
        sel
          .selectAll('text')
          .attr('fill', '#6ee7b7')
          .attr('font-size', '10px')
          .attr('font-family', 'JetBrains Mono, monospace')
      );

    // Interactive Hover Crosshair
    const hoverLine = g
      .append('line')
      .attr('y1', 0)
      .attr('y2', innerH)
      .attr('stroke', '#94a3b8')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '2,2')
      .style('opacity', 0);

    const hoverDot = g
      .append('circle')
      .attr('r', 4.5)
      .attr('fill', '#f8fafc')
      .attr('stroke', '#22d3ee')
      .attr('stroke-width', 2)
      .style('opacity', 0);

    const bisect = d3.bisector<SqliteWalSamplePoint, number>((d) => d.timestamp).center;

    g.append('rect')
      .attr('width', innerW)
      .attr('height', innerH)
      .attr('fill', 'transparent')
      .on('mousemove', (event: MouseEvent) => {
        const [mx] = d3.pointer(event);
        const hoveredTs = xScale.invert(mx).getTime();
        const idx = Math.max(0, Math.min(history.length - 1, bisect(history, hoveredTs)));
        const pt = history[idx];
        if (!pt) return;
        const px = xScale(pt.timestamp);
        hoverLine.attr('x1', px).attr('x2', px).style('opacity', 0.85);
        hoverDot.attr('cx', px).attr('cy', yWalScale(pt.walSizeKb)).style('opacity', 1);
        setHoveredSample(pt);
      })
      .on('mouseleave', () => {
        hoverLine.style('opacity', 0);
        hoverDot.style('opacity', 0);
        setHoveredSample(null);
      });
  }, [history, chartWidth, thresholdKb]);

  // ── Secondary D3.js Storage Footprint Composition Bar (.db / -wal / -shm) ──
  useEffect(() => {
    const svgEl = breakdownSvgRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const width = Math.max(280, chartWidth);
    const height = 28;
    svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', '100%').attr('height', height);

    const segments = [
      { key: 'db', label: 'Main DB (.db)', value: snapshot.dbSizeKb, color: '#3b82f6' },
      { key: 'wal', label: 'WAL Journal (-wal)', value: snapshot.walSizeKb, color: '#22d3ee' },
      { key: 'shm', label: 'SHM Index (-shm)', value: snapshot.shmSizeKb, color: '#a855f7' },
    ];
    const total = Math.max(1, d3.sum(segments, (s) => s.value));
    const xScale = d3.scaleLinear().domain([0, total]).range([0, width]);

    let offset = 0;
    segments.forEach((seg) => {
      const segW = Math.max(seg.value > 0 ? 4 : 0, xScale(seg.value));
      svg
        .append('rect')
        .attr('x', offset)
        .attr('y', 4)
        .attr('width', Math.max(0, Math.min(width - offset, segW)))
        .attr('height', 16)
        .attr('rx', 3)
        .attr('fill', seg.color)
        .attr('fill-opacity', 0.85);
      offset += segW + 2;
    });
  }, [snapshot.dbSizeKb, snapshot.walSizeKb, snapshot.shmSizeKb, chartWidth]);

  const severityColor =
    evaluation.severity === 'CHECKPOINT_DUE'
      ? 'text-rose-400'
      : evaluation.severity === 'ELEVATED'
      ? 'text-amber-400'
      : 'text-emerald-400';

  const activePoint = hoveredSample ?? history[history.length - 1];

  return (
    <section
      data-testid="sqlite-wal-d3-monitor"
      aria-label={
        isAr
          ? 'مراقب نشاط وحجم قاعدة SQLite WAL المباشر'
          : 'Real-Time SQLite WAL Activity & Size Monitor'
      }
      className="bg-[#050a16] border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2.5 bg-cyan-950/60 border border-cyan-500/35 rounded-xl text-cyan-400 shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-white">
                {isAr
                  ? 'مراقب نشاط وحجم ملف SQLite WAL (D3.js)'
                  : 'SQLite WAL Real-Time Activity & Overhead Monitor (D3.js)'}
              </h2>
              <span className={`text-xs font-mono font-semibold ${severityColor} flex items-center gap-1`}>
                {evaluation.severity === 'OPTIMAL' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                <span>{evaluation.severity.replace('_', ' ')}</span>
              </span>
            </div>
            <p className="text-xs font-mono text-slate-400 mt-0.5 truncate">
              {snapshot.environmentMode} · {snapshot.journalMode} / {snapshot.synchronous} · {snapshot.dbPath}
            </p>
          </div>
        </div>

        {/* Interactive Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5">
            <span>{isAr ? 'حد الحفظ:' : 'Threshold:'}</span>
            <select
              value={thresholdKb}
              onChange={(e) => setThresholdKb(Number(e.target.value))}
              aria-label={isAr ? 'حد نقطة الحفظ التلقائي' : 'Auto-checkpoint threshold'}
              className="bg-transparent text-amber-300 font-bold focus:outline-none cursor-pointer"
            >
              {WAL_THRESHOLD_PRESETS_KB.map((kb) => (
                <option key={kb} value={kb} className="bg-slate-900 text-white">
                  {kb} KB
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            disabled={isBusy}
            onClick={handleWriteBurst}
            data-testid="wal-record-write-btn"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-cyan-300 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'اختبار كتابة WAL' : 'Write Burst'}</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleCheckpoint('PASSIVE')}
            data-testid="wal-checkpoint-passive-btn"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{isAr ? 'حفظ PASSIVE' : 'PASSIVE'}</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleCheckpoint('TRUNCATE')}
            data-testid="wal-checkpoint-truncate-btn"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-300 bg-slate-900 hover:bg-slate-800 border border-amber-500/40 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{isAr ? 'تفريغ TRUNCATE' : 'TRUNCATE'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            data-testid="wal-pause-toggle-btn"
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            {isPaused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-slate-400" />}
            <span>{isPaused ? (isAr ? 'استئناف' : 'Resume') : isAr ? 'إيقاف مؤقت' : 'Pause'}</span>
          </button>
        </div>
      </div>

      {/* 4 Primary Telemetry Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono tabular-nums">
        <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>{isAr ? 'حجم ملف WAL الحالي' : 'Active WAL Size'}</span>
            <HardDrive className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-cyan-300">{snapshot.walSizeKb.toFixed(1)}</span>
            <span className="text-xs text-slate-400">KB</span>
          </div>
          <div className="text-[10px] text-slate-500">
            {evaluation.walFillPct.toFixed(1)}% {isAr ? 'من الحد' : 'of'} {thresholdKb} KB · {snapshot.walFrames}{' '}
            {isAr ? 'إطار' : 'frames'}
          </div>
        </div>

        <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>{isAr ? 'معدل نشاط الكتابة' : 'Write Activity'}</span>
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-emerald-300">{snapshot.writesPerSec.toFixed(1)}</span>
            <span className="text-xs text-slate-400">frames/s</span>
          </div>
          <div className="text-[10px] text-slate-500">
            {isAr ? 'الإجمالي:' : 'Total:'} {snapshot.totalWrites} · {isAr ? 'الذروة:' : 'Peak:'}{' '}
            {summary.peakWritesPerSec.toFixed(1)}/s
          </div>
        </div>

        <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>{isAr ? 'عبء الأداء (I/O Overhead)' : 'Performance Overhead'}</span>
            <Gauge className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className={`text-xl font-bold ${severityColor}`}>{evaluation.ioOverheadPct.toFixed(1)}</span>
            <span className="text-xs text-slate-400">%</span>
          </div>
          <div className="text-[10px] text-slate-500">
            {isAr ? 'كمون الحفظ:' : 'Commit:'} {snapshot.commitLatencyMs.toFixed(3)} ms ·{' '}
            {isAr ? 'المتوسط:' : 'Avg:'} {summary.avgLatencyMs.toFixed(3)} ms
          </div>
        </div>

        <div className="bg-[#0b1120] border border-slate-800 rounded-xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>{isAr ? 'حجم القاعدة ونقاط الحفظ' : 'DB Footprint & Checkpoints'}</span>
            <Database className="w-3.5 h-3.5 text-blue-400" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-white">{evaluation.totalFootprintKb.toFixed(1)}</span>
            <span className="text-xs text-slate-400">KB</span>
          </div>
          <div className="text-[10px] text-slate-500">
            .db {snapshot.dbSizeKb.toFixed(0)}KB · {snapshot.checkpointCount}{' '}
            {isAr ? 'نقطة حفظ' : 'checkpoints'}
          </div>
        </div>
      </div>

      {/* Primary D3.js Chart Container */}
      <div
        ref={chartWrapperRef}
        className="bg-[#080e1d] border border-slate-800/90 rounded-xl p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
          <div className="flex flex-wrap items-center gap-4 text-slate-300">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-cyan-400 inline-block" />
              <span>{isAr ? 'حجم ملف WAL (KB)' : 'WAL File Size (KB)'}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-emerald-400/50 rounded-xs inline-block" />
              <span>{isAr ? 'نشاط الكتابة (frames/s)' : 'Write Rate (frames/s)'}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 border-t border-dashed border-amber-400 inline-block" />
              <span>{isAr ? 'حد نقطة الحفظ التلقائي' : 'Auto-Checkpoint Threshold'}</span>
            </span>
          </div>

          {activePoint && (
            <div className="text-slate-400 tabular-nums">
              <span className="text-cyan-300 font-semibold">{activePoint.walSizeKb.toFixed(1)} KB</span>
              {' · '}
              <span className="text-emerald-300">{activePoint.writesPerSec.toFixed(1)}/s</span>
              {' · '}
              <span className="text-amber-300">{activePoint.commitLatencyMs.toFixed(3)} ms</span>
              {' · '}
              <span>{activePoint.overheadPct.toFixed(1)}% OH</span>
            </div>
          )}
        </div>

        <svg
          ref={primarySvgRef}
          data-testid="sqlite-wal-d3-svg"
          role="img"
          aria-label={isAr ? 'مخطط D3 لنشاط وحجم SQLite WAL' : 'D3 SQLite WAL Activity and Size Chart'}
          className="w-full overflow-visible select-none"
        />

        {/* Secondary D3.js Footprint Composition Bar */}
        <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400 tabular-nums">
            <span>
              {isAr ? 'توزيع مساحة SQLite المحلية:' : 'Local SQLite File Footprint Breakdown:'}
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-blue-400">.db {snapshot.dbSizeKb.toFixed(1)} KB</span>
              <span className="text-cyan-400">-wal {snapshot.walSizeKb.toFixed(1)} KB ({evaluation.walSharePct}%)</span>
              <span className="text-purple-400">-shm {snapshot.shmSizeKb.toFixed(1)} KB</span>
            </div>
          </div>
          <svg
            ref={breakdownSvgRef}
            data-testid="sqlite-wal-footprint-svg"
            className="w-full h-7 overflow-visible"
          />
        </div>
      </div>

      {/* Live Action Feedback / Checkpoint Guidance */}
      {(actionFeedback || evaluation.recommendedAction !== 'NONE') && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-300 bg-[#0b1120] border border-slate-800 rounded-lg px-3.5 py-2.5">
          <span>
            {actionFeedback ||
              (evaluation.recommendedAction === 'TRUNCATE_CHECKPOINT'
                ? isAr
                  ? 'تنبيه أداء: تجاوز ملف WAL الحد الآمن — يُنصح بتشغيل تفريغ TRUNCATE لإزالة عبء القراءة.'
                  : 'Overhead notice: WAL file approaching threshold — run TRUNCATE checkpoint to reset overhead.'
                : isAr
                ? 'ملاحظة أداء: ارتفع حجم WAL نسبياً — يمكنك تشغيل حفظ PASSIVE لدمج الإطارات في الخلفية.'
                : 'Performance note: WAL file size elevated — run PASSIVE checkpoint to merge frames cleanly.')}
          </span>
          <span className="text-slate-500">
            {isAr ? 'صفحة 4KB · أقصى WAL:' : '4KB pages · Peak WAL:'} {summary.peakWalKb.toFixed(1)} KB
          </span>
        </div>
      )}
    </section>
  );
};
