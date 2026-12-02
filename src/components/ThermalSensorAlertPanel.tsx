import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Language } from '../types/engine';
import { TreeEngineTelemetry } from '../services/treeSynchronizerEngine';
import {
  clearThermalAlertHistory,
  createInitialThermalTransitionState,
  DEFAULT_THERMAL_THRESHOLDS,
  detectThermalTransitions,
  evaluateThermalSnapshot,
  fetchSystemThermalReading,
  loadThermalAlertHistory,
  loadThermalThresholds,
  playThermalAlertTone,
  saveThermalAlertHistory,
  saveThermalThresholds,
  ThermalAlertNotification,
  ThermalSensorReading,
  ThermalSensorTarget,
  ThermalSeverity,
  ThermalThresholds,
  ThermalTransitionState,
} from '../services/thermalMonitorService';
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCircle2,
  Cpu,
  Flame,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Thermometer,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface ThermalSensorAlertPanelProps {
  language: Language;
  telemetry: TreeEngineTelemetry;
}

const POLL_INTERVAL_MS = 2000;
const MAX_SPARKLINE_SAMPLES = 30;

function buildSparklinePoints(values: number[], width: number, height: number): string {
  if (values.length === 0) return '';
  if (values.length === 1) {
    const y = height - Math.max(0, Math.min(1, (values[0] - 25) / 80)) * height;
    return `0,${y.toFixed(1)} ${width},${y.toFixed(1)}`;
  }
  const stepX = width / (values.length - 1);
  return values
    .map((val, idx) => {
      const clampedNorm = Math.max(0, Math.min(1, (val - 25) / 80)); // 25°C..105°C range
      const x = idx * stepX;
      const y = height - clampedNorm * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function getSeverityMeta(severity: ThermalSeverity, isAr: boolean) {
  if (severity === 'CRITICAL') {
    return {
      text: isAr ? '✖ حرج (سخونة مفرطة)' : '✖ Critical Overheat',
      textClass: 'text-rose-400',
      borderClass: 'border-rose-500/60',
      bgClass: 'bg-rose-950/35',
      barClass: 'bg-rose-500',
      strokeColor: '#f43f5e',
    };
  }
  if (severity === 'WARNING') {
    return {
      text: isAr ? '▲ تحذير حراري' : '▲ Thermal Warning',
      textClass: 'text-amber-300',
      borderClass: 'border-amber-500/55',
      bgClass: 'bg-amber-950/30',
      barClass: 'bg-amber-400',
      strokeColor: '#f59e0b',
    };
  }
  return {
    text: isAr ? '● آمن ومستقر' : '● Nominal',
    textClass: 'text-emerald-400',
    borderClass: 'border-slate-800',
    bgClass: 'bg-[#030611]',
    barClass: 'bg-cyan-400',
    strokeColor: '#06b6d4',
  };
}

export const ThermalSensorAlertPanel: React.FC<ThermalSensorAlertPanelProps> = ({
  language,
  telemetry,
}) => {
  const isAr = language === 'ar';

  const [thresholds, setThresholds] = useState<ThermalThresholds>(() => loadThermalThresholds());
  const [alerts, setAlerts] = useState<ThermalAlertNotification[]>(() => loadThermalAlertHistory());
  const [activeToasts, setActiveToasts] = useState<ThermalAlertNotification[]>([]);
  const [isMonitoring, setIsMonitoring] = useState<boolean>(true);
  const [showThresholdControls, setShowThresholdControls] = useState<boolean>(false);
  const [latestReading, setLatestReading] = useState<ThermalSensorReading | null>(null);
  const [cpuHistory, setCpuHistory] = useState<number[]>([]);
  const [gpuHistory, setGpuHistory] = useState<number[]>([]);
  const [manualOverrideReading, setManualOverrideReading] = useState<ThermalSensorReading | null>(null);

  const thresholdsRef = useRef<ThermalThresholds>(thresholds);
  const telemetryRef = useRef<TreeEngineTelemetry>(telemetry);
  const transitionStateRef = useRef<ThermalTransitionState>(createInitialThermalTransitionState());
  const manualOverrideRef = useRef<ThermalSensorReading | null>(manualOverrideReading);

  useEffect(() => {
    thresholdsRef.current = thresholds;
  }, [thresholds]);

  useEffect(() => {
    telemetryRef.current = telemetry;
  }, [telemetry]);

  useEffect(() => {
    manualOverrideRef.current = manualOverrideReading;
  }, [manualOverrideReading]);

  const ingestReading = (reading: ThermalSensorReading) => {
    setLatestReading(reading);
    setCpuHistory((prev) => [...prev.slice(-(MAX_SPARKLINE_SAMPLES - 1)), reading.cpuTempC]);
    setGpuHistory((prev) => [...prev.slice(-(MAX_SPARKLINE_SAMPLES - 1)), reading.gpuTempC]);

    const currentThresholds = thresholdsRef.current;
    const evaluation = evaluateThermalSnapshot(reading, currentThresholds);
    const { notifications, nextState } = detectThermalTransitions({
      reading,
      evaluation,
      prevState: transitionStateRef.current,
    });
    transitionStateRef.current = nextState;

    if (notifications.length > 0) {
      setAlerts((prev) => {
        const merged = [...notifications, ...prev].slice(0, 40);
        saveThermalAlertHistory(merged);
        return merged;
      });
      setActiveToasts((prev) => [...notifications, ...prev].slice(0, 3));

      if (currentThresholds.soundAlertEnabled) {
        const worst = notifications.find((n) => n.kind === 'CRITICAL') || notifications[0];
        if (worst) playThermalAlertTone(worst.kind);
      }
    }
  };

  // Real-time 2s thermal sensor poller
  useEffect(() => {
    if (!isMonitoring) return;
    let cancelled = false;

    const pollOnce = async () => {
      if (manualOverrideRef.current) return;
      const t = telemetryRef.current;
      const reading = await fetchSystemThermalReading({
        measuredComputeUs: t.measuredComputeUs,
        activeKeysCount: t.activeKeysCount,
        velocityUu: t.currentVelocityUu,
      });
      if (!cancelled && !manualOverrideRef.current) {
        ingestReading(reading);
      }
    };

    pollOnce();
    const intervalId = setInterval(pollOnce, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [isMonitoring]);

  // Re-evaluate active reading immediately whenever user adjusts safe thresholds
  useEffect(() => {
    if (!latestReading) return;
    const evaluation = evaluateThermalSnapshot(latestReading, thresholds);
    const { notifications, nextState } = detectThermalTransitions({
      reading: latestReading,
      evaluation,
      prevState: transitionStateRef.current,
    });
    transitionStateRef.current = nextState;
    if (notifications.length > 0) {
      setAlerts((prev) => {
        const merged = [...notifications, ...prev].slice(0, 40);
        saveThermalAlertHistory(merged);
        return merged;
      });
      setActiveToasts((prev) => [...notifications, ...prev].slice(0, 3));
    }
  }, [thresholds]);

  const effectiveReading = manualOverrideReading || latestReading;

  const evaluation = useMemo(() => {
    if (!effectiveReading) return null;
    return evaluateThermalSnapshot(effectiveReading, thresholds);
  }, [effectiveReading, thresholds]);

  const updateThresholdField = (field: keyof ThermalThresholds, value: number | boolean) => {
    setThresholds((prev) => {
      const updated = saveThermalThresholds({ ...prev, [field]: value });
      return updated;
    });
  };

  const handleResetThresholds = () => {
    const defaults = saveThermalThresholds(DEFAULT_THERMAL_THRESHOLDS);
    setThresholds(defaults);
  };

  const handleInjectThermalTest = (sensor: ThermalSensorTarget, level: 'WARNING' | 'CRITICAL') => {
    const nowMs = Date.now();
    const baseCpu = latestReading?.cpuTempC ?? 54;
    const baseGpu = latestReading?.gpuTempC ?? 50;
    const targetCpu =
      sensor === 'CPU'
        ? level === 'CRITICAL'
          ? thresholds.cpuCriticalC + 3.5
          : thresholds.cpuWarningC + 2.5
        : baseCpu;
    const targetGpu =
      sensor === 'GPU'
        ? level === 'CRITICAL'
          ? thresholds.gpuCriticalC + 3.5
          : thresholds.gpuWarningC + 2.5
        : baseGpu;

    const testReading: ThermalSensorReading = {
      timestamp: new Date(nowMs).toISOString(),
      timestampMs: nowMs,
      cpuTempC: Number(targetCpu.toFixed(1)),
      gpuTempC: Number(targetGpu.toFixed(1)),
      cpuLoadPct: sensor === 'CPU' ? (level === 'CRITICAL' ? 96 : 82) : latestReading?.cpuLoadPct ?? 24,
      gpuLoadPct: sensor === 'GPU' ? (level === 'CRITICAL' ? 98 : 84) : latestReading?.gpuLoadPct ?? 20,
      cpuModel: latestReading?.cpuModel || 'System CPU Thermal Probe',
      gpuModel: latestReading?.gpuModel || 'System GPU Thermal Probe',
      cpuSource: sensor === 'CPU' ? 'THRESHOLD_ALERT_TEST' : latestReading?.cpuSource || 'OS_THERMAL',
      gpuSource: sensor === 'GPU' ? 'THRESHOLD_ALERT_TEST' : latestReading?.gpuSource || 'OS_THERMAL',
      zones: latestReading?.zones || [],
      isTestInjection: true,
    };

    setManualOverrideReading(testReading);
    manualOverrideRef.current = testReading;
    ingestReading(testReading);
  };

  const handleResumeLiveSensors = async () => {
    setManualOverrideReading(null);
    manualOverrideRef.current = null;
    const t = telemetryRef.current;
    const fresh = await fetchSystemThermalReading({
      measuredComputeUs: t.measuredComputeUs,
      activeKeysCount: t.activeKeysCount,
      velocityUu: t.currentVelocityUu,
    });
    ingestReading(fresh);
  };

  const handleAcknowledgeAll = () => {
    setAlerts((prev) => {
      const next = prev.map((a) => ({ ...a, acknowledged: true }));
      saveThermalAlertHistory(next);
      return next;
    });
    setActiveToasts([]);
  };

  const handleDismissToast = (id: string) => {
    setActiveToasts((prev) => prev.filter((t) => t.id !== id));
    setAlerts((prev) => {
      const next = prev.map((a) => (a.id === id ? { ...a, acknowledged: true } : a));
      saveThermalAlertHistory(next);
      return next;
    });
  };

  const handleClearAlertHistory = () => {
    clearThermalAlertHistory();
    setAlerts([]);
    setActiveToasts([]);
  };

  const unacknowledgedCount = alerts.filter((a) => !a.acknowledged && a.kind !== 'RESOLVED').length;
  const cpuMeta = getSeverityMeta(evaluation?.cpu.severity || 'NORMAL', isAr);
  const gpuMeta = getSeverityMeta(evaluation?.gpu.severity || 'NORMAL', isAr);

  return (
    <section
      data-testid="thermal-sensor-alert-panel"
      aria-label={isAr ? 'مراقب حرارة النظام والتنبيهات اللحظية' : 'System Thermal Sensor & Alert Monitor'}
      className="bg-[#040714] border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`p-2.5 rounded-xl border shrink-0 ${
              evaluation?.overallSeverity === 'CRITICAL'
                ? 'bg-rose-950/70 border-rose-500/60 text-rose-400'
                : evaluation?.overallSeverity === 'WARNING'
                ? 'bg-amber-950/60 border-amber-500/50 text-amber-300'
                : 'bg-cyan-950/60 border-cyan-500/40 text-cyan-400'
            }`}
          >
            <Thermometer className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono tabular-nums">
              <span className={evaluation?.overallSeverity === 'CRITICAL' ? 'text-rose-400 font-bold' : evaluation?.overallSeverity === 'WARNING' ? 'text-amber-300 font-bold' : 'text-emerald-400 font-semibold'}>
                {evaluation?.overallSeverity === 'CRITICAL'
                  ? isAr
                    ? '✖ تنبيه حرج نشط'
                    : '✖ CRITICAL THERMAL ALERT'
                  : evaluation?.overallSeverity === 'WARNING'
                  ? isAr
                    ? '▲ تحذير حراري نشط'
                    : '▲ THERMAL WARNING ACTIVE'
                  : isAr
                  ? '● جميع المستشعرات ضمن النطاق الآمن'
                  : '● ALL THERMAL SENSORS NOMINAL'}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400">
                CPU {thresholds.cpuWarningC}°C / {thresholds.cpuCriticalC}°C
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400">
                GPU {thresholds.gpuWarningC}°C / {thresholds.gpuCriticalC}°C
              </span>
              {unacknowledgedCount > 0 && (
                <>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className="text-rose-400 font-bold">
                    {isAr ? `${unacknowledgedCount} تنبيه غير مؤكد` : `${unacknowledgedCount} unread alerts`}
                  </span>
                </>
              )}
            </div>
            <h2 className="text-sm sm:text-base font-bold text-white mt-0.5">
              {isAr
                ? 'نظام التنبيهات الحرارية اللحظي (مستشعرات المعالج CPU وكرت الشاشة GPU)'
                : 'Real-Time Thermal Sensor Monitor & Overheat Alert System (CPU / GPU)'}
            </h2>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="thermal-toggle-monitoring-btn"
            onClick={() => setIsMonitoring((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono font-semibold text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {isMonitoring ? <Pause className="w-3.5 h-3.5 text-cyan-400" /> : <Play className="w-3.5 h-3.5 text-emerald-400" />}
            <span>
              {isMonitoring
                ? isAr
                  ? 'إيقاف الرصد'
                  : 'Pause'
                : isAr
                ? 'استئناف الرصد'
                : 'Resume'}
            </span>
          </button>

          <button
            type="button"
            data-testid="thermal-sound-toggle-btn"
            onClick={() => updateThresholdField('soundAlertEnabled', !thresholds.soundAlertEnabled)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              thresholds.soundAlertEnabled
                ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-300'
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            {thresholds.soundAlertEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{isAr ? 'تنبيه صوتي' : 'Audio Chime'}</span>
          </button>

          <button
            type="button"
            data-testid="thermal-thresholds-toggle-btn"
            onClick={() => setShowThresholdControls((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              showThresholdControls
                ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                : 'bg-slate-900 border-slate-700 text-cyan-300 hover:bg-slate-800'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{isAr ? 'الحدود الآمنة' : 'Safe Thresholds'}</span>
          </button>
        </div>
      </div>

      {/* ACTIVE VISUAL OVERHEAT ALERT BANNER (Appears immediately on threshold breach) */}
      {evaluation?.hasActiveAlert && effectiveReading && (
        <div
          role="alert"
          aria-live="assertive"
          data-testid="thermal-active-alert-banner"
          className={`rounded-xl border p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
            evaluation.overallSeverity === 'CRITICAL'
              ? 'bg-rose-950/60 border-rose-500/70 text-rose-100'
              : 'bg-amber-950/50 border-amber-500/60 text-amber-100'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            {evaluation.overallSeverity === 'CRITICAL' ? (
              <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0 space-y-1">
              <div className="text-xs sm:text-sm font-bold flex flex-wrap items-center gap-2">
                <span>
                  {evaluation.overallSeverity === 'CRITICAL'
                    ? isAr
                      ? 'تحذير حرج: تجاوزت حرارة العتاد الحد الآمن الأقصى!'
                      : 'CRITICAL THERMAL BREACH: Hardware temperature exceeded critical safety limit'
                    : isAr
                    ? 'تنبيه حراري: تجاوزت حرارة المعالج أو كرت الشاشة عتبة التحذير الآمنة'
                    : 'THERMAL WARNING: CPU or GPU temperature exceeded safe operating threshold'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums">
                {evaluation.cpu.severity !== 'NORMAL' && (
                  <span className={evaluation.cpu.severity === 'CRITICAL' ? 'text-rose-300 font-bold' : 'text-amber-200 font-bold'}>
                    CPU: {evaluation.cpu.tempC.toFixed(1)}°C (+
                    {(evaluation.cpu.severity === 'CRITICAL'
                      ? evaluation.cpu.deltaOverCriticalC
                      : evaluation.cpu.deltaOverWarningC
                    ).toFixed(1)}
                    °C over{' '}
                    {evaluation.cpu.severity === 'CRITICAL'
                      ? `${evaluation.cpu.criticalC}°C critical`
                      : `${evaluation.cpu.warningC}°C safe`}
                    )
                  </span>
                )}
                {evaluation.gpu.severity !== 'NORMAL' && (
                  <span className={evaluation.gpu.severity === 'CRITICAL' ? 'text-rose-300 font-bold' : 'text-amber-200 font-bold'}>
                    GPU: {evaluation.gpu.tempC.toFixed(1)}°C (+
                    {(evaluation.gpu.severity === 'CRITICAL'
                      ? evaluation.gpu.deltaOverCriticalC
                      : evaluation.gpu.deltaOverWarningC
                    ).toFixed(1)}
                    °C over{' '}
                    {evaluation.gpu.severity === 'CRITICAL'
                      ? `${evaluation.gpu.criticalC}°C critical`
                      : `${evaluation.gpu.warningC}°C safe`}
                    )
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {manualOverrideReading && (
              <button
                type="button"
                data-testid="thermal-exit-test-btn"
                onClick={handleResumeLiveSensors}
                className="px-3 py-1.5 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-slate-700 text-xs font-mono font-semibold text-cyan-300 whitespace-nowrap cursor-pointer"
              >
                {isAr ? 'العودة للمستشعرات الحية' : 'Return to Live Sensors'}
              </button>
            )}
            <button
              type="button"
              data-testid="thermal-acknowledge-btn"
              onClick={handleAcknowledgeAll}
              className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-mono font-bold text-white whitespace-nowrap cursor-pointer"
            >
              {isAr ? 'تأكيد واستلام التنبيه' : 'Acknowledge Alert'}
            </button>
          </div>
        </div>
      )}

      {/* LIVE NOTIFICATION TOAST STREAM */}
      {activeToasts.length > 0 && (
        <div data-testid="thermal-toast-stack" className="space-y-2">
          {activeToasts.map((toast) => (
            <div
              key={toast.id}
              className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs font-mono ${
                toast.kind === 'CRITICAL'
                  ? 'bg-rose-950/45 border-rose-500/50 text-rose-200'
                  : toast.kind === 'WARNING'
                  ? 'bg-amber-950/40 border-amber-500/45 text-amber-200'
                  : 'bg-emerald-950/40 border-emerald-500/45 text-emerald-200'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {toast.kind === 'RESOLVED' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Bell className="w-4 h-4 shrink-0" />
                )}
                <span className="truncate">{isAr ? toast.messageAr : toast.messageEn}</span>
              </div>
              <button
                type="button"
                aria-label={isAr ? 'إغلاق التنبيه' : 'Dismiss notification'}
                onClick={() => handleDismissToast(toast.id)}
                className="p-1 rounded hover:bg-white/10 text-current cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* CPU & GPU REAL-TIME THERMAL SENSOR CARDS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* CPU Thermal Sensor */}
        <div
          data-testid="thermal-cpu-card"
          className={`rounded-xl border p-4 space-y-3 transition-colors ${cpuMeta.bgClass} ${cpuMeta.borderClass}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Cpu className={`w-4 h-4 shrink-0 ${cpuMeta.textClass}`} />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">
                  {isAr ? 'مستشعر حرارة المعالج (CPU Package)' : 'CPU Thermal Sensor'}
                </div>
                <div className="text-[11px] font-mono text-slate-400 truncate">
                  {effectiveReading?.cpuModel || (isAr ? 'جارٍ قراءة المستشعر...' : 'Reading sensor...')}
                </div>
              </div>
            </div>
            <span className={`text-xs font-mono font-bold shrink-0 ${cpuMeta.textClass}`}>
              {cpuMeta.text}
            </span>
          </div>

          <div className="flex items-end justify-between gap-4 font-mono tabular-nums">
            <div className="flex items-baseline gap-1.5">
              <span
                data-testid="thermal-cpu-temp"
                className={`text-3xl font-bold ${cpuMeta.textClass}`}
              >
                {effectiveReading ? effectiveReading.cpuTempC.toFixed(1) : '--.-'}
              </span>
              <span className="text-xs text-slate-400">°C</span>
            </div>

            <div className="text-right text-[11px] text-slate-400">
              <div>
                {isAr ? 'الحمل:' : 'Load:'}{' '}
                <span className="text-slate-200 font-semibold">
                  {effectiveReading ? `${effectiveReading.cpuLoadPct.toFixed(0)}%` : '--'}
                </span>
              </div>
              <div>
                {isAr ? 'الهامش الآمن:' : 'Safe Margin:'}{' '}
                <span
                  className={
                    evaluation && evaluation.cpu.headroomToWarningC <= 0
                      ? 'text-rose-400 font-bold'
                      : 'text-emerald-400 font-semibold'
                  }
                >
                  {evaluation
                    ? `${evaluation.cpu.headroomToWarningC > 0 ? '+' : ''}${evaluation.cpu.headroomToWarningC.toFixed(1)}°C`
                    : '--'}
                </span>
              </div>
            </div>
          </div>

          {/* Thermal Scale Bar (0°C - 105°C) with Safe Warning & Critical Threshold Markers */}
          <div className="space-y-1.5">
            <div className="relative h-2.5 w-full rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${cpuMeta.barClass}`}
                style={{
                  width: `${Math.min(100, Math.max(2, ((effectiveReading?.cpuTempC ?? 0) / 105) * 100))}%`,
                }}
              />
              {/* Warning Threshold Marker */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-amber-300"
                style={{ left: `${Math.min(98, (thresholds.cpuWarningC / 105) * 100)}%` }}
                title={`CPU Warning: ${thresholds.cpuWarningC}°C`}
              />
              {/* Critical Threshold Marker */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-rose-400"
                style={{ left: `${Math.min(99, (thresholds.cpuCriticalC / 105) * 100)}%` }}
                title={`CPU Critical: ${thresholds.cpuCriticalC}°C`}
              />
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 tabular-nums">
              <span>{effectiveReading?.cpuSource || 'STANDBY'}</span>
              <span>
                Warn {thresholds.cpuWarningC}°C · Crit {thresholds.cpuCriticalC}°C
              </span>
            </div>
          </div>

          {/* 30-Sample Deterministic Trend Sparkline */}
          <div className="h-10 w-full rounded-lg bg-[#02050f] border border-slate-800/80 px-2 py-1">
            <svg viewBox="0 0 260 32" className="w-full h-full overflow-visible" preserveAspectRatio="none">
              <line
                x1="0"
                x2="260"
                y1={32 - Math.max(0, Math.min(1, (thresholds.cpuWarningC - 25) / 80)) * 32}
                y2={32 - Math.max(0, Math.min(1, (thresholds.cpuWarningC - 25) / 80)) * 32}
                stroke="#f59e0b"
                strokeOpacity="0.45"
                strokeDasharray="3,3"
                strokeWidth="1"
              />
              {cpuHistory.length > 0 && (
                <polyline
                  fill="none"
                  stroke={cpuMeta.strokeColor}
                  strokeWidth="2"
                  points={buildSparklinePoints(cpuHistory, 260, 32)}
                />
              )}
            </svg>
          </div>
        </div>

        {/* GPU Thermal Sensor */}
        <div
          data-testid="thermal-gpu-card"
          className={`rounded-xl border p-4 space-y-3 transition-colors ${gpuMeta.bgClass} ${gpuMeta.borderClass}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Flame className={`w-4 h-4 shrink-0 ${gpuMeta.textClass}`} />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">
                  {isAr ? 'مستشعر حرارة كرت الشاشة (GPU Core)' : 'GPU Thermal Sensor'}
                </div>
                <div className="text-[11px] font-mono text-slate-400 truncate">
                  {effectiveReading?.gpuModel || (isAr ? 'جارٍ قراءة المستشعر...' : 'Reading sensor...')}
                </div>
              </div>
            </div>
            <span className={`text-xs font-mono font-bold shrink-0 ${gpuMeta.textClass}`}>
              {gpuMeta.text}
            </span>
          </div>

          <div className="flex items-end justify-between gap-4 font-mono tabular-nums">
            <div className="flex items-baseline gap-1.5">
              <span
                data-testid="thermal-gpu-temp"
                className={`text-3xl font-bold ${gpuMeta.textClass}`}
              >
                {effectiveReading ? effectiveReading.gpuTempC.toFixed(1) : '--.-'}
              </span>
              <span className="text-xs text-slate-400">°C</span>
            </div>

            <div className="text-right text-[11px] text-slate-400">
              <div>
                {isAr ? 'الحمل:' : 'Load:'}{' '}
                <span className="text-slate-200 font-semibold">
                  {effectiveReading ? `${effectiveReading.gpuLoadPct.toFixed(0)}%` : '--'}
                </span>
              </div>
              <div>
                {isAr ? 'الهامش الآمن:' : 'Safe Margin:'}{' '}
                <span
                  className={
                    evaluation && evaluation.gpu.headroomToWarningC <= 0
                      ? 'text-rose-400 font-bold'
                      : 'text-emerald-400 font-semibold'
                  }
                >
                  {evaluation
                    ? `${evaluation.gpu.headroomToWarningC > 0 ? '+' : ''}${evaluation.gpu.headroomToWarningC.toFixed(1)}°C`
                    : '--'}
                </span>
              </div>
            </div>
          </div>

          {/* Thermal Scale Bar (0°C - 105°C) with Safe Warning & Critical Threshold Markers */}
          <div className="space-y-1.5">
            <div className="relative h-2.5 w-full rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${gpuMeta.barClass}`}
                style={{
                  width: `${Math.min(100, Math.max(2, ((effectiveReading?.gpuTempC ?? 0) / 105) * 100))}%`,
                }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-amber-300"
                style={{ left: `${Math.min(98, (thresholds.gpuWarningC / 105) * 100)}%` }}
                title={`GPU Warning: ${thresholds.gpuWarningC}°C`}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-rose-400"
                style={{ left: `${Math.min(99, (thresholds.gpuCriticalC / 105) * 100)}%` }}
                title={`GPU Critical: ${thresholds.gpuCriticalC}°C`}
              />
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 tabular-nums">
              <span>{effectiveReading?.gpuSource || 'STANDBY'}</span>
              <span>
                Warn {thresholds.gpuWarningC}°C · Crit {thresholds.gpuCriticalC}°C
              </span>
            </div>
          </div>

          {/* 30-Sample Deterministic Trend Sparkline */}
          <div className="h-10 w-full rounded-lg bg-[#02050f] border border-slate-800/80 px-2 py-1">
            <svg viewBox="0 0 260 32" className="w-full h-full overflow-visible" preserveAspectRatio="none">
              <line
                x1="0"
                x2="260"
                y1={32 - Math.max(0, Math.min(1, (thresholds.gpuWarningC - 25) / 80)) * 32}
                y2={32 - Math.max(0, Math.min(1, (thresholds.gpuWarningC - 25) / 80)) * 32}
                stroke="#f59e0b"
                strokeOpacity="0.45"
                strokeDasharray="3,3"
                strokeWidth="1"
              />
              {gpuHistory.length > 0 && (
                <polyline
                  fill="none"
                  stroke={gpuMeta.strokeColor}
                  strokeWidth="2"
                  points={buildSparklinePoints(gpuHistory, 260, 32)}
                />
              )}
            </svg>
          </div>
        </div>
      </div>

      {/* CONFIGURABLE SAFE THRESHOLDS PANEL */}
      {showThresholdControls && (
        <div
          data-testid="thermal-thresholds-panel"
          className="rounded-xl bg-[#030611] border border-slate-800 p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
            <span className="text-xs font-bold text-white">
              {isAr ? 'ضبط الحدود الحرارية الآمنة للمعالج وكرت الشاشة' : 'Safe Thermal Threshold Configuration'}
            </span>
            <button
              type="button"
              onClick={handleResetThresholds}
              className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono text-slate-300 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{isAr ? 'استعادة الافتراضي' : 'Reset Defaults'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono tabular-nums text-xs">
            <label className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">CPU Warning</span>
                <span className="text-amber-300 font-bold">{thresholds.cpuWarningC}°C</span>
              </div>
              <input
                type="range"
                min={50}
                max={92}
                value={thresholds.cpuWarningC}
                onChange={(e) => updateThresholdField('cpuWarningC', Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </label>

            <label className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">CPU Critical</span>
                <span className="text-rose-400 font-bold">{thresholds.cpuCriticalC}°C</span>
              </div>
              <input
                type="range"
                min={Math.max(55, thresholds.cpuWarningC + 3)}
                max={100}
                value={thresholds.cpuCriticalC}
                onChange={(e) => updateThresholdField('cpuCriticalC', Number(e.target.value))}
                className="w-full accent-rose-500 cursor-pointer"
              />
            </label>

            <label className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">GPU Warning</span>
                <span className="text-amber-300 font-bold">{thresholds.gpuWarningC}°C</span>
              </div>
              <input
                type="range"
                min={50}
                max={92}
                value={thresholds.gpuWarningC}
                onChange={(e) => updateThresholdField('gpuWarningC', Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </label>

            <label className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">GPU Critical</span>
                <span className="text-rose-400 font-bold">{thresholds.gpuCriticalC}°C</span>
              </div>
              <input
                type="range"
                min={Math.max(55, thresholds.gpuWarningC + 3)}
                max={100}
                value={thresholds.gpuCriticalC}
                onChange={(e) => updateThresholdField('gpuCriticalC', Number(e.target.value))}
                className="w-full accent-rose-500 cursor-pointer"
              />
            </label>
          </div>
        </div>
      )}

      {/* ALERT VERIFICATION TOOLBAR & REAL-TIME NOTIFICATION FEED */}
      <div className="border-t border-slate-800 pt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
            <Bell className="w-3.5 h-3.5 text-cyan-400" />
            <span className="font-bold">
              {isAr ? 'سجل التنبيهات الحرارية الفوري' : 'Real-Time Thermal Notification Feed'}
            </span>
            <span className="text-slate-500 tabular-nums">({alerts.length})</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
            <button
              type="button"
              data-testid="thermal-test-cpu-warn-btn"
              onClick={() => handleInjectThermalTest('CPU', 'WARNING')}
              className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-amber-950/60 border border-amber-500/35 text-amber-300 cursor-pointer"
            >
              {isAr ? 'اختبار تحذير CPU' : 'Test CPU Warn'}
            </button>
            <button
              type="button"
              data-testid="thermal-test-gpu-crit-btn"
              onClick={() => handleInjectThermalTest('GPU', 'CRITICAL')}
              className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-rose-950/60 border border-rose-500/40 text-rose-300 cursor-pointer"
            >
              {isAr ? 'اختبار حرج GPU' : 'Test GPU Critical'}
            </button>
            {manualOverrideReading && (
              <button
                type="button"
                onClick={handleResumeLiveSensors}
                className="px-2.5 py-1 rounded-md bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-500/40 text-cyan-300 cursor-pointer"
              >
                {isAr ? 'مستشعرات حية' : 'Live Sensors'}
              </button>
            )}
            {alerts.length > 0 && (
              <button
                type="button"
                data-testid="thermal-clear-alerts-btn"
                onClick={handleClearAlertHistory}
                className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-slate-200 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>{isAr ? 'مسح السجل' : 'Clear'}</span>
              </button>
            )}
          </div>
        </div>

        {alerts.length === 0 ? (
          <div className="rounded-lg bg-[#030611] border border-slate-800/80 px-3.5 py-3 text-xs font-mono text-slate-400 flex items-center gap-2">
            <BellOff className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>
              {isAr
                ? 'لا توجد تجاوزات حرارية مسجلة. سيظهر التنبيه فوراً إذا تجاوزت حرارة CPU أو GPU الحدود الآمنة.'
                : 'No thermal threshold breaches recorded. Alerts trigger automatically when CPU or GPU exceeds safe limits.'}
            </span>
          </div>
        ) : (
          <div className="max-h-40 overflow-y-auto divide-y divide-slate-800/80 rounded-lg bg-[#030611] border border-slate-800/90 font-mono text-xs tabular-nums">
            {alerts.slice(0, 12).map((item) => (
              <div
                key={item.id}
                className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`font-bold shrink-0 ${
                      item.kind === 'CRITICAL'
                        ? 'text-rose-400'
                        : item.kind === 'WARNING'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {item.kind === 'CRITICAL'
                      ? '✖ CRIT'
                      : item.kind === 'WARNING'
                      ? '▲ WARN'
                      : '● OK'}
                  </span>
                  <span className="text-slate-200 truncate">
                    {isAr ? item.messageAr : item.messageEn}
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 shrink-0">
                  {new Date(item.timestampMs).toLocaleTimeString()} · {item.source}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
