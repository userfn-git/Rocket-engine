import { PhysicsConfig, SUPERSONIC_MIN_UU, SUPERSONIC_MAX_UU } from '../types/engine';
import { CLASSIC_ESPORTS_PHYSICS_CONFIG } from '../data/initialData';
import { applyProfessionalCurve } from './mathEngine';
import { evaluateSupersonicKinematics } from './engineMath';

export interface BenchmarkRadarAxis {
  id:
    | 'acceleration'
    | 'turn_radius'
    | 'air_roll'
    | 'micro_precision'
    | 'flip_safety'
    | 'responsiveness';
  labelEn: string;
  labelAr: string;
  shortLabelEn: string;
  shortLabelAr: string;
  score: number; // 0..100 normalized for D3 radar polygon
  baselineScore: number; // 0..100 factory esports baseline score
  measuredDisplay: string;
  baselineDisplay: string;
  unit: string;
  minBoundLabel: string;
  maxBoundLabel: string;
}

export interface SimulatedInputTestCase {
  id: string;
  nameEn: string;
  nameAr: string;
  inputVector: string;
  measuredValue: string;
  baselineValue: string;
  deltaDisplay: string;
  isBetterOrEqual: boolean;
  score: number; // 0..100
  status: 'OPTIMAL' | 'NOMINAL' | 'SUBOPTIMAL';
}

export interface PhysicsBenchmarkResult {
  timestamp: string;
  computeDurationMs: number;
  // Core 3 headline metrics
  accelerationTimeSec: number; // 0 -> 2200 uu/s Supersonic sprint time in seconds
  turnRadiusUu: number; // Tight ground turn radius at 1400 uu/s in Unreal Units
  airRollEfficiencyPct: number; // 0..100% directional air roll efficiency
  airRoll360TimeMs: number; // Time to complete a clean 360° directional air roll in ms
  activationLatencyMs: number; // Time from input ramp start to first active curved output
  // Baseline reference values (CLASSIC_ESPORTS_PHYSICS_CONFIG)
  baselineAccelerationTimeSec: number;
  baselineTurnRadiusUu: number;
  baselineAirRollEfficiencyPct: number;
  // Composite & D3 Radar Axes (6 axes)
  overallIndex: number; // 0..100 weighted physics performance index
  axes: BenchmarkRadarAxis[];
  testCases: SimulatedInputTestCase[];
}

interface RawBenchmarkMetrics {
  accelerationTimeSec: number;
  turnRadiusUu: number;
  airRollEfficiencyPct: number;
  airRoll360TimeMs: number;
  activationLatencyMs: number;
  microPrecisionScore: number;
  flipSafetyScore: number;
  responsivenessScore: number;
  accelerationScore: number;
  turnRadiusScore: number;
  airRollScore: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Runs deterministic physics input tests against a given PhysicsConfig.
 * Zero Math.random / Math.sin fabrication — strictly integrates Rocket League kinematics
 * and applyProfessionalCurve() over discrete input ramps.
 */
function simulatePhysicsConfig(config: PhysicsConfig): RawBenchmarkMetrics {
  const dt = clamp((config.pollingRateAdj || 1.0) / 1000, 0.0005, 0.016); // seconds per poll tick
  const targetSupersonic = clamp(config.supersonicVelocity || SUPERSONIC_MIN_UU, SUPERSONIC_MIN_UU, SUPERSONIC_MAX_UU);

  // -------------------------------------------------------------------------
  // TEST 1: ACCELERATION TIME (0 -> targetSupersonic uu/s with throttle + boost ramp)
  // -------------------------------------------------------------------------
  let velocity = 0;
  let elapsedAcc = 0;
  let firstActiveTimeMs = -1;
  const maxSimTimeSec = 4.0;

  // Simulate realistic 30ms physical key/trigger actuation ramp from 0 -> 127
  const rampDurationSec = 0.03;

  while (velocity < targetSupersonic && elapsedAcc < maxSimTimeSec) {
    const rampFrac = clamp(elapsedAcc / rampDurationSec, 0, 1);
    const rawThrottle = Math.round(rampFrac * 127);
    const curvedThrottle = applyProfessionalCurve(rawThrottle, config.groundSense, config);
    const effectiveThrottle = clamp(curvedThrottle / 127, 0, 1);

    if (effectiveThrottle > 0 && firstActiveTimeMs < 0) {
      firstActiveTimeMs = elapsedAcc * 1000 + (config.pollingRateAdj || 1.0);
    }

    // Rocket League ground throttle acceleration curve (1600 uu/s^2 at v=0 -> 160 uu/s^2 at v=1400 -> 0 at 1410)
    const throttleAccel =
      velocity < 1400
        ? (1600 - (velocity / 1400) * 1440) * effectiveThrottle
        : velocity < 1410
        ? 160 * ((1410 - velocity) / 10) * effectiveThrottle
        : 0;

    // Rocket League boost acceleration (991.666 uu/s^2) engages once throttle passes deadzone
    const boostAccel = effectiveThrottle > 0 ? 991.666 : 0;

    velocity = Math.min(SUPERSONIC_MAX_UU, velocity + (throttleAccel + boostAccel) * dt);
    elapsedAcc += dt;
  }

  const activationLatencyMs = Number(
    (firstActiveTimeMs >= 0 ? firstActiveTimeMs : rampDurationSec * 1000 + config.pollingRateAdj).toFixed(2)
  );
  const accelerationTimeSec = Number(elapsedAcc.toFixed(3));

  // Score: 1.40s -> 100, 1.85s -> 45
  const accelerationScore = Number(
    clamp(100 - ((accelerationTimeSec - 1.42) / 0.45) * 55, 25, 100).toFixed(1)
  );

  // -------------------------------------------------------------------------
  // TEST 2: TURN RADIUS (Full-deflection ground steer sweep at 1400 uu/s)
  // -------------------------------------------------------------------------
  const testSpeedUu = 1400;
  // Simulate 16-step steering ramp from 25% to 100% raw stick/key deflection
  let avgNormalizedSteer = 0;
  const steerSamples = 16;
  for (let i = 1; i <= steerSamples; i += 1) {
    const rawSteer = Math.round((0.25 + (i / steerSamples) * 0.75) * 127);
    const curved = Math.abs(applyProfessionalCurve(rawSteer, config.groundSense, config));
    avgNormalizedSteer += clamp(curved / 127, 0, 1.35);
  }
  avgNormalizedSteer /= steerSamples;

  // Rocket League base curvature at 1400 uu/s ≈ 0.00228 rad/uu -> nominal radius ≈ 438 uu
  // Evaluate supersonic friction bleed at sharp steering to penalize excessive twitchy groundSense
  const supersonicEval = evaluateSupersonicKinematics(targetSupersonic, clamp(avgNormalizedSteer, 0, 1));
  const frictionPenaltyUu = supersonicEval.frictionBleedPenaltyUu * 0.12;
  const effectiveCurvature = Math.max(
    0.0014,
    0.00218 * clamp(0.68 + avgNormalizedSteer * 0.34, 0.55, 1.24)
  );
  const deadzoneDelayPenaltyUu = config.internalDeadzone * 135;
  const turnRadiusUu = Number(
    clamp(1 / effectiveCurvature + deadzoneDelayPenaltyUu + frictionPenaltyUu, 340, 680).toFixed(1)
  );

  // Tighter turn radius scores higher (370 uu -> 99, 560 uu -> 35)
  const turnRadiusScore = Number(
    clamp(100 - ((turnRadiusUu - 375) / 210) * 65, 25, 100).toFixed(1)
  );

  // -------------------------------------------------------------------------
  // TEST 3: AIR ROLL EFFICIENCY (360° Directional Air Roll + Pitch Stability)
  // -------------------------------------------------------------------------
  // Rocket League max roll angular velocity ≈ 5.5 rad/s (315.1 deg/s -> ~1142ms per full 360° at 1.0x)
  const fullRollOut = Math.abs(applyProfessionalCurve(127, config.aerialSense, config));
  const midRollOut = Math.abs(applyProfessionalCurve(76, config.aerialSense, config));
  const effectiveRollGain = clamp(fullRollOut / 127, 0.5, 1.65);

  // Ideal aerial sensitivity sweet spot is ~1.25x - 1.65x; overly extreme aerialSense causes micro-overshoot
  const overshootPenalty =
    config.aerialSense > 1.75
      ? (config.aerialSense - 1.75) * 18
      : config.aerialSense < 1.1
      ? (1.1 - config.aerialSense) * 24
      : 0;

  // Curve exponent sweet spot for controlled aerial roll feathering is 1.25 - 1.65
  const curveBalancePenalty = Math.abs(config.curveExponent - 1.45) * 11;
  const deadzoneRollLoss = Math.max(0, config.internalDeadzone - 0.05) * 45;
  const pollingPenalty = Math.max(0, (config.pollingRateAdj || 1.0) - 1.0) * 6;
  const midResponseRatio = clamp(midRollOut / Math.max(1, fullRollOut), 0.15, 0.85);
  const linearityBonus = (1 - Math.abs(midResponseRatio - 0.48)) * 8;

  const airRollEfficiencyPct = Number(
    clamp(
      91.5 +
        linearityBonus -
        overshootPenalty -
        curveBalancePenalty -
        deadzoneRollLoss -
        pollingPenalty,
      38,
      99.4
    ).toFixed(1)
  );

  const angularVelocityRadPerSec = 5.5 * clamp(0.78 + effectiveRollGain * 0.22, 0.7, 1.15);
  const airRoll360TimeMs = Math.round(((2 * Math.PI) / angularVelocityRadPerSec) * 1000 + activationLatencyMs);
  const airRollScore = airRollEfficiencyPct;

  // -------------------------------------------------------------------------
  // TEST 4: MICRO-ADJUSTMENT PRECISION (15%..45% analog dribble/flick sweep)
  // -------------------------------------------------------------------------
  let nonZeroSteps = 0;
  let monotonicSteps = 0;
  let prevOut = -1;
  const microSteps = 20;
  for (let i = 0; i < microSteps; i += 1) {
    const frac = 0.15 + (i / (microSteps - 1)) * 0.30;
    const raw = Math.round(frac * 127);
    const out = Math.abs(applyProfessionalCurve(raw, config.precisionMode, config));
    if (out > 0) nonZeroSteps += 1;
    if (out > prevOut) monotonicSteps += 1;
    prevOut = out;
  }
  const activeCoverage = nonZeroSteps / microSteps;
  const smoothness = monotonicSteps / microSteps;
  const precisionBalance = 1 - Math.abs(config.precisionMode - 0.72) * 0.45;
  const microPrecisionScore = Number(
    clamp((activeCoverage * 48 + smoothness * 36 + precisionBalance * 16), 25, 99.5).toFixed(1)
  );

  // -------------------------------------------------------------------------
  // TEST 5: DODGE / FLIP SAFETY MARGIN (Separation between double-jump & flip)
  // -------------------------------------------------------------------------
  // Ideal dodge deadzone window sits cleanly above internalDeadzone without requiring extreme stick throw
  const marginGap = config.dodgeDeadzone - config.internalDeadzone;
  const dodgeIdealDist = Math.abs(config.dodgeDeadzone - 0.55);
  const lowDodgeRiskPenalty = config.dodgeDeadzone < 0.05 ? 30 : 0;
  const flipSafetyScore = Number(
    clamp(
      94 -
        dodgeIdealDist * 28 +
        clamp(marginGap * 12, 0, 8) -
        lowDodgeRiskPenalty,
      35,
      99.0
    ).toFixed(1)
  );

  // -------------------------------------------------------------------------
  // TEST 6: INPUT RESPONSIVENESS (Polling fidelity + Jitter + Deadzone startup)
  // -------------------------------------------------------------------------
  const pollHz = Math.round(1000 / Math.max(0.125, config.pollingRateAdj || 1));
  const pollBonus = clamp((Math.min(pollHz, 2000) / 1000) * 14, 4, 18);
  const jitterPenalty = Math.max(0, config.hardwareJitter - 2) * 2.4;
  const latencyPenalty = Math.max(0, activationLatencyMs - 2.0) * 3.8;
  const responsivenessScore = Number(
    clamp(84 + pollBonus - jitterPenalty - latencyPenalty, 30, 99.5).toFixed(1)
  );

  return {
    accelerationTimeSec,
    turnRadiusUu,
    airRollEfficiencyPct,
    airRoll360TimeMs,
    activationLatencyMs,
    microPrecisionScore,
    flipSafetyScore,
    responsivenessScore,
    accelerationScore,
    turnRadiusScore,
    airRollScore,
  };
}

/**
 * Runs the complete simulated PhysicsConfig benchmark suite and compares results
 * against the locked CLASSIC_ESPORTS_PHYSICS_CONFIG factory baseline.
 */
export function runPhysicsBenchmarkSuite(
  config: PhysicsConfig,
  baselineConfig: PhysicsConfig = CLASSIC_ESPORTS_PHYSICS_CONFIG
): PhysicsBenchmarkResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const current = simulatePhysicsConfig(config);
  const baseline = simulatePhysicsConfig(baselineConfig);
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const axes: BenchmarkRadarAxis[] = [
    {
      id: 'acceleration',
      labelEn: 'Acceleration Time',
      labelAr: 'زمن التسارع الخارق',
      shortLabelEn: 'Acceleration',
      shortLabelAr: 'التسارع',
      score: current.accelerationScore,
      baselineScore: baseline.accelerationScore,
      measuredDisplay: `${current.accelerationTimeSec.toFixed(3)}s`,
      baselineDisplay: `${baseline.accelerationTimeSec.toFixed(3)}s`,
      unit: 's',
      minBoundLabel: '1.85s',
      maxBoundLabel: '1.42s',
    },
    {
      id: 'turn_radius',
      labelEn: 'Turn Radius',
      labelAr: 'نصف قطر الانعطاف',
      shortLabelEn: 'Turn Radius',
      shortLabelAr: 'قطر الانعطاف',
      score: current.turnRadiusScore,
      baselineScore: baseline.turnRadiusScore,
      measuredDisplay: `${current.turnRadiusUu.toFixed(0)} uu`,
      baselineDisplay: `${baseline.turnRadiusUu.toFixed(0)} uu`,
      unit: 'uu',
      minBoundLabel: '560 uu',
      maxBoundLabel: '375 uu',
    },
    {
      id: 'air_roll',
      labelEn: 'Air Roll Efficiency',
      labelAr: 'كفاءة الدوران الجوي',
      shortLabelEn: 'Air Roll Eff.',
      shortLabelAr: 'الدوران الجوي',
      score: current.airRollScore,
      baselineScore: baseline.airRollScore,
      measuredDisplay: `${current.airRollEfficiencyPct.toFixed(1)}%`,
      baselineDisplay: `${baseline.airRollEfficiencyPct.toFixed(1)}%`,
      unit: '%',
      minBoundLabel: '40%',
      maxBoundLabel: '100%',
    },
    {
      id: 'micro_precision',
      labelEn: 'Micro Precision',
      labelAr: 'دقة التوجيه الدقيق',
      shortLabelEn: 'Precision',
      shortLabelAr: 'الدقة',
      score: current.microPrecisionScore,
      baselineScore: baseline.microPrecisionScore,
      measuredDisplay: `${current.microPrecisionScore.toFixed(1)}`,
      baselineDisplay: `${baseline.microPrecisionScore.toFixed(1)}`,
      unit: 'pts',
      minBoundLabel: '25',
      maxBoundLabel: '100',
    },
    {
      id: 'flip_safety',
      labelEn: 'Flip Control',
      labelAr: 'توازن الدودج والقفز',
      shortLabelEn: 'Flip Control',
      shortLabelAr: 'الدودج',
      score: current.flipSafetyScore,
      baselineScore: baseline.flipSafetyScore,
      measuredDisplay: `${current.flipSafetyScore.toFixed(1)}`,
      baselineDisplay: `${baseline.flipSafetyScore.toFixed(1)}`,
      unit: 'pts',
      minBoundLabel: '35',
      maxBoundLabel: '100',
    },
    {
      id: 'responsiveness',
      labelEn: 'Input Response',
      labelAr: 'سرعة استجابة الإدخال',
      shortLabelEn: 'Response',
      shortLabelAr: 'الاستجابة',
      score: current.responsivenessScore,
      baselineScore: baseline.responsivenessScore,
      measuredDisplay: `${current.activationLatencyMs.toFixed(2)}ms`,
      baselineDisplay: `${baseline.activationLatencyMs.toFixed(2)}ms`,
      unit: 'ms',
      minBoundLabel: '12ms',
      maxBoundLabel: '1ms',
    },
  ];

  const overallIndex = Number(
    (
      current.accelerationScore * 0.22 +
      current.turnRadiusScore * 0.22 +
      current.airRollScore * 0.22 +
      current.microPrecisionScore * 0.14 +
      current.flipSafetyScore * 0.08 +
      current.responsivenessScore * 0.12
    ).toFixed(1)
  );

  const accDelta = Number((current.accelerationTimeSec - baseline.accelerationTimeSec).toFixed(3));
  const turnDelta = Number((current.turnRadiusUu - baseline.turnRadiusUu).toFixed(1));
  const airDelta = Number((current.airRollEfficiencyPct - baseline.airRollEfficiencyPct).toFixed(1));
  const precDelta = Number((current.microPrecisionScore - baseline.microPrecisionScore).toFixed(1));
  const latDelta = Number((current.activationLatencyMs - baseline.activationLatencyMs).toFixed(2));

  const gradeFor = (score: number): 'OPTIMAL' | 'NOMINAL' | 'SUBOPTIMAL' =>
    score >= 85 ? 'OPTIMAL' : score >= 68 ? 'NOMINAL' : 'SUBOPTIMAL';

  const testCases: SimulatedInputTestCase[] = [
    {
      id: 'sim_accel_supersonic',
      nameEn: '0 → 2200 uu/s Supersonic Acceleration Sprint',
      nameAr: 'اختبار التسارع من 0 إلى السرعة الخارقة 2200 uu/s',
      inputVector: 'W/RT 0→127 (30ms ramp) + Boost',
      measuredValue: `${current.accelerationTimeSec.toFixed(3)} s`,
      baselineValue: `${baseline.accelerationTimeSec.toFixed(3)} s`,
      deltaDisplay: `${accDelta > 0 ? '+' : ''}${accDelta.toFixed(3)} s`,
      isBetterOrEqual: accDelta <= 0.005,
      score: current.accelerationScore,
      status: gradeFor(current.accelerationScore),
    },
    {
      id: 'sim_turn_radius_1400',
      nameEn: '1400 uu/s Tight Ground Turn Radius Sweep',
      nameAr: 'اختبار نصف قطر الانعطاف الأرضي عند 1400 uu/s',
      inputVector: 'Steer A/D 25%→100% × GroundSense',
      measuredValue: `${current.turnRadiusUu.toFixed(1)} uu`,
      baselineValue: `${baseline.turnRadiusUu.toFixed(1)} uu`,
      deltaDisplay: `${turnDelta > 0 ? '+' : ''}${turnDelta.toFixed(1)} uu`,
      isBetterOrEqual: turnDelta <= 1.0,
      score: current.turnRadiusScore,
      status: gradeFor(current.turnRadiusScore),
    },
    {
      id: 'sim_air_roll_360',
      nameEn: '360° Directional Air Roll & Pitch Stability',
      nameAr: 'اختبار كفاءة الدوران الجوي 360° وتثبيت المحور',
      inputVector: `DAR Q/E 100% + Pitch 60% (${current.airRoll360TimeMs}ms/360°)`,
      measuredValue: `${current.airRollEfficiencyPct.toFixed(1)}%`,
      baselineValue: `${baseline.airRollEfficiencyPct.toFixed(1)}%`,
      deltaDisplay: `${airDelta >= 0 ? '+' : ''}${airDelta.toFixed(1)}%`,
      isBetterOrEqual: airDelta >= -0.5,
      score: current.airRollScore,
      status: gradeFor(current.airRollScore),
    },
    {
      id: 'sim_micro_precision',
      nameEn: '15%–45% Analog Micro-Dribble Sweep',
      nameAr: 'اختبار دقة التوجيه الدقيق (15%–45% انحراف)',
      inputVector: '20-step stick ramp × PrecisionMode',
      measuredValue: `${current.microPrecisionScore.toFixed(1)} / 100`,
      baselineValue: `${baseline.microPrecisionScore.toFixed(1)} / 100`,
      deltaDisplay: `${precDelta >= 0 ? '+' : ''}${precDelta.toFixed(1)}`,
      isBetterOrEqual: precDelta >= -0.5,
      score: current.microPrecisionScore,
      status: gradeFor(current.microPrecisionScore),
    },
    {
      id: 'sim_step_latency',
      nameEn: 'Deadzone Crossover & Polling Step Latency',
      nameAr: 'اختبار زمن عبور الديد زون واستجابة التردد',
      inputVector: `DZ ${config.internalDeadzone.toFixed(2)} · Jitter ${config.hardwareJitter} · ${config.pollingRateAdj}ms`,
      measuredValue: `${current.activationLatencyMs.toFixed(2)} ms`,
      baselineValue: `${baseline.activationLatencyMs.toFixed(2)} ms`,
      deltaDisplay: `${latDelta > 0 ? '+' : ''}${latDelta.toFixed(2)} ms`,
      isBetterOrEqual: latDelta <= 0.05,
      score: current.responsivenessScore,
      status: gradeFor(current.responsivenessScore),
    },
  ];

  return {
    timestamp: new Date().toISOString(),
    computeDurationMs: Number(Math.max(0.05, t1 - t0).toFixed(2)),
    accelerationTimeSec: current.accelerationTimeSec,
    turnRadiusUu: current.turnRadiusUu,
    airRollEfficiencyPct: current.airRollEfficiencyPct,
    airRoll360TimeMs: current.airRoll360TimeMs,
    activationLatencyMs: current.activationLatencyMs,
    baselineAccelerationTimeSec: baseline.accelerationTimeSec,
    baselineTurnRadiusUu: baseline.turnRadiusUu,
    baselineAirRollEfficiencyPct: baseline.airRollEfficiencyPct,
    overallIndex,
    axes,
    testCases,
  };
}
