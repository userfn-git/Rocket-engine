import React, { useState, useEffect, useMemo } from 'react';
import { ActiveTab, PhysicsConfig, Language } from '../types/engine';
import { UNREAL_SYMMETRIC_PHYSICS_CONFIG } from '../data/initialData';
import { recordAuditEntry } from '../utils/engineAuditLog';
import {
  applySymmetricBipolarCurve,
  evaluateSupersonicKinematics,
} from '../utils/engineMath';
import {
  globalTreeSynchronizer,
  TreeEngineTelemetry,
} from '../services/treeSynchronizerEngine';
import { ClassicProLineConnector } from './ClassicProLineConnector';
import {
  Compass,
  RotateCcw,
  Sliders,
  CheckCircle2,
  Flame,
  Crosshair,
  Radio,
  Rocket,
} from 'lucide-react';

interface UnrealSymmetricEngineProps {
  config?: PhysicsConfig;
  onChangeConfig?: (newConfig: PhysicsConfig) => void;
  language: Language;
  onDispatchToast?: (msg: string) => void;
  onNavigateTab?: (tab: ActiveTab) => void;
  hideLineConnector?: boolean;
}

const STORAGE_KEY_UNREAL = 'fnpro_unreal_symmetric_config_v2';
const UNREAL_FIXED_EXPONENT = 1.35;

export const UnrealSymmetricEngine: React.FC<UnrealSymmetricEngineProps> = ({
  config: propConfig,
  onChangeConfig: propOnChangeConfig,
  language,
  onDispatchToast,
  onNavigateTab,
  hideLineConnector = false,
}) => {
  const isAr = language === 'ar';
  const [internalConfig, setInternalConfig] = useState<PhysicsConfig>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_UNREAL);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed.curveExponent === 'number') {
            return parsed;
          }
        }
      } catch (e) {
        console.error('Failed to load unreal symmetric config:', e);
      }
    }
    return propConfig || UNREAL_SYMMETRIC_PHYSICS_CONFIG;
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

  const [inputMode, setInputMode] = useState<'live' | 'manual'>('live');
  const [exponentMode, setExponentMode] = useState<'classic_sync' | 'unreal_135'>('classic_sync');
  const [manualBipolarInput, setManualBipolarInput] = useState<number>(0.0);
  const [manualProbeSpeed, setManualProbeSpeed] = useState<number>(2240);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isHardwareInputActive =
    telemetry.controller.inputSource !== 'idle' ||
    Math.abs(telemetry.controller.leftStick.x) > 0.001 ||
    telemetry.currentVelocityUu > 0;

  const activeBipolarInput =
    inputMode === 'live' ? telemetry.controller.leftStick.x : manualBipolarInput;
  const activeProbeSpeed =
    inputMode === 'live' ? telemetry.currentVelocityUu : manualProbeSpeed;

  const deadzone = config.internalDeadzone ?? 0.05;
  const activeExponent =
    exponentMode === 'unreal_135' ? UNREAL_FIXED_EXPONENT : config.curveExponent;

  // Evaluate Bipolar mathematical curve: f(x) = sgn(x) * pow(clamp((|x| - dz)/(1 - dz), 0, 1), exp)
  const curveOutput = useMemo(() => {
    return applySymmetricBipolarCurve(activeBipolarInput, deadzone, activeExponent);
  }, [activeBipolarInput, deadzone, activeExponent]);

  const referenceCurveOutput = useMemo(() => {
    return applySymmetricBipolarCurve(activeBipolarInput, deadzone, UNREAL_FIXED_EXPONENT);
  }, [activeBipolarInput, deadzone]);

  // Evaluate supersonic kinematics and friction bleed
  const supersonicState = useMemo(() => {
    return evaluateSupersonicKinematics(activeProbeSpeed, activeBipolarInput);
  }, [activeProbeSpeed, activeBipolarInput]);

  // Build full bipolar [-1.0 .. +1.0] SVG curve paths
  const { activeSvgPath, referenceSvgPath } = useMemo(() => {
    const steps = 80;
    const toSvgX = (x: number) => 180 + x * 155;
    const toSvgY = (y: number) => 90 - y * 75;
    let activePath = '';
    let refPath = '';
    for (let i = 0; i <= steps; i++) {
      const x = -1 + (2 * i) / steps;
      const yActive = applySymmetricBipolarCurve(x, deadzone, activeExponent);
      const yRef = applySymmetricBipolarCurve(x, deadzone, UNREAL_FIXED_EXPONENT);
      const cmd = i === 0 ? 'M' : 'L';
      activePath += `${cmd} ${toSvgX(x).toFixed(1)} ${toSvgY(yActive).toFixed(1)} `;
      refPath += `${cmd} ${toSvgX(x).toFixed(1)} ${toSvgY(yRef).toFixed(1)} `;
    }
    return { activeSvgPath: activePath.trim(), referenceSvgPath: refPath.trim() };
  }, [deadzone, activeExponent]);

  const handleUpdateParam = (
    key: keyof PhysicsConfig,
    val: number,
    labelAr: string,
    labelEn: string
  ) => {
    const oldVal = config[key];
    const updated = {
      ...config,
      [key]: val,
    };
    if (propOnChangeConfig) {
      propOnChangeConfig(updated);
    }
    setInternalConfig(updated);
    try {
      localStorage.setItem(STORAGE_KEY_UNREAL, JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }

    recordAuditEntry({
      section: 'unreal_symmetric',
      sectionNameAr: 'محرك إنريل المتناظر 1:-1',
      sectionNameEn: 'Unreal Symmetric 1:-1 Engine',
      paramKey: String(key),
      paramLabelAr: labelAr,
      paramLabelEn: labelEn,
      oldValue: oldVal,
      newValue: val,
      changeType: 'param_tune',
    });

    const toast = isAr
      ? `✓ تم تحديث ${labelAr}: ${val} ومزامنته مع Classic Pro Engine`
      : `✓ Updated ${labelEn}: ${val} & synced to Classic Pro Engine`;
    setToastMessage(toast);
    onDispatchToast?.(toast);
    setTimeout(() => setToastMessage(null), 2200);
  };

  const handleResetDefaults = () => {
    if (propOnChangeConfig) {
      propOnChangeConfig(UNREAL_SYMMETRIC_PHYSICS_CONFIG);
    }
    setInternalConfig(UNREAL_SYMMETRIC_PHYSICS_CONFIG);
    try {
      localStorage.setItem(STORAGE_KEY_UNREAL, JSON.stringify(UNREAL_SYMMETRIC_PHYSICS_CONFIG));
    } catch (e) {
      console.error(e);
    }
    recordAuditEntry({
      section: 'unreal_symmetric',
      sectionNameAr: 'محرك إنريل المتناظر 1:-1',
      sectionNameEn: 'Unreal Symmetric 1:-1 Engine',
      paramKey: 'ALL_PARAMETERS',
      paramLabelAr: 'إعادة ضبط محرك أنريل المتناظر ومزامنته مع Classic Pro',
      paramLabelEn: 'Apply Unreal 1.35 Symmetric Preset to Classic Pro Engine',
      oldValue: 'Custom',
      newValue: 'Unreal 1.35 Symmetric Preset',
      changeType: 'engine_switch',
    });
    const toast = isAr
      ? '✓ تم تطبيق معايير إنريل المتناظر (1.35) ومزامنتها مع Classic Pro Engine'
      : '✓ Applied Unreal 1.35 Symmetric preset into Classic Pro Engine';
    setToastMessage(toast);
    onDispatchToast?.(toast);
    setTimeout(() => setToastMessage(null), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Direct Line Convergence to Classic Pro Engine */}
      {!hideLineConnector && (
        <ClassicProLineConnector
          currentLine="unreal_symmetric"
          language={language}
          physicsConfig={config}
          onNavigateTab={onNavigateTab}
        />
      )}

      {/* Toast */}
      {toastMessage && (
        <div className="bg-emerald-950/80 border border-emerald-500/60 rounded-xl p-3 text-center text-xs font-semibold text-emerald-300 flex items-center justify-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-[#070d1b] border border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400 tabular-nums">
            <span className="text-purple-400 font-semibold">True Zero (0.0) Bipolar [-1.0 ↔ +1.0]</span>
            <span aria-hidden="true">·</span>
            <span>
              {exponentMode === 'unreal_135'
                ? 'Exp 1.35 Fixed'
                : `Classic Pro Synced Exp ${config.curveExponent.toFixed(2)}`}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-cyan-300">
              {isAr ? 'مرتبط بـ Classic Pro Engine' : 'Synced to Classic Pro Engine'}
            </span>
          </div>

          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-purple-400 shrink-0" />
            <span>
              {isAr
                ? 'محرك إنريل المتناظر 1:-1 (Unreal Symmetric Engine)'
                : 'Unreal Engine 1.0/-1.0 Symmetric Engine'}
            </span>
          </h1>

          <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
            {isAr
              ? 'محرك المتجهات ثنائي القطب [-1.0, +1.0] بمركز الصفر الحقيقي، متصل لحظياً بـ Classic Pro Engine وبمدخلات الكيبورد/ذراع التحكم الحقيقية لحساب التناظر ونزيف الاحتكاك عند السرعة الخارقة.'
              : 'Continuous Bipolar [-1.0, +1.0] vector engine with True Zero (0.0) center, wired live to Classic Pro Engine and real hardware inputs with supersonic friction-bleed kinematics.'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-nowrap overflow-x-auto no-scrollbar shrink-0 max-w-full">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 text-purple-400 shrink-0" />
            <span>{isAr ? 'تطبيق قالب 1.35 المتناظر' : 'Apply 1.35 Symmetric Preset'}</span>
          </button>

          {onNavigateTab && !hideLineConnector && (
            <button
              type="button"
              onClick={() => onNavigateTab('classic_pro')}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-950 bg-cyan-500 hover:bg-cyan-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Rocket className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'فتح Classic Pro Engine' : 'Open Classic Pro'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Grid: Tuning Controls (7 cols) & Live Bipolar Curve Visualizer (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls Panel */}
        <div className="lg:col-span-7 bg-[#0b1120] border border-slate-800 rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <span className="text-xs font-bold font-mono text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-purple-400" />
              <span>
                {isAr
                  ? 'معايير المتجهات المتزامنة مع Classic Pro Engine'
                  : 'Bipolar Vector Parameters (Synced with Classic Pro)'}
              </span>
            </span>

            {/* Exponent Coupling Switch */}
            <div className="inline-flex items-center p-0.5 bg-slate-950 border border-slate-800 rounded-lg text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setExponentMode('classic_sync')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  exponentMode === 'classic_sync'
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isAr ? `مزامنة Classic (${config.curveExponent.toFixed(2)})` : `Classic Sync (${config.curveExponent.toFixed(2)})`}
              </button>
              <button
                type="button"
                onClick={() => setExponentMode('unreal_135')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  exponentMode === 'unreal_135'
                    ? 'bg-purple-500 text-white font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Lock 1.35
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Deadzone */}
            <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-slate-300 font-semibold">
                  {isAr ? 'المنطقة الميتة المتناظرة:' : 'Symmetric Deadzone:'}
                </span>
                <span className="text-purple-400 font-bold text-sm">
                  {config.internalDeadzone.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0.01"
                max="0.25"
                step="0.01"
                value={config.internalDeadzone}
                onChange={(e) =>
                  handleUpdateParam(
                    'internalDeadzone',
                    parseFloat(e.target.value),
                    'المنطقة الميتة المتناظرة',
                    'Symmetric Deadzone'
                  )
                }
                className="w-full accent-purple-400 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
                <span>0.01 (Direct)</span>
                <span>0.05 (Classic)</span>
                <span>0.25</span>
              </div>
            </div>

            {/* Dodge Deadzone (aligned min=0.05 with Classic Pro Engine!) */}
            <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-slate-300 font-semibold">
                  {isAr ? 'عتبة الفليب المتناظر:' : 'Symmetric Dodge Threshold:'}
                </span>
                <span className="text-cyan-400 font-bold text-sm">
                  {config.dodgeDeadzone.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0.05"
                max="0.90"
                step="0.05"
                value={config.dodgeDeadzone}
                onChange={(e) =>
                  handleUpdateParam(
                    'dodgeDeadzone',
                    parseFloat(e.target.value),
                    'عتبة الفليب المتناظر',
                    'Symmetric Dodge Threshold'
                  )
                }
                className="w-full accent-cyan-400 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
                <span>0.05 (Instant)</span>
                <span>0.50</span>
                <span>0.90 (Safe)</span>
              </div>
            </div>

            {/* Ground Sensitivity */}
            <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-slate-300 font-semibold">
                  {isAr ? 'معامل التوجيه الأرضي:' : 'Symmetric Ground Scalar:'}
                </span>
                <span className="text-emerald-400 font-bold text-sm">
                  {config.groundSense.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min="1.00"
                max="3.00"
                step="0.05"
                value={config.groundSense}
                onChange={(e) =>
                  handleUpdateParam(
                    'groundSense',
                    parseFloat(e.target.value),
                    'معامل التوجيه الأرضي',
                    'Symmetric Ground Scalar'
                  )
                }
                className="w-full accent-emerald-400 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
                <span>1.00x</span>
                <span>1.50x (Classic)</span>
                <span>3.00x</span>
              </div>
            </div>

            {/* Aerial Sensitivity */}
            <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-slate-300 font-semibold">
                  {isAr ? 'معامل الدوران الجوي:' : 'Symmetric Aerial Scalar:'}
                </span>
                <span className="text-amber-400 font-bold text-sm">
                  {config.aerialSense.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min="1.00"
                max="3.00"
                step="0.05"
                value={config.aerialSense}
                onChange={(e) =>
                  handleUpdateParam(
                    'aerialSense',
                    parseFloat(e.target.value),
                    'معامل الدوران الجوي',
                    'Symmetric Aerial Scalar'
                  )
                }
                className="w-full accent-amber-400 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
                <span>1.00x</span>
                <span>1.30x (Classic)</span>
                <span>3.00x</span>
              </div>
            </div>

            {/* Curve Exponent (Synced with Classic Pro) */}
            <div className="md:col-span-2 p-3.5 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-slate-300 font-semibold">
                  {isAr ? 'معامل تقوس التناظر (مرتبط بـ Classic Pro):' : 'Symmetric Curve Exponent (Classic Pro Linked):'}
                </span>
                <span className="text-cyan-300 font-bold text-sm">
                  {activeExponent.toFixed(2)} {exponentMode === 'unreal_135' ? '(Locked 1.35)' : ''}
                </span>
              </div>
              <input
                type="range"
                min="1.00"
                max="2.50"
                step="0.05"
                disabled={exponentMode === 'unreal_135'}
                value={config.curveExponent}
                onChange={(e) =>
                  handleUpdateParam(
                    'curveExponent',
                    parseFloat(e.target.value),
                    'معامل تقوس التناظر',
                    'Symmetric Curve Exponent'
                  )
                }
                className={`w-full accent-cyan-400 ${
                  exponentMode === 'unreal_135' ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                }`}
              />
              <div className="flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
                <span>1.00 (Linear)</span>
                <span>1.35 (Unreal)</span>
                <span>1.45 (Classic Pro)</span>
                <span>2.50</span>
              </div>
            </div>
          </div>

          {/* Supersonic Band & Friction Bleed Evaluator */}
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
              <span className="text-white font-semibold flex items-center gap-2">
                <Flame className="w-4 h-4 text-rose-400" />
                <span>
                  {isAr
                    ? 'مقياس السرعة الخارقة ونزيف الاحتكاك (2200–2300 uu/s)'
                    : 'Supersonic Band & Friction Bleed (2200–2300 uu/s)'}
                </span>
              </span>
              <span className="text-amber-400 font-bold">
                {Math.round(activeProbeSpeed)} uu/s ({Math.round(supersonicState.velocityPercentOfMax * 100)}%)
              </span>
            </div>

            {inputMode === 'manual' ? (
              <input
                type="range"
                min="0"
                max="2300"
                step="10"
                value={manualProbeSpeed}
                onChange={(e) => setManualProbeSpeed(parseInt(e.target.value, 10))}
                className="w-full accent-rose-400 cursor-pointer"
              />
            ) : (
              <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800">
                <div
                  className={`h-full transition-all duration-75 ${
                    supersonicState.isSupersonic ? 'bg-amber-400' : 'bg-cyan-500'
                  }`}
                  style={{ width: `${Math.min(100, (activeProbeSpeed / 2300) * 100)}%` }}
                />
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px] font-mono tabular-nums">
              <div className="p-2 rounded bg-slate-900 border border-slate-800">
                <span className="text-slate-500 block">Supersonic Lock</span>
                <span className={supersonicState.isSupersonic ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                  {supersonicState.isSupersonic ? 'ACTIVE (>=2200)' : 'SUB-SONIC'}
                </span>
              </div>
              <div className="p-2 rounded bg-slate-900 border border-slate-800">
                <span className="text-slate-500 block">Band Ratio (P)</span>
                <span className="text-cyan-400 font-bold">{(supersonicState.pSupersonic * 100).toFixed(1)}%</span>
              </div>
              <div className="p-2 rounded bg-slate-900 border border-slate-800">
                <span className="text-slate-500 block">Friction Bleed</span>
                <span className={supersonicState.isFrictionBleeding ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
                  {supersonicState.isFrictionBleeding
                    ? `-${supersonicState.frictionBleedPenaltyUu.toFixed(1)} uu/s`
                    : '0.0 uu/s'}
                </span>
              </div>
              <div className="p-2 rounded bg-slate-900 border border-slate-800">
                <span className="text-slate-500 block">Net Velocity</span>
                <span className="text-white font-bold">{supersonicState.netEffectiveVelocityUu.toFixed(0)} uu/s</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bipolar Axis Interactive Scope & Real-Time Symmetric Curve Graph (5 cols) */}
        <div className="lg:col-span-5 bg-[#0b1120] border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <span className="text-xs font-bold font-mono text-white flex items-center gap-2">
              <Crosshair className="w-4 h-4 text-purple-400" />
              <span>{isAr ? 'راسم المنحنى المتناظر ثنائي القطب' : 'Bipolar Symmetric Curve Scope'}</span>
            </span>

            {/* Live vs Manual Toggle */}
            <div className="inline-flex items-center p-0.5 bg-slate-950 border border-slate-800 rounded-lg text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setInputMode('live')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  inputMode === 'live'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Radio className="w-3 h-3" />
                <span>{isAr ? 'مدخلات حية' : 'Live Input'}</span>
              </button>
              <button
                type="button"
                onClick={() => setInputMode('manual')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  inputMode === 'manual'
                    ? 'bg-purple-500 text-white font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isAr ? 'اختبار يدوي' : 'Manual Test'}
              </button>
            </div>
          </div>

          {/* Full Bipolar [-1.0 .. +1.0] SVG Visualizer */}
          <div dir="ltr" className="h-48 w-full bg-slate-950 rounded-xl p-2 border border-slate-800 relative overflow-hidden">
            <svg viewBox="0 0 360 180" className="w-full h-full">
              {/* Zero Axes */}
              <line x1="20" y1="90" x2="340" y2="90" stroke="#1e293b" strokeDasharray="3 3" />
              <line x1="180" y1="12" x2="180" y2="168" stroke="#1e293b" strokeDasharray="3 3" />

              {/* Deadzone Band */}
              <rect
                x={180 - deadzone * 155}
                y="12"
                width={deadzone * 310}
                height="156"
                fill="rgba(244,63,94,0.08)"
              />

              {/* Unreal 1.35 Reference Curve (Purple Dashed) */}
              <path
                d={referenceSvgPath}
                fill="none"
                stroke="#a855f7"
                strokeWidth="1.6"
                strokeDasharray="4 3"
                opacity="0.7"
              />

              {/* Active Classic Pro Synced Curve (Cyan Solid) */}
              <path d={activeSvgPath} fill="none" stroke="#22d3ee" strokeWidth="2.4" />

              {/* Live Operating Point */}
              <circle
                cx={180 + activeBipolarInput * 155}
                cy={90 - curveOutput * 75}
                r="5"
                fill="#22d3ee"
                stroke="#ffffff"
                strokeWidth="1.5"
              />

              {/* Axis Labels */}
              <text x="24" y="84" fill="#64748b" fontSize="9" fontFamily="monospace">-1.0 (A/Q)</text>
              <text x="286" y="84" fill="#64748b" fontSize="9" fontFamily="monospace">+1.0 (D/E)</text>
              <text x="184" y="22" fill="#64748b" fontSize="9" fontFamily="monospace">+1.0 Out</text>
              <text x="184" y="166" fill="#64748b" fontSize="9" fontFamily="monospace">-1.0 Out</text>
            </svg>
          </div>

          {/* Interactive Bipolar Control (Live Readout or Manual Scrubber) */}
          <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2">
            <div className="flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="text-slate-400">
                {inputMode === 'live'
                  ? isAr
                    ? `إشارة العتاد الحية (${telemetry.controller.inputSource}):`
                    : `Live Hardware Signal (${telemetry.controller.inputSource}):`
                  : isAr
                  ? 'انحراف الإشارة اليدوي:'
                  : 'Manual Bipolar Signal:'}
              </span>
              <span
                className={`font-bold text-sm ${
                  activeBipolarInput < 0
                    ? 'text-rose-400'
                    : activeBipolarInput > 0
                    ? 'text-cyan-400'
                    : 'text-emerald-400'
                }`}
              >
                {activeBipolarInput.toFixed(2)}
              </span>
            </div>

            {inputMode === 'manual' ? (
              <input
                type="range"
                min="-1.0"
                max="1.0"
                step="0.05"
                value={manualBipolarInput}
                onChange={(e) => setManualBipolarInput(parseFloat(e.target.value))}
                className="w-full accent-purple-400 cursor-pointer"
              />
            ) : (
              <p className="text-[11px] text-slate-400">
                {isHardwareInputActive
                  ? isAr
                    ? 'يتم استقبال إشارة التوجيه الحقيقية لحظياً من المحرك.'
                    : 'Streaming live steering axis from Classic Pro synchronizer.'
                  : isAr
                  ? 'اضغط A أو D على الكيبورد (أو حرّك ذراع التحكم) لرؤية التناظر الحقيقي عند الصفر.'
                  : 'Press A / D on your keyboard or move a gamepad stick to inspect live symmetry.'}
              </p>
            )}

            <div className="flex justify-between text-[10px] font-mono text-slate-500 tabular-nums">
              <span className="text-rose-400">-1.0 (A/Q Left)</span>
              <span className="text-emerald-400">0.0 (True Zero)</span>
              <span className="text-cyan-400">+1.0 (D/E Right)</span>
            </div>
          </div>

          {/* Output Metric Box */}
          <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 space-y-2 font-mono text-xs tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">{isAr ? 'مخرج المنحنى النشط:' : 'Active Curved Output:'}</span>
              <span
                className={`font-bold text-base ${
                  curveOutput < 0 ? 'text-rose-400' : curveOutput > 0 ? 'text-cyan-400' : 'text-white'
                }`}
              >
                {curveOutput.toFixed(4)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800 pt-2">
              <span>Unreal 1.35 Ref:</span>
              <span className="text-purple-300 font-semibold">{referenceCurveOutput.toFixed(4)}</span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800 pt-2">
              <span>Center Deadzone:</span>
              <span
                className={
                  Math.abs(activeBipolarInput) <= deadzone
                    ? 'text-amber-400 font-bold'
                    : 'text-emerald-400 font-bold'
                }
              >
                {Math.abs(activeBipolarInput) <= deadzone ? 'IN DEADZONE (0.0)' : 'ACTIVE KINEMATIC'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
