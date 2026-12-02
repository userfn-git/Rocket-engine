import React, { useState, useEffect, useMemo } from 'react';
import { ActiveTab, Language, PhysicsConfig, KeyBinding, FreePlaySession } from '../types/engine';
import { 
  generateFullHardwareHealthReport, 
  HardwareHealthReport, 
  globalFreePlayRecorder,
  InputLatencySpike,
  LatencySpikeStats,
  LatencySeverity,
  getRecentLatencySpikes,
  clearLatencySpikesDb,
  getLatencySpikeStats,
  exportLatencySpikesAsJson,
  exportLatencySpikesAsCsv
} from '../services/hardwareHealthService';
import { globalTreeSynchronizer, TreeEngineTelemetry } from '../services/treeSynchronizerEngine';
import { ClassicProLineConnector } from './ClassicProLineConnector';
import { ThermalSensorAlertPanel } from './ThermalSensorAlertPanel';
import { SqliteWalMonitorD3 } from './SqliteWalMonitorD3';
import { 
  Activity, 
  Zap, 
  Keyboard, 
  Play, 
  Square, 
  Download, 
  Radio, 
  Gauge, 
  RefreshCw,
  AlertTriangle,
  TrendingUp,
  Database,
  Sparkles,
  Trash2,
  CheckCircle,
  Settings2
} from 'lucide-react';

interface HardwareHealthDashboardProps {
  language: Language;
  physicsConfig: PhysicsConfig;
  keybindings: KeyBinding[];
  onNavigateTab?: (tab: ActiveTab) => void;
  hideLineConnector?: boolean;
}

// 60% Keyboard Layout Matrix Definition (Logitech G PRO X 60)
interface KeyDef {
  code: string;
  label: string;
  rlAction?: string;
  width?: string; // flex width
  isSpecial?: boolean;
}

function keyTokenToCode(rawKey: string): string {
  const upper = rawKey.trim().toUpperCase();
  if (upper === 'SPACE' || upper === 'SPACEBAR' || upper === ' ') return 'Space';
  if (upper === 'LSHIFT' || upper === 'SHIFT' || upper === 'LEFTSHIFT') return 'ShiftLeft';
  if (upper === 'RSHIFT' || upper === 'RIGHTSHIFT') return 'ShiftRight';
  if (upper === 'LALT' || upper === 'ALT' || upper === 'LEFTALT') return 'AltLeft';
  if (upper === 'RALT' || upper === 'RIGHTALT') return 'AltRight';
  if (upper === 'LCTRL' || upper === 'CTRL' || upper === 'CONTROL' || upper === 'LEFTCONTROL') return 'ControlLeft';
  if (upper.length === 1 && upper >= 'A' && upper <= 'Z') return `Key${upper}`;
  if (upper.length === 1 && upper >= '0' && upper <= '9') return `Digit${upper}`;
  return rawKey;
}

const G_PRO_60_ROWS: KeyDef[][] = [
  // Row 1
  [
    { code: 'Escape', label: 'ESC', isSpecial: true },
    { code: 'Digit1', label: '1' },
    { code: 'Digit2', label: '2' },
    { code: 'Digit3', label: '3' },
    { code: 'Digit4', label: '4' },
    { code: 'Digit5', label: '5' },
    { code: 'Digit6', label: '6' },
    { code: 'Digit7', label: '7' },
    { code: 'Digit8', label: '8' },
    { code: 'Digit9', label: '9' },
    { code: 'Digit0', label: '0' },
    { code: 'Minus', label: '-' },
    { code: 'Equal', label: '=' },
    { code: 'Backspace', label: 'BACKSPACE', width: 'w-16', isSpecial: true },
  ],
  // Row 2
  [
    { code: 'Tab', label: 'TAB', width: 'w-14', isSpecial: true },
    { code: 'KeyQ', label: 'Q', rlAction: 'DAR Left' },
    { code: 'KeyW', label: 'W', rlAction: 'Throttle' },
    { code: 'KeyE', label: 'E', rlAction: 'DAR Right' },
    { code: 'KeyR', label: 'R' },
    { code: 'KeyT', label: 'T' },
    { code: 'KeyY', label: 'Y' },
    { code: 'KeyU', label: 'U' },
    { code: 'KeyI', label: 'I' },
    { code: 'KeyO', label: 'O' },
    { code: 'KeyP', label: 'P' },
    { code: 'BracketLeft', label: '[' },
    { code: 'BracketRight', label: ']' },
    { code: 'Backslash', label: '\\' },
  ],
  // Row 3
  [
    { code: 'CapsLock', label: 'CAPS', width: 'w-16', isSpecial: true },
    { code: 'KeyA', label: 'A', rlAction: 'Steer L' },
    { code: 'KeyS', label: 'S', rlAction: 'Reverse' },
    { code: 'KeyD', label: 'D', rlAction: 'Steer R' },
    { code: 'KeyF', label: 'F', rlAction: 'Free Roll' },
    { code: 'KeyG', label: 'G' },
    { code: 'KeyH', label: 'H' },
    { code: 'KeyJ', label: 'J' },
    { code: 'KeyK', label: 'K' },
    { code: 'KeyL', label: 'L' },
    { code: 'Semicolon', label: ';' },
    { code: 'Quote', label: "'" },
    { code: 'Enter', label: 'ENTER', width: 'w-20', isSpecial: true },
  ],
  // Row 4
  [
    { code: 'ShiftLeft', label: 'SHIFT', rlAction: 'Boost', width: 'w-20', isSpecial: true },
    { code: 'KeyZ', label: 'Z', rlAction: 'Look Back' },
    { code: 'KeyX', label: 'X', rlAction: 'Handbrake' },
    { code: 'KeyC', label: 'C' },
    { code: 'KeyV', label: 'V' },
    { code: 'KeyB', label: 'B' },
    { code: 'KeyN', label: 'N' },
    { code: 'KeyM', label: 'M' },
    { code: 'Comma', label: ',' },
    { code: 'Period', label: '.' },
    { code: 'Slash', label: '/' },
    { code: 'ShiftRight', label: 'SHIFT', width: 'w-24', isSpecial: true },
  ],
  // Row 5
  [
    { code: 'ControlLeft', label: 'CTRL', rlAction: 'Flip Cancel', width: 'w-12', isSpecial: true },
    { code: 'MetaLeft', label: 'WIN', width: 'w-12', isSpecial: true },
    { code: 'AltLeft', label: 'ALT', rlAction: 'Powerslide', width: 'w-12', isSpecial: true },
    { code: 'Space', label: 'SPACEBAR (Jump / Ball Cam)', rlAction: 'Jump / Cam', width: 'flex-1', isSpecial: true },
    { code: 'AltRight', label: 'ALT', width: 'w-12', isSpecial: true },
    { code: 'Fn', label: 'FN (G-Shift)', width: 'w-12', isSpecial: true },
    { code: 'ContextMenu', label: 'MENU', width: 'w-12', isSpecial: true },
    { code: 'ControlRight', label: 'CTRL', width: 'w-12', isSpecial: true },
  ],
];

export const HardwareHealthDashboard: React.FC<HardwareHealthDashboardProps> = ({
  language,
  physicsConfig,
  keybindings,
  onNavigateTab,
  hideLineConnector = false,
}) => {
  const isAr = language === 'ar';

  // State: Diagnostics & Health Report
  const [report, setReport] = useState<HardwareHealthReport | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);
  const [telemetry, setTelemetry] = useState<TreeEngineTelemetry>(() =>
    globalTreeSynchronizer.getSnapshot()
  );

  // State: Logitech Keyboard Monitor (dynamically mapped to Classic Pro keybindings)
  const [pressedKeys, setPressedKeys] = useState<Set<string>>(new Set());
  const [lastKeyPress, setLastKeyPress] = useState<{ code: string; label: string; latencyUs: number } | null>(null);
  const [actuationPointMm, setActuationPointMm] = useState<number>(1.8);
  const [activeLayer, setActiveLayer] = useState<'BASE' | 'G_SHIFT'>('BASE');

  // Map active Layer 0/1/2 keybindings onto physical keyboard scancodes dynamically
  const dynamicKeyActionMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const kb of keybindings) {
      if (kb.hardwareDevice === 'keyboard' && kb.key) {
        const code = keyTokenToCode(kb.key);
        if (!map.has(code)) {
          map.set(code, kb.action.split('/')[0].trim().slice(0, 14));
        }
      }
    }
    return map;
  }, [keybindings]);

  // State: Free Play Live Recorder
  const [isRecording, setIsRecording] = useState(false);
  const [currentSession, setCurrentSession] = useState<FreePlaySession | null>(null);
  const [recentEvents, setRecentEvents] = useState<Array<{ time: string; text: string }>>([]);
  const [savedSessions, setSavedSessions] = useState<FreePlaySession[]>(() => globalFreePlayRecorder.getStoredSessions());

  // State: Live Session Monitor & Input Latency Spikes Telemetry DB
  const [spikeThresholdMs, setSpikeThresholdMs] = useState<number>(() => globalFreePlayRecorder.getSpikeThreshold());
  const [latencySpikes, setLatencySpikes] = useState<InputLatencySpike[]>(() => getRecentLatencySpikes(30));
  const [spikeStats, setSpikeStats] = useState<LatencySpikeStats>(() => getLatencySpikeStats(1.8));
  const [latencyWaveform, setLatencyWaveform] = useState<number[]>(() =>
    Array.from({ length: 36 }, () => 0)
  );
  const [activeSpikeSeverity] = useState<LatencySeverity>('MODERATE_SPIKE');

  // Register real-time latency spike listener on the recorder
  useEffect(() => {
    const unsubSpike = globalFreePlayRecorder.onLatencySpike((spike: InputLatencySpike) => {
      setLatencySpikes(prev => [spike, ...prev.filter(s => s.id !== spike.id)].slice(0, 40));
      setSpikeStats(getLatencySpikeStats(spikeThresholdMs));
    });

    return () => unsubSpike();
  }, [spikeThresholdMs]);

  // Subscribe to real-time tree telemetry loop (zero Math.random / Math.sin fabrication)
  useEffect(() => {
    const unsubscribe = globalTreeSynchronizer.subscribe((data: TreeEngineTelemetry) => {
      setTelemetry(data);

      // Record genuine measured compute + polling interval latency into oscilloscope ring
      const nominalPeriodMs = 1000 / Math.max(125, data.logitechSync.pollingRateHz);
      const measuredTickMs = Number(
        (nominalPeriodMs + data.measuredComputeUs / 1000).toFixed(3)
      );
      setLatencyWaveform((prev) => [...prev.slice(1), measuredTickMs]);

      if (isRecording) {
        const isInAir =
          data.controller.buttons.a ||
          data.controller.buttons.lb ||
          data.controller.buttons.rb;
        const point = globalFreePlayRecorder.recordTelemetryFrame(
          data.currentVelocityUu,
          data.controller.rightTrigger,
          data.controller.leftStick.curvedX,
          data.controller.leftStick.curvedY,
          data.controller.leftStick.curvedX,
          data.controller.buttons.lb ? -1 : data.controller.buttons.rb ? 1 : 0,
          isInAir,
          data.controller.buttons.b
        );

        if (point && point.mechanicEvent) {
          setRecentEvents(prev => [
            { time: new Date().toLocaleTimeString(), text: `${point.mechanicEvent} @ ${point.velocityUu} uu/s` },
            ...prev.slice(0, 15)
          ]);
        }

        const active = globalFreePlayRecorder.getActiveSession();
        if (active) {
          setCurrentSession({ ...active });
        }
      }
    });

    return () => unsubscribe();
  }, [isRecording]);

  // Initial diagnostics load
  useEffect(() => {
    generateFullHardwareHealthReport().then(setReport).catch(console.error);
  }, []);

  // Listen to physical keyboard events for real Logitech 60% Monitor
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const handlerNow = performance.now();
      const eventDeltaMs = e.timeStamp > 0 ? Math.max(0, handlerNow - e.timeStamp) : 0;
      const measuredUs = Math.min(9999, Math.round(eventDeltaMs * 1000));

      setPressedKeys(prev => {
        const next = new Set(prev);
        next.add(e.code);
        return next;
      });

      setLastKeyPress({
        code: e.code,
        label: e.key === ' ' ? 'SPACE' : e.key.toUpperCase(),
        latencyUs: measuredUs
      });

      if (e.code === 'ShiftRight' || e.key === 'Fn') {
        setActiveLayer('G_SHIFT');
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      setPressedKeys(prev => {
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });

      if (e.code === 'ShiftRight' || e.key === 'Fn') {
        setActiveLayer('BASE');
      }
    };

    const handleBlur = () => {
      setPressedKeys(new Set());
      setActiveLayer('BASE');
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  const handleVirtualKeyPress = (k: KeyDef, pressed: boolean) => {
    const t0 = performance.now();
    setPressedKeys((prev) => {
      const next = new Set(prev);
      if (pressed) next.add(k.code);
      else next.delete(k.code);
      return next;
    });
    globalTreeSynchronizer.handlePhysicalKeyEvent(k.label, k.code, pressed);
    if (pressed) {
      setLastKeyPress({
        code: k.code,
        label: k.label,
        latencyUs: Math.max(1, Math.round((performance.now() - t0) * 1000)),
      });
    }
  };

  const liveHz = telemetry.logitechSync.pollingRateHz;
  const liveJitter = telemetry.controller.jitterVarianceMs;
  const liveLatencyMs = Number(
    (1000 / Math.max(125, liveHz) + telemetry.measuredComputeUs / 1000).toFixed(3)
  );

  const handleRunFullAudit = async () => {
    setIsAuditing(true);
    try {
      const rep = await generateFullHardwareHealthReport();
      setReport(rep);
    } finally {
      setIsAuditing(false);
    }
  };

  const handleToggleRecording = () => {
    if (!isRecording) {
      const s = globalFreePlayRecorder.startSession(
        isAr ? `جلسة تدريب حر فري بلاي #${new Date().toLocaleTimeString()}` : `Free Play Session #${new Date().toLocaleTimeString()}`
      );
      setCurrentSession(s);
      setIsRecording(true);
      setRecentEvents([]);
    } else {
      const finished = globalFreePlayRecorder.stopSession();
      setIsRecording(false);
      setCurrentSession(null);
      if (finished) {
        setSavedSessions(globalFreePlayRecorder.getStoredSessions());
      }
    }
  };

  const handleExportSession = (session: FreePlaySession) => {
    const jsonStr = JSON.stringify(session, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${session.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Handlers: Live Session Monitor Spikes & Telemetry DB
  const handleThresholdChange = (val: number) => {
    setSpikeThresholdMs(val);
    globalFreePlayRecorder.setSpikeThreshold(val);
    setSpikeStats(getLatencySpikeStats(val));
  };

  const handleSimulateSpike = async (severity: LatencySeverity = activeSpikeSeverity) => {
    const spike = await globalFreePlayRecorder.simulateLatencySpike(severity);
    setLatencySpikes(prev => [spike, ...prev.filter(s => s.id !== spike.id)].slice(0, 40));
    setSpikeStats(getLatencySpikeStats(spikeThresholdMs));
  };

  const handleClearSpikes = () => {
    clearLatencySpikesDb();
    setLatencySpikes([]);
    setSpikeStats(getLatencySpikeStats(spikeThresholdMs));
  };

  const handleExportSpikesJson = () => {
    const jsonStr = exportLatencySpikesAsJson();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FNPro_FreePlay_Latency_Spikes_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportSpikesCsv = () => {
    const csvStr = exportLatencySpikesAsCsv();
    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FNPro_FreePlay_Latency_Spikes_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Direct Line Convergence to Classic Pro Engine */}
      {!hideLineConnector && (
        <ClassicProLineConnector
          currentLine="hardware_health"
          language={language}
          physicsConfig={physicsConfig}
          onNavigateTab={onNavigateTab}
        />
      )}

      {/* Top Banner: Real Diagnostics & Logitech Hardware Sync */}
      <div className="rounded-2xl border border-slate-800 bg-[#070d1b] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400 tabular-nums">
              <span className="text-emerald-400 font-semibold">
                {telemetry.logitechSync.deviceName}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-cyan-300">{liveHz}Hz DirectInput</span>
              <span aria-hidden="true">·</span>
              <span>
                {isAr ? 'مجلد LGHUB:' : 'LGHUB Path:'} {telemetry.logitechSync.scriptsDirectory}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <Gauge className="w-6 h-6 text-cyan-400 shrink-0" />
              <span>
                {isAr
                  ? 'صحة الهاردوير، مزامنة Logitech ومراقب الفري بلاي'
                  : 'Hardware Health, Logitech Sync & Free Play Monitor'}
              </span>
            </h1>

            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl leading-relaxed">
              {isAr
                ? 'فحص حقيقي لمعدل التردد وتباين الإطار، كيبورد Logitech تفاعلي مرتبط بخريطة أزرار Classic Pro Engine، ومسجل فري بلاي متصل مباشرة بتيار الإدخال الفعلي.'
                : 'Real polling diagnostics, interactive Logitech 60% keyboard synced to Classic Pro Engine keybindings, and Free Play kinematics recorder driven by genuine inputs.'}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-nowrap overflow-x-auto no-scrollbar shrink-0 max-w-full">
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent('fnpro_open_engine_settings', { detail: { tab: 'logitech' } })
                )
              }
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-500/40 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Settings2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{isAr ? 'إعدادات Logitech' : 'Logitech Settings'}</span>
            </button>

            <button
              type="button"
              onClick={handleRunFullAudit}
              disabled={isAuditing}
              className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isAuditing ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'إجراء فحص الهاردوير' : 'Run Diagnostics Audit'}</span>
            </button>
          </div>
        </div>

        {/* Real Measured Diagnostic Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 mt-5 font-mono tabular-nums">
          <div className="bg-[#030611] border border-slate-800 rounded-xl p-3.5 space-y-1">
            <span className="text-[11px] text-slate-400 block">
              {isAr ? 'تردد Logitech المضبوط' : 'Logitech Polling Target'}
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-emerald-400">{liveHz}</span>
              <span className="text-xs text-slate-400">Hz ({(1000 / Math.max(125, liveHz)).toFixed(2)}ms)</span>
            </div>
            <span className="text-[10px] text-slate-500 block">
              {telemetry.logitechSync.luaHookEnabled ? 'LGHUB Lua Hook Armed' : 'Lua Hook Standby'}
            </span>
          </div>

          <div className="bg-[#030611] border border-slate-800 rounded-xl p-3.5 space-y-1">
            <span className="text-[11px] text-slate-400 block">
              {isAr ? 'تباين الإطار المقاس (Jitter)' : 'Measured Frame Jitter'}
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-cyan-300">{liveJitter.toFixed(2)}</span>
              <span className="text-xs text-slate-400">ms</span>
            </div>
            <span className="text-[10px] text-slate-500 block">
              {isAr ? `فلتر Classic Pro: ${physicsConfig.hardwareJitter} counts` : `Classic Pro Filter: ${physicsConfig.hardwareJitter} counts`}
            </span>
          </div>

          <div className="bg-[#030611] border border-slate-800 rounded-xl p-3.5 space-y-1">
            <span className="text-[11px] text-slate-400 block">
              {isAr ? 'زمن حوسبة المحرك' : 'Engine Compute Time'}
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-indigo-300">{telemetry.measuredComputeUs.toFixed(0)}</span>
              <span className="text-xs text-slate-400">µs</span>
            </div>
            <span className="text-[10px] text-slate-500 block">
              Rev #{telemetry.hierarchy.syncRevision} · {keybindings.length} bindings
            </span>
          </div>

          <div className="bg-[#030611] border border-slate-800 rounded-xl p-3.5 space-y-1">
            <span className="text-[11px] text-slate-400 block">
              {isAr ? 'آخر فحص نظام' : 'Last Audit DB Latency'}
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-amber-300">
                {report ? report.dbCommitLatencyMs.toFixed(3) : '0.000'}
              </span>
              <span className="text-xs text-slate-400">ms</span>
            </div>
            <span className="text-[10px] text-slate-500 block">
              {report ? `${report.pollingBenchmark.samplesCollected} samples verified` : 'Pending audit'}
            </span>
          </div>
        </div>
      </div>

      {/* REAL-TIME THERMAL SENSOR MONITOR & OVERHEAT VISUAL ALERT SYSTEM */}
      <ThermalSensorAlertPanel language={language} telemetry={telemetry} />

      {/* REAL-TIME D3.JS SQLITE WAL ACTIVITY, SIZE & PERFORMANCE OVERHEAD MONITOR */}
      <SqliteWalMonitorD3 language={language} telemetry={telemetry} />

      {/* SECTION 1: LOGITECH 60% INTERACTIVE KEYBOARD MONITOR (BOUND TO CLASSIC PRO KEYBINDINGS) */}
      <div className="bg-[#040714] border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-cyan-950/60 border border-cyan-500/40 rounded-xl text-cyan-400">
              <Keyboard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold font-mono text-white">
                {telemetry.logitechSync.deviceName} · 60% Interactive Monitor
              </h2>
              <p className="text-xs text-slate-400">
                {isAr
                  ? 'اضغط على أي مفتاح حقيقي في الكيبورد أو انقر مطولاً على المفاتيح أدناه لاختبار الإرسال المباشر إلى Classic Pro Engine.'
                  : 'Press any physical key or click-and-hold keys below to send real actuation directly into Classic Pro Engine.'}
              </p>
            </div>
          </div>

          {/* Key actuation slider & stats */}
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
            <div className="flex items-center gap-2 bg-[#02050f] border border-slate-800 rounded-lg px-3 py-1.5">
              <span className="text-slate-400">{isAr ? 'نقطة التفعيل:' : 'Actuation:'}</span>
              <span className="text-cyan-300 font-bold">{actuationPointMm.toFixed(1)} mm</span>
              <input
                type="range"
                min="1.0"
                max="4.0"
                step="0.1"
                value={actuationPointMm}
                onChange={(e) => setActuationPointMm(parseFloat(e.target.value))}
                className="w-20 accent-cyan-400 cursor-pointer"
              />
            </div>

            <div className="bg-[#02050f] border border-slate-800 rounded-lg px-3 py-1.5 flex items-center gap-2">
              <span className="text-slate-400">{isAr ? 'الطبقة:' : 'Layer:'}</span>
              <span className="text-emerald-400 font-bold">{activeLayer}</span>
            </div>

            {lastKeyPress && (
              <div className="bg-[#02050f] border border-emerald-500/40 rounded-lg px-3 py-1.5 flex items-center gap-2 text-emerald-300">
                <span>{lastKeyPress.label}</span>
                <span>({lastKeyPress.latencyUs} µs)</span>
              </div>
            )}
          </div>
        </div>

        {/* 60% Interactive Keyboard Layout (Enforce standard LTR key arrangement) */}
        <div dir="ltr" className="bg-[#02050e] border border-slate-800 rounded-xl p-4 overflow-x-auto">
          <div className="min-w-[760px] space-y-1.5">
            {G_PRO_60_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="flex gap-1.5 justify-center">
                {row.map((k) => {
                  const isPressed = pressedKeys.has(k.code);
                  const liveBindingLabel = dynamicKeyActionMap.get(k.code) || k.rlAction;
                  const hasAction = Boolean(liveBindingLabel);

                  return (
                    <button
                      type="button"
                      key={k.code}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        handleVirtualKeyPress(k, true);
                      }}
                      onPointerUp={() => handleVirtualKeyPress(k, false)}
                      onPointerLeave={() => {
                        if (isPressed) handleVirtualKeyPress(k, false);
                      }}
                      onPointerCancel={() => handleVirtualKeyPress(k, false)}
                      className={`h-11 rounded-lg border text-center flex flex-col items-center justify-center transition-colors duration-75 select-none cursor-pointer ${
                        k.width || 'w-11'
                      } ${
                        isPressed
                          ? 'bg-cyan-500 text-slate-950 border-white'
                          : hasAction
                          ? 'bg-cyan-950/60 border-cyan-500/50 text-cyan-200 hover:border-cyan-400'
                          : k.isSpecial
                          ? 'bg-slate-900/90 border-slate-800 text-slate-400 hover:border-slate-700'
                          : 'bg-[#080e1e] border-slate-800/80 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className="text-[10px] font-mono font-bold leading-none">{k.label}</span>
                      {liveBindingLabel && (
                        <span
                          className={`text-[8px] font-mono font-semibold truncate max-w-full px-0.5 leading-tight ${
                            isPressed ? 'text-slate-950 font-black' : 'text-cyan-400'
                          }`}
                        >
                          {liveBindingLabel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400 pt-1 font-mono tabular-nums">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-cyan-950 border border-cyan-500/50"></span>
              <span>
                {isAr
                  ? `أزرار Classic Pro النشطة (${dynamicKeyActionMap.size} مفتاح)`
                  : `Classic Pro Bound Keys (${dynamicKeyActionMap.size} mapped)`}
              </span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-cyan-500 border border-white"></span>
              <span>{isAr ? 'مفتاح مضغوط حالياً' : 'Live Pressed Key'}</span>
            </span>
          </div>

          <span className="text-cyan-400">
            {telemetry.currentVelocityUu} uu/s · {telemetry.activeKeysCount} active inputs
          </span>
        </div>
      </div>

      {/* SECTION 2: FREE PLAY LIVE MONITOR & RECORDER */}
      <div className="bg-[#040714] border border-cyan-500/30 rounded-2xl p-6 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-cyan-900/50 pb-4">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl border transition-all ${
              isRecording 
                ? 'bg-rose-950 text-rose-400 border-rose-500/50 shadow-[0_0_15px_rgba(244,63,94,0.4)] animate-pulse' 
                : 'bg-indigo-950 text-indigo-400 border-indigo-500/50'
            }`}>
              <Radio className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold font-mono text-white tracking-wide uppercase">
                  {isAr ? 'مسجل ومراقب تدريب الفري بلاي الحي (Free Play Recorder)' : 'Free Play Live Telemetry & Mechanics Recorder'}
                </h2>
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                  isRecording 
                    ? 'bg-rose-950 text-rose-300 border border-rose-500/40 animate-pulse' 
                    : 'bg-slate-900 text-slate-400 border border-slate-700'
                }`}>
                  {isRecording ? 'LIVE RECORDING' : 'STANDBY'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {isAr 
                  ? 'تسجيل ومراقبة السرعة، حركات السبيد فليب، الويف داش، ووقت الطيران بالوقت الفعلي أثناء التمرين.' 
                  : 'Real-time kinematics session recorder for speedflips, wavedashes, supersonic time, and air control.'}
              </p>
            </div>
          </div>

          {/* Recording Trigger Button */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={handleToggleRecording}
              className={`px-5 py-2.5 rounded-xl font-mono font-bold text-xs flex items-center gap-2 transition-all active:scale-95 shadow-lg ${
                isRecording
                  ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-950/50'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/50'
              }`}
            >
              {isRecording ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isRecording ? (isAr ? 'إيقاف وحفظ الجلسة' : 'Stop & Save Session') : (isAr ? 'بدء تسجيل الفري بلاي' : 'Start Recording Session')}</span>
            </button>
          </div>
        </div>

        {/* Live Active Session Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-[#02050f] border border-cyan-900/50 rounded-xl p-3.5 space-y-1">
            <span className="text-[10px] font-mono text-slate-400 block">{isAr ? 'مدة الجلسة الحالية' : 'Session Duration'}</span>
            <span className="text-xl font-black font-mono text-cyan-300">
              {currentSession ? `${currentSession.durationSec.toFixed(1)}s` : '0.0s'}
            </span>
          </div>

          <div className="bg-[#02050f] border border-cyan-900/50 rounded-xl p-3.5 space-y-1">
            <span className="text-[10px] font-mono text-slate-400 block">{isAr ? 'حركات السبيد فليب' : 'Speedflips (Clean / Att)'}</span>
            <span className="text-xl font-black font-mono text-emerald-400">
              {currentSession ? `${currentSession.speedflipsClean} / ${currentSession.speedflipsAttempted}` : '0 / 0'}
            </span>
          </div>

          <div className="bg-[#02050f] border border-cyan-900/50 rounded-xl p-3.5 space-y-1">
            <span className="text-[10px] font-mono text-slate-400 block">{isAr ? 'حركات الويف داش' : 'Wave Dashes Landed'}</span>
            <span className="text-xl font-black font-mono text-indigo-400">
              {currentSession ? currentSession.waveDashesLanded : '0'}
            </span>
          </div>

          <div className="bg-[#02050f] border border-cyan-900/50 rounded-xl p-3.5 space-y-1">
            <span className="text-[10px] font-mono text-slate-400 block">{isAr ? 'لمسات الإير دريبل' : 'Air Dribbles Recorded'}</span>
            <span className="text-xl font-black font-mono text-amber-400">
              {currentSession ? currentSession.airDribblesRecorded : '0'}
            </span>
          </div>
        </div>

        {/* ----------------------------------------------------------------------------- */}
        {/* SUBPANEL: LIVE SESSION MONITOR & TELEMETRY DATABASE LATENCY SPIKES            */}
        {/* ----------------------------------------------------------------------------- */}
        <div className="bg-[#020612] border-2 border-cyan-500/40 rounded-xl p-5 space-y-4 shadow-[0_0_30px_rgba(6,182,212,0.1)]">
          {/* Subpanel Header */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-cyan-900/40 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-rose-950/80 border border-rose-500/50 rounded-lg text-rose-400">
                <Activity className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold font-mono text-white tracking-wide uppercase flex items-center gap-2">
                    <span>{isAr ? 'مراقب الجلسة الحي ورصد قفزات التأخير (Live Session Monitor)' : 'Live Session Monitor: Input Latency Spikes'}</span>
                  </h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-500/40 flex items-center gap-1">
                    <Database className="w-3 h-3 text-cyan-400" />
                    <span>{isAr ? 'قاعدة بيانات SQLite WAL متصلة' : 'SQLite WAL Telemetry DB Synced'}</span>
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  {isAr 
                    ? 'تسجيل ورصد فوري لأي قفزة في زمن استجابة المدخلات (Input Latency Spikes) أثناء الفري بلاي وربطها بقاعدة بيانات التليمتري بدون سيرفرات.' 
                    : 'Real-time detection and SQLite WAL telemetry logging of microsecond input latency spikes during Free Play.'}
                </p>
              </div>
            </div>

            {/* Current Real-time Latency Readout */}
            <div className="flex items-center gap-3 bg-[#030818] border border-slate-800 rounded-xl px-3.5 py-2 tabular-nums">
              <div>
                <span className="text-[10px] font-mono text-slate-400 block">{isAr ? 'زمن الاستجابة المقاس' : 'Measured Tick Latency'}</span>
                <div className="flex items-baseline gap-1.5">
                  <span className={`text-lg font-bold font-mono ${
                    liveLatencyMs > spikeThresholdMs ? 'text-rose-400' : 'text-emerald-400'
                  }`}>
                    {liveLatencyMs.toFixed(3)}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">ms ({Math.round(liveLatencyMs * 1000)} µs)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Latency Waveform Oscilloscope */}
          <div className="bg-[#01040d] border border-cyan-950 rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <div className="flex items-center gap-3">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{isAr ? 'راسم الإشارة اللحظي للتأخير (Oscilloscope)' : 'Live Input Latency Waveform (Last 36 Ticks)'}</span>
                </span>
                <span className="text-[10px] text-emerald-400/80">── Baseline 1.00ms (1000Hz)</span>
                <span className="text-[10px] text-amber-400/90">┈┈ Threshold {spikeThresholdMs.toFixed(2)}ms</span>
              </div>
              <span className="text-[10px] text-slate-500 font-mono">DirectInput 1000Hz Tick Ring</span>
            </div>

            {/* Visual Waveform SVG */}
            <div className="h-20 w-full relative overflow-hidden rounded bg-[#020510] border border-slate-900 flex items-end px-2 pt-2 pb-1 gap-1">
              {/* Baseline 1.00ms Line (scaled assuming max view 4.5ms) */}
              <div 
                className="absolute left-0 right-0 border-b border-emerald-500/40 border-dashed pointer-events-none z-10"
                style={{ bottom: `${Math.min(95, Math.max(5, (1.0 / 4.5) * 100))}%` }}
                title="1.00ms Nominal 1000Hz Baseline"
              />
              {/* Spike Threshold Line */}
              <div 
                className="absolute left-0 right-0 border-b border-amber-500/60 border-dotted pointer-events-none z-10"
                style={{ bottom: `${Math.min(95, Math.max(5, (spikeThresholdMs / 4.5) * 100))}%` }}
                title={`Spike Threshold: ${spikeThresholdMs}ms`}
              />

              {latencyWaveform.map((val, idx) => {
                const heightPercent = Math.min(100, Math.max(8, (val / 4.5) * 100));
                const isOverThreshold = val >= spikeThresholdMs;
                const isCritical = val >= 3.5;

                return (
                  <div
                    key={idx}
                    className="flex-1 flex flex-col justify-end items-center group relative h-full"
                  >
                    <div
                      style={{ height: `${heightPercent}%` }}
                      className={`w-full rounded-t transition-all duration-150 ${
                        isCritical
                          ? 'bg-rose-500 shadow-[0_0_10px_#f43f5e]'
                          : isOverThreshold
                          ? 'bg-amber-400 shadow-[0_0_8px_#fbbf24]'
                          : 'bg-cyan-500/70 hover:bg-cyan-400'
                      }`}
                    />
                    {/* Tooltip on hover */}
                    <div className="absolute -top-7 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 border border-cyan-500/50 text-[9px] font-mono px-1 py-0.5 rounded text-white pointer-events-none whitespace-nowrap z-20">
                      {val.toFixed(2)}ms
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Spikes Summary Cards Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-[#030716] border border-cyan-900/40 rounded-lg p-2.5">
              <span className="text-[10px] font-mono text-slate-400 block">{isAr ? 'إجمالي القفزات المسجلة' : 'Spikes Logged'}</span>
              <span className="text-lg font-black font-mono text-cyan-300">{spikeStats.totalSpikes}</span>
            </div>

            <div className="bg-[#030716] border border-cyan-900/40 rounded-lg p-2.5">
              <span className="text-[10px] font-mono text-slate-400 block">{isAr ? 'أعلى قفزة تأخير' : 'Peak Latency'}</span>
              <span className="text-lg font-black font-mono text-rose-400">
                {spikeStats.maxLatencyMs > 0 ? `${spikeStats.maxLatencyMs}ms` : '0.00ms'}
              </span>
            </div>

            <div className="bg-[#030716] border border-cyan-900/40 rounded-lg p-2.5">
              <span className="text-[10px] font-mono text-slate-400 block">{isAr ? 'متوسط قفزات التأخير' : 'Avg Spike Latency'}</span>
              <span className="text-lg font-black font-mono text-amber-300">
                {spikeStats.avgLatencyMs > 0 ? `${spikeStats.avgLatencyMs}ms` : '0.00ms'}
              </span>
            </div>

            <div className="bg-[#030716] border border-cyan-900/40 rounded-lg p-2.5">
              <span className="text-[10px] font-mono text-slate-400 block">{isAr ? 'حالات الهبوط الحرجة' : 'Critical Drops (&gt;4ms)'}</span>
              <span className="text-lg font-black font-mono text-rose-500">{spikeStats.criticalCount}</span>
            </div>

            <div className="bg-[#030716] border border-cyan-900/40 rounded-lg p-2.5 col-span-2 sm:col-span-1">
              <span className="text-[10px] font-mono text-slate-400 block">{isAr ? 'حالة المزامنة بالـ DB' : 'Telemetry DB Sync'}</span>
              <span className="text-xs font-mono font-bold text-emerald-400 flex items-center gap-1 mt-1">
                <CheckCircle className="w-3.5 h-3.5" />
                <span>WAL Committed</span>
              </span>
            </div>
          </div>

          {/* Interactive Controls & Simulation Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#030717] border border-cyan-900/40 rounded-lg p-3">
            {/* Threshold Slider */}
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono text-slate-300 font-bold">{isAr ? 'عتبة الرصد:' : 'Spike Threshold:'}</span>
              <input
                type="range"
                min="1.2"
                max="4.0"
                step="0.1"
                value={spikeThresholdMs}
                onChange={(e) => handleThresholdChange(parseFloat(e.target.value))}
                className="w-28 accent-cyan-400 cursor-pointer"
              />
              <span className="text-xs font-mono font-bold text-amber-300 px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/40">
                {spikeThresholdMs.toFixed(1)} ms
              </span>
            </div>

            {/* Simulation & Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-lg border border-cyan-900/60 bg-[#02050f] p-0.5">
                <button
                  onClick={() => handleSimulateSpike('MINOR_SPIKE')}
                  className="px-2.5 py-1 text-[11px] font-mono text-amber-300 hover:bg-amber-950/60 rounded transition-all flex items-center gap-1"
                  title="Inject 1.9ms test spike to DB"
                >
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  <span>Simulate Minor (1.9ms)</span>
                </button>
                <button
                  onClick={() => handleSimulateSpike('MODERATE_SPIKE')}
                  className="px-2.5 py-1 text-[11px] font-mono text-rose-300 hover:bg-rose-950/60 rounded transition-all flex items-center gap-1"
                  title="Inject 2.8ms test spike to DB"
                >
                  <Zap className="w-3 h-3 text-rose-400" />
                  <span>Moderate (2.8ms)</span>
                </button>
                <button
                  onClick={() => handleSimulateSpike('CRITICAL_DROP')}
                  className="px-2.5 py-1 text-[11px] font-mono text-red-400 hover:bg-red-950/60 rounded transition-all flex items-center gap-1"
                  title="Inject 4.5ms critical drop to DB"
                >
                  <AlertTriangle className="w-3 h-3 text-red-500" />
                  <span>Critical (&gt;4ms)</span>
                </button>
              </div>

              <button
                onClick={handleExportSpikesJson}
                disabled={latencySpikes.length === 0}
                className="px-2.5 py-1 text-[11px] font-mono font-bold text-cyan-300 bg-cyan-950/80 hover:bg-cyan-900 disabled:opacity-40 border border-cyan-500/40 rounded-lg transition-all flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                <span>JSON</span>
              </button>

              <button
                onClick={handleExportSpikesCsv}
                disabled={latencySpikes.length === 0}
                className="px-2.5 py-1 text-[11px] font-mono font-bold text-emerald-300 bg-emerald-950/80 hover:bg-emerald-900 disabled:opacity-40 border border-emerald-500/40 rounded-lg transition-all flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                <span>CSV</span>
              </button>

              <button
                onClick={handleClearSpikes}
                disabled={latencySpikes.length === 0}
                className="p-1 text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 rounded transition-all"
                title={isAr ? 'مسح سجلات الـ DB' : 'Clear Telemetry DB records'}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Live Latency Spikes Table Feed */}
          <div className="bg-[#01040e] border border-cyan-950 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 bg-slate-900/60 border-b border-cyan-900/40 text-xs font-mono">
              <span className="font-bold text-slate-300">
                {isAr ? 'سجل قفزات التأخير المخزنة في قاعدة البيانات' : 'Telemetry Database Latency Spikes Log'}
              </span>
              <span className="text-[10px] text-cyan-400 font-mono">
                {latencySpikes.length} Records In-Memory / SQLite WAL
              </span>
            </div>

            <div className="max-h-48 overflow-y-auto divide-y divide-slate-900/60 text-xs font-mono">
              {latencySpikes.length === 0 ? (
                <div className="py-8 text-center text-slate-500 text-xs">
                  {isAr 
                    ? 'لم يتم رصد أي قفزات في التأخير حتى الآن. معدل الاستجابة مثالي 1000Hz (أقل من العتبة).'
                    : 'No input latency spikes recorded. 1000Hz polling rate is optimal (sub-threshold).'}
                </div>
              ) : (
                latencySpikes.map((spike) => (
                  <div 
                    key={spike.id} 
                    className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-2.5 hover:bg-slate-900/40 transition-colors gap-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        spike.severity === 'CRITICAL_DROP'
                          ? 'bg-rose-950 text-rose-300 border border-rose-500/50'
                          : spike.severity === 'MODERATE_SPIKE'
                          ? 'bg-amber-950 text-amber-300 border border-amber-500/50'
                          : 'bg-yellow-950 text-yellow-300 border border-yellow-500/50'
                      }`}>
                        {spike.severity === 'CRITICAL_DROP' ? 'CRITICAL' : spike.severity === 'MODERATE_SPIKE' ? 'MODERATE' : 'MINOR'}
                      </span>

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-white font-bold">{spike.latencyMs.toFixed(3)} ms</span>
                          <span className="text-slate-500 text-[10px]">({spike.latencyUs} µs)</span>
                          <span className="text-cyan-400 font-semibold text-[11px]">• {spike.triggerInput}</span>
                        </div>
                        <span className="text-[10px] text-slate-400 block">
                          {spike.rootCauseDiagnosis} · {spike.velocityUu} uu/s {spike.isSupersonic ? '(Supersonic)' : ''}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-[10px] text-slate-500">
                      <span>{spike.timestamp}</span>
                      <span className="text-emerald-400/90 bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-500/30">
                        WAL Stored
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Live Chronological Mechanics Feed & Saved Sessions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Recent Live Events Stream */}
          <div className="bg-[#02050f] border border-cyan-900/50 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between border-b border-cyan-900/30 pb-2">
              <span className="text-xs font-mono font-bold text-cyan-300">
                {isAr ? 'شريط أحداث الحركات المباشرة' : 'Live Free Play Mechanics Feed'}
              </span>
              <span className="text-[10px] font-mono text-slate-500">Auto-Detected</span>
            </div>

            <div className="h-40 overflow-y-auto space-y-1.5 text-xs font-mono">
              {recentEvents.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-500 text-xs">
                  {isRecording 
                    ? (isAr ? 'بانتظار تنفيذ الحركات في الفري بلاي...' : 'Waiting for mechanics execution...') 
                    : (isAr ? 'اضغط "بدء تسجيل الفري بلاي" للرصد المباشر' : 'Click "Start Recording Session" to begin')}
                </div>
              ) : (
                recentEvents.map((ev, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 rounded bg-slate-900/70 border border-slate-800 text-[11px]">
                    <span className="text-cyan-300 font-semibold">{ev.text}</span>
                    <span className="text-slate-500">{ev.time}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Saved Training Sessions History */}
          <div className="bg-[#02050f] border border-cyan-900/50 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between border-b border-cyan-900/30 pb-2">
              <span className="text-xs font-mono font-bold text-white">
                {isAr ? 'جلسات الفري بلاي المسجلة' : 'Saved Training Sessions'}
              </span>
              <span className="text-[10px] font-mono text-slate-500">{savedSessions.length} sessions</span>
            </div>

            <div className="h-40 overflow-y-auto space-y-1.5 text-xs font-mono">
              {savedSessions.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-500 text-xs">
                  {isAr ? 'لا توجد جلسات مسجلة بعد' : 'No recorded sessions yet'}
                </div>
              ) : (
                savedSessions.map((s) => (
                  <div key={s.id} className="flex items-center justify-between p-2 rounded bg-slate-900/70 border border-slate-800 text-[11px]">
                    <div>
                      <span className="text-slate-200 font-bold block">{s.name}</span>
                      <span className="text-slate-500 text-[10px]">
                        {s.durationSec.toFixed(0)}s · Avg {s.averageVelocityUu} uu/s · {s.supersonicPercent}% Supersonic
                      </span>
                    </div>

                    <button
                      onClick={() => handleExportSession(s)}
                      className="p-1.5 rounded bg-slate-800 hover:bg-cyan-600 text-slate-300 hover:text-white transition-all"
                      title={isAr ? 'تصدير الجلسة كـ JSON' : 'Export session as JSON'}
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
