import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Language, PhysicsConfig } from '../types/engine';
import {
  BenchmarkRadarAxis,
  PhysicsBenchmarkResult,
  runPhysicsBenchmarkSuite,
} from '../utils/physicsBenchmarkEngine';
import {
  CheckCircle2,
  Compass,
  Gauge,
  Layers,
  Play,
  Radar,
  RotateCw,
  Timer,
} from 'lucide-react';

interface PhysicsBenchmarkProps {
  config: PhysicsConfig;
  language: Language;
  onBenchmarkComplete?: (result: PhysicsBenchmarkResult) => void;
}

const RADAR_SIZE = 340;
const RADAR_RADIUS = 112;
const GRID_LEVELS = [20, 40, 60, 80, 100];

export const PhysicsBenchmark: React.FC<PhysicsBenchmarkProps> = ({
  config,
  language,
  onBenchmarkComplete,
}) => {
  const isAr = language === 'ar';

  const [showBaselineOverlay, setShowBaselineOverlay] = useState<boolean>(true);
  const [isRunningSuite, setIsRunningSuite] = useState<boolean>(false);
  const [runCount, setRunCount] = useState<number>(1);
  const [hoveredAxis, setHoveredAxis] = useState<BenchmarkRadarAxis | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Re-evaluate live whenever PhysicsConfig changes or when user explicitly re-runs suite
  const result = useMemo<PhysicsBenchmarkResult>(() => {
    return runPhysicsBenchmarkSuite(config);
  }, [config, runCount]);

  const handleRunSuite = () => {
    if (isRunningSuite) return;
    setIsRunningSuite(true);
    setTimeout(() => {
      const fresh = runPhysicsBenchmarkSuite(config);
      setRunCount((c) => c + 1);
      setIsRunningSuite(false);
      onBenchmarkComplete?.(fresh);
    }, 180);
  };

  // Render D3.js Spider / Radar Chart
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const cx = RADAR_SIZE / 2;
    const cy = RADAR_SIZE / 2;
    const axes = result.axes;
    const totalAxes = axes.length;
    const angleSlice = (Math.PI * 2) / totalAxes;

    const rScale = d3.scaleLinear().domain([0, 100]).range([0, RADAR_RADIUS]);

    const pointFor = (axisIndex: number, score: number): [number, number] => {
      const angle = angleSlice * axisIndex - Math.PI / 2;
      const r = rScale(Math.max(0, Math.min(100, score)));
      return [r * Math.cos(angle), r * Math.sin(angle)];
    };

    const g = svg.append('g').attr('transform', `translate(${cx},${cy})`);

    // 1. Concentric polygonal grid rings (20, 40, 60, 80, 100)
    GRID_LEVELS.forEach((level) => {
      const ringPoints = axes.map((_, i) => pointFor(i, level));
      const ringLine = d3.line<[number, number]>().curve(d3.curveLinearClosed);
      g.append('path')
        .datum(ringPoints)
        .attr('d', ringLine)
        .attr('fill', level === 100 ? '#070f21' : 'none')
        .attr('fill-opacity', level === 100 ? 0.55 : 0)
        .attr('stroke', level === 100 ? '#334155' : '#1e293b')
        .attr('stroke-width', 1)
        .attr('stroke-dasharray', level === 100 ? 'none' : '2,3');

      // Subtle numeric ring labels along top axis
      g.append('text')
        .attr('x', 4)
        .attr('y', -rScale(level) + 3)
        .attr('fill', '#64748b')
        .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
        .attr('font-size', '9px')
        .text(`${level}`);
    });

    // 2. Radial axis spokes + vertex labels
    axes.forEach((axis, i) => {
      const [outerX, outerY] = pointFor(i, 100);
      g.append('line')
        .attr('x1', 0)
        .attr('y1', 0)
        .attr('x2', outerX)
        .attr('y2', outerY)
        .attr('stroke', '#1e293b')
        .attr('stroke-width', 1);

      const angle = angleSlice * i - Math.PI / 2;
      const labelR = RADAR_RADIUS + 26;
      const lx = labelR * Math.cos(angle);
      const ly = labelR * Math.sin(angle);

      const anchor =
        Math.abs(Math.cos(angle)) < 0.15
          ? 'middle'
          : Math.cos(angle) > 0
          ? 'start'
          : 'end';

      const labelGroup = g
        .append('g')
        .attr('transform', `translate(${lx},${ly})`)
        .style('cursor', 'pointer')
        .on('mouseenter', () => setHoveredAxis(axis))
        .on('mouseleave', () => setHoveredAxis(null));

      labelGroup
        .append('text')
        .attr('text-anchor', anchor)
        .attr('dy', '-0.25em')
        .attr('fill', '#e2e8f0')
        .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
        .attr('font-size', '10px')
        .attr('font-weight', '700')
        .text(isAr ? axis.shortLabelAr : axis.shortLabelEn);

      labelGroup
        .append('text')
        .attr('text-anchor', anchor)
        .attr('dy', '0.95em')
        .attr('fill', '#22d3ee')
        .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
        .attr('font-size', '9.5px')
        .text(axis.measuredDisplay);
    });

    const polygonGenerator = d3
      .line<[number, number]>()
      .curve(d3.curveLinearClosed);

    // 3. Optional Factory Esports Baseline Polygon (Amber dashed)
    if (showBaselineOverlay) {
      const baselineCoords = axes.map((a, i) => pointFor(i, a.baselineScore));
      g.append('path')
        .datum(baselineCoords)
        .attr('data-testid', 'd3-radar-baseline-polygon')
        .attr('d', polygonGenerator)
        .attr('fill', '#f59e0b')
        .attr('fill-opacity', 0.08)
        .attr('stroke', '#f59e0b')
        .attr('stroke-width', 1.6)
        .attr('stroke-dasharray', '5,4');
    }

    // 4. Active PhysicsConfig Polygon (Calibrated Cyan fill + stroke)
    const activeCoords = axes.map((a, i) => pointFor(i, a.score));
    g.append('path')
      .datum(activeCoords)
      .attr('data-testid', 'd3-radar-active-polygon')
      .attr('d', polygonGenerator)
      .attr('fill', '#06b6d4')
      .attr('fill-opacity', 0.22)
      .attr('stroke', '#06b6d4')
      .attr('stroke-width', 2.2);

    // 5. Interactive Vertex Data Nodes
    axes.forEach((axis, i) => {
      const [px, py] = pointFor(i, axis.score);
      g.append('circle')
        .attr('cx', px)
        .attr('cy', py)
        .attr('r', 4.2)
        .attr('fill', '#22d3ee')
        .attr('stroke', '#020617')
        .attr('stroke-width', 1.5)
        .style('cursor', 'pointer')
        .on('mouseenter', () => setHoveredAxis(axis))
        .on('mouseleave', () => setHoveredAxis(null));
    });
  }, [result, showBaselineOverlay, isAr]);

  const accelDelta = Number(
    (result.accelerationTimeSec - result.baselineAccelerationTimeSec).toFixed(3)
  );
  const turnDelta = Number((result.turnRadiusUu - result.baselineTurnRadiusUu).toFixed(1));
  const airDelta = Number(
    (result.airRollEfficiencyPct - result.baselineAirRollEfficiencyPct).toFixed(1)
  );

  return (
    <section
      data-testid="physics-benchmark-panel"
      aria-label={isAr ? 'مختبر قياس أداء الفيزياء (PhysicsBenchmark)' : 'Physics Benchmark Suite'}
      className="bg-[#050914] border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2.5 bg-cyan-950/60 border border-cyan-500/40 rounded-xl text-cyan-400 shrink-0">
            <Radar className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-slate-400 tabular-nums">
              <span className="text-cyan-400 font-bold">D3.JS RADAR BENCHMARK</span>
              <span aria-hidden="true">·</span>
              <span>DZ {config.internalDeadzone.toFixed(2)}</span>
              <span aria-hidden="true">·</span>
              <span>G {config.groundSense.toFixed(2)}x</span>
              <span aria-hidden="true">·</span>
              <span>A {config.aerialSense.toFixed(2)}x</span>
              <span aria-hidden="true">·</span>
              <span>Exp {config.curveExponent.toFixed(2)}</span>
              <span aria-hidden="true">·</span>
              <span>Run #{runCount} ({result.computeDurationMs.toFixed(2)} ms)</span>
            </div>
            <h2 className="text-sm sm:text-base font-bold text-white mt-0.5">
              {isAr
                ? 'مختبر اختبار الفيزياء والمدخلات المحاكاة (PhysicsBenchmark · D3 Radar)'
                : 'Physics Benchmark — Simulated Input Suite & D3.js Radar Chart'}
            </h2>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="physics-benchmark-toggle-baseline"
            onClick={() => setShowBaselineOverlay((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              showBaselineOverlay
                ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>
              {showBaselineOverlay
                ? isAr
                  ? 'مقارنة المرجع: مفعلة'
                  : 'Esports Baseline: On'
                : isAr
                ? 'إظهار المرجع'
                : 'Show Baseline'}
            </span>
          </button>

          <button
            type="button"
            data-testid="physics-benchmark-run-btn"
            onClick={handleRunSuite}
            disabled={isRunningSuite}
            className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {isRunningSuite ? (
              <RotateCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>
              {isRunningSuite
                ? isAr
                  ? 'جارٍ التشغيل...'
                  : 'Running Tests...'
                : isAr
                ? 'تشغيل اختبارات الفيزياء'
                : 'Run Input Benchmark'}
            </span>
          </button>
        </div>
      </div>

      {/* Main Split Stage: D3.js Radar Chart (Left 5 Cols) + Key Metrics & Simulated Input Suite Table (Right 7 Cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: D3.js Spider / Radar Chart */}
        <div className="lg:col-span-5 rounded-xl bg-[#030611] border border-slate-800 p-4 flex flex-col items-center space-y-3">
          <div className="w-full flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-3 h-0.5 bg-cyan-400" />
                <span className="text-slate-200">
                  {isAr ? 'الإعداد الحالي' : 'Active PhysicsConfig'}
                </span>
              </span>
              {showBaselineOverlay && (
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-3 h-0 border-t border-dashed border-amber-400" />
                  <span>{isAr ? 'مرجع RLCS' : 'Esports Baseline'}</span>
                </span>
              )}
            </div>
            <span className="text-cyan-300 font-bold tabular-nums">
              {result.overallIndex.toFixed(1)} / 100
            </span>
          </div>

          <svg
            ref={svgRef}
            data-testid="physics-benchmark-d3-radar"
            viewBox={`0 0 ${RADAR_SIZE} ${RADAR_SIZE}`}
            className="w-full max-w-[340px] h-auto select-none"
            role="img"
            aria-label={
              isAr
                ? 'مخطط رادار D3.js لقياسات زمن التسارع ونصف قطر الانعطاف وكفاءة الدوران الجوي'
                : 'D3.js radar chart visualizing acceleration time, turn radius, and air roll efficiency'
            }
          />

          {/* Interactive Hovered Vertex Readout */}
          <div className="w-full pt-2.5 border-t border-slate-800/80 text-[11px] font-mono tabular-nums flex items-center justify-between gap-2 min-h-[28px]">
            {hoveredAxis ? (
              <>
                <span className="text-white font-bold truncate">
                  {isAr ? hoveredAxis.labelAr : hoveredAxis.labelEn}:{' '}
                  <span className="text-cyan-300">{hoveredAxis.measuredDisplay}</span>
                </span>
                <span className="text-slate-400 shrink-0">
                  {isAr ? 'المرجع:' : 'Ref:'} {hoveredAxis.baselineDisplay} ({hoveredAxis.score.toFixed(0)}/100)
                </span>
              </>
            ) : (
              <span className="text-slate-500">
                {isAr
                  ? 'مرر المؤشر على أي محور في الرادار لفحص القياس والمقارنة المرجعية'
                  : 'Hover any radar vertex to inspect exact measured value vs Esports baseline'}
              </span>
            )}
          </div>
        </div>

        {/* Right: 3 Headline Performance Metrics + Simulated Input Tests Table */}
        <div className="lg:col-span-7 space-y-4">
          {/* 3 Primary Performance Metrics Strip (Acceleration Time, Turn Radius, Air Roll Efficiency) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono tabular-nums">
            <div
              data-testid="benchmark-metric-acceleration"
              className="rounded-xl bg-[#030611] border border-slate-800 p-3.5 space-y-1"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>{isAr ? 'زمن التسارع (0→2200)' : 'Acceleration Time'}</span>
                <Timer className="w-3.5 h-3.5 text-cyan-400" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold text-cyan-300">
                  {result.accelerationTimeSec.toFixed(3)}
                </span>
                <span className="text-xs text-slate-400">s</span>
              </div>
              <div className="text-[11px] text-slate-400">
                <span className={accelDelta <= 0 ? 'text-emerald-400' : 'text-amber-300'}>
                  {accelDelta > 0 ? '+' : ''}
                  {accelDelta.toFixed(3)}s
                </span>{' '}
                vs {result.baselineAccelerationTimeSec.toFixed(3)}s
              </div>
            </div>

            <div
              data-testid="benchmark-metric-turn-radius"
              className="rounded-xl bg-[#030611] border border-slate-800 p-3.5 space-y-1"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>{isAr ? 'نصف قطر الانعطاف' : 'Turn Radius'}</span>
                <Compass className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold text-emerald-300">
                  {result.turnRadiusUu.toFixed(0)}
                </span>
                <span className="text-xs text-slate-400">uu</span>
              </div>
              <div className="text-[11px] text-slate-400">
                <span className={turnDelta <= 0 ? 'text-emerald-400' : 'text-amber-300'}>
                  {turnDelta > 0 ? '+' : ''}
                  {turnDelta.toFixed(1)} uu
                </span>{' '}
                vs {result.baselineTurnRadiusUu.toFixed(0)} uu
              </div>
            </div>

            <div
              data-testid="benchmark-metric-air-roll"
              className="rounded-xl bg-[#030611] border border-slate-800 p-3.5 space-y-1"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>{isAr ? 'كفاءة الدوران الجوي' : 'Air Roll Efficiency'}</span>
                <Gauge className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold text-amber-300">
                  {result.airRollEfficiencyPct.toFixed(1)}
                </span>
                <span className="text-xs text-slate-400">%</span>
              </div>
              <div className="text-[11px] text-slate-400">
                <span className={airDelta >= 0 ? 'text-emerald-400' : 'text-amber-300'}>
                  {airDelta >= 0 ? '+' : ''}
                  {airDelta.toFixed(1)}%
                </span>{' '}
                · 360° in {result.airRoll360TimeMs}ms
              </div>
            </div>
          </div>

          {/* Simulated Input Test Cases Table */}
          <div className="rounded-xl bg-[#030611] border border-slate-800 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between text-xs font-mono">
              <span className="text-slate-200 font-bold">
                {isAr ? 'سجل اختبارات الإدخال المحاكاة (5 اختبارات)' : 'Simulated Input Test Breakdown (5 Tests)'}
              </span>
              <span className="text-emerald-400 flex items-center gap-1 text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isAr ? 'متزامن مع PhysicsConfig' : 'Synced to PhysicsConfig'}</span>
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-slate-800/80 text-[10px] text-slate-400 uppercase">
                    <th className="py-2 px-3.5 font-semibold">
                      {isAr ? 'الاختبار المحاكى' : 'Simulated Input Test'}
                    </th>
                    <th className="py-2 px-3 font-semibold text-right">
                      {isAr ? 'القياس' : 'Measured'}
                    </th>
                    <th className="py-2 px-3 font-semibold text-right">
                      {isAr ? 'الفارق' : 'Delta'}
                    </th>
                    <th className="py-2 px-3.5 font-semibold text-right">
                      {isAr ? 'الحالة' : 'Grade'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {result.testCases.map((tc) => (
                    <tr key={tc.id} className="hover:bg-slate-900/50 transition-colors">
                      <td className="py-2.5 px-3.5">
                        <div className="text-slate-100 font-semibold">
                          {isAr ? tc.nameAr : tc.nameEn}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">{tc.inputVector}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right text-cyan-300 font-bold whitespace-nowrap">
                        {tc.measuredValue}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right whitespace-nowrap ${
                          tc.isBetterOrEqual ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {tc.deltaDisplay}
                      </td>
                      <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                        <span
                          className={`text-[11px] font-bold ${
                            tc.status === 'OPTIMAL'
                              ? 'text-emerald-400'
                              : tc.status === 'NOMINAL'
                              ? 'text-cyan-300'
                              : 'text-amber-300'
                          }`}
                        >
                          {tc.status === 'OPTIMAL'
                            ? '● OPTIMAL'
                            : tc.status === 'NOMINAL'
                            ? '● NOMINAL'
                            : '▲ TUNE'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
