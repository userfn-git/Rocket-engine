import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CLASSIC_ESPORTS_PHYSICS_CONFIG } from '../data/initialData';
import { runPhysicsBenchmarkSuite } from '../utils/physicsBenchmarkEngine';
import { PhysicsConfig } from '../types/engine';

test('PhysicsBenchmarkEngine produces 100% deterministic metrics and 6 bounded radar axes', () => {
  const runA = runPhysicsBenchmarkSuite(CLASSIC_ESPORTS_PHYSICS_CONFIG);
  const runB = runPhysicsBenchmarkSuite(CLASSIC_ESPORTS_PHYSICS_CONFIG);

  assert.equal(runA.accelerationTimeSec, runB.accelerationTimeSec);
  assert.equal(runA.turnRadiusUu, runB.turnRadiusUu);
  assert.equal(runA.airRollEfficiencyPct, runB.airRollEfficiencyPct);
  assert.equal(runA.airRoll360TimeMs, runB.airRoll360TimeMs);
  assert.equal(runA.activationLatencyMs, runB.activationLatencyMs);
  assert.equal(runA.overallIndex, runB.overallIndex);

  assert.equal(runA.axes.length, 6, 'Radar chart must expose exactly 6 normalized axes');
  const axisIds = runA.axes.map((a) => a.id);
  assert.deepEqual(axisIds, [
    'acceleration',
    'turn_radius',
    'air_roll',
    'micro_precision',
    'flip_safety',
    'responsiveness',
  ]);

  for (const axis of runA.axes) {
    assert.ok(axis.score >= 0 && axis.score <= 100, `Axis ${axis.id} score must be within 0..100`);
    assert.ok(
      axis.baselineScore >= 0 && axis.baselineScore <= 100,
      `Axis ${axis.id} baselineScore must be within 0..100`
    );
  }

  assert.equal(runA.testCases.length, 5, 'Benchmark suite must run 5 simulated input tests');
  assert.ok(runA.accelerationTimeSec > 0.8 && runA.accelerationTimeSec < 3.5);
  assert.ok(runA.turnRadiusUu > 300 && runA.turnRadiusUu < 1500);
  assert.ok(runA.airRollEfficiencyPct >= 0 && runA.airRollEfficiencyPct <= 100);
});

test('PhysicsBenchmarkEngine responds accurately to PhysicsConfig parameter changes', () => {
  const baseline = runPhysicsBenchmarkSuite(CLASSIC_ESPORTS_PHYSICS_CONFIG);

  // Higher internalDeadzone + slower polling degrades acceleration time and activation latency
  const sluggishConfig: PhysicsConfig = {
    ...CLASSIC_ESPORTS_PHYSICS_CONFIG,
    internalDeadzone: 0.25,
    pollingRateAdj: 8.0,
    groundSense: 0.8,
  };
  const sluggish = runPhysicsBenchmarkSuite(sluggishConfig);
  assert.ok(
    sluggish.accelerationTimeSec > baseline.accelerationTimeSec,
    `Expected higher accelerationTimeSec (${sluggish.accelerationTimeSec}) > baseline (${baseline.accelerationTimeSec})`
  );
  assert.ok(
    sluggish.activationLatencyMs > baseline.activationLatencyMs,
    `Expected higher activationLatencyMs (${sluggish.activationLatencyMs}) > baseline (${baseline.activationLatencyMs})`
  );
  assert.ok(
    sluggish.turnRadiusUu > baseline.turnRadiusUu,
    `Expected wider turn radius (${sluggish.turnRadiusUu}) > baseline (${baseline.turnRadiusUu})`
  );

  // Excessive aerialSense + extreme curveExponent degrades air roll efficiency due to overshoot
  const jitteryAerialConfig: PhysicsConfig = {
    ...CLASSIC_ESPORTS_PHYSICS_CONFIG,
    aerialSense: 2.5,
    curveExponent: 0.55,
  };
  const jittery = runPhysicsBenchmarkSuite(jitteryAerialConfig);
  assert.ok(
    jittery.airRollEfficiencyPct < baseline.airRollEfficiencyPct,
    `Expected lower airRollEfficiencyPct (${jittery.airRollEfficiencyPct}) < baseline (${baseline.airRollEfficiencyPct})`
  );
});

test('PhysicsBenchmark component uses D3.js radar chart, avoids Math.random, and is mounted in ClassicProEngine', () => {
  const compPath = path.resolve(process.cwd(), 'src/components/PhysicsBenchmark.tsx');
  const enginePath = path.resolve(process.cwd(), 'src/utils/physicsBenchmarkEngine.ts');
  const classicPath = path.resolve(process.cwd(), 'src/components/ClassicProEngine.tsx');

  const compSource = fs.readFileSync(compPath, 'utf8');
  const engineSource = fs.readFileSync(enginePath, 'utf8');
  const classicSource = fs.readFileSync(classicPath, 'utf8');

  assert.match(compSource, /import \* as d3 from 'd3'/, 'PhysicsBenchmark must import D3.js');
  assert.match(compSource, /physics-benchmark-d3-radar/, 'PhysicsBenchmark must expose D3 radar SVG testid');
  assert.doesNotMatch(compSource, /Math\.random\(/, 'PhysicsBenchmark must not fabricate random numbers');
  assert.doesNotMatch(engineSource, /Math\.random\(/, 'physicsBenchmarkEngine must not fabricate random numbers');
  assert.doesNotMatch(engineSource, /Math\.sin\(/, 'physicsBenchmarkEngine must not fabricate sine waves');

  assert.match(classicSource, /import \{ PhysicsBenchmark \} from '\.\/PhysicsBenchmark'/);
  assert.match(classicSource, /<PhysicsBenchmark\b/);
  assert.match(classicSource, /physics_benchmark/);
});
