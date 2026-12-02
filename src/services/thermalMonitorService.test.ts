import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  clampThermalThresholds,
  createInitialThermalTransitionState,
  DEFAULT_THERMAL_THRESHOLDS,
  detectThermalTransitions,
  evaluateThermalSnapshot,
  ThermalSensorReading,
} from './thermalMonitorService';

function makeReading(cpuTempC: number, gpuTempC: number, timestampMs = 1000): ThermalSensorReading {
  return {
    timestamp: new Date(timestampMs).toISOString(),
    timestampMs,
    cpuTempC,
    gpuTempC,
    cpuLoadPct: 45,
    gpuLoadPct: 52,
    cpuModel: 'Test CPU',
    gpuModel: 'Test GPU',
    cpuSource: 'LINUX_SYSFS:x86_pkg_temp',
    gpuSource: 'NVIDIA_SMI',
    zones: [],
  };
}

test('ThermalMonitorService evaluates NORMAL, WARNING, and CRITICAL thresholds accurately', () => {
  const thresholds = clampThermalThresholds({
    cpuWarningC: 78,
    cpuCriticalC: 88,
    gpuWarningC: 76,
    gpuCriticalC: 85,
  });

  const normalEval = evaluateThermalSnapshot(makeReading(62.5, 58.0), thresholds);
  assert.equal(normalEval.overallSeverity, 'NORMAL');
  assert.equal(normalEval.hasActiveAlert, false);
  assert.equal(normalEval.cpu.headroomToWarningC, 15.5);

  const warnEval = evaluateThermalSnapshot(makeReading(80.2, 65.0), thresholds);
  assert.equal(warnEval.overallSeverity, 'WARNING');
  assert.equal(warnEval.hasActiveAlert, true);
  assert.equal(warnEval.cpu.severity, 'WARNING');
  assert.equal(warnEval.cpu.deltaOverWarningC, 2.2);
  assert.equal(warnEval.gpu.severity, 'NORMAL');

  const critEval = evaluateThermalSnapshot(makeReading(79.0, 87.4), thresholds);
  assert.equal(critEval.overallSeverity, 'CRITICAL');
  assert.equal(critEval.hasActiveAlert, true);
  assert.equal(critEval.gpu.severity, 'CRITICAL');
  assert.equal(critEval.gpu.deltaOverCriticalC, 2.4);
});

test('detectThermalTransitions emits deduplicated alerts on breach, escalation, thermal climb, and recovery', () => {
  const thresholds = DEFAULT_THERMAL_THRESHOLDS;
  let state = createInitialThermalTransitionState();

  // 1. Nominal reading -> no alerts
  const r1 = makeReading(58, 55, 1000);
  const t1 = detectThermalTransitions({
    reading: r1,
    evaluation: evaluateThermalSnapshot(r1, thresholds),
    prevState: state,
  });
  assert.equal(t1.notifications.length, 0);
  state = t1.nextState;

  // 2. CPU crosses WARNING (79.5°C >= 78°C) -> emits 1 CPU WARNING alert
  const r2 = makeReading(79.5, 57, 2000);
  const t2 = detectThermalTransitions({
    reading: r2,
    evaluation: evaluateThermalSnapshot(r2, thresholds),
    prevState: state,
  });
  assert.equal(t2.notifications.length, 1);
  assert.equal(t2.notifications[0].sensor, 'CPU');
  assert.equal(t2.notifications[0].kind, 'WARNING');
  state = t2.nextState;

  // 3. Steady temperature (80.0°C, < 2°C climb) -> deduplicated, 0 new alerts
  const r3 = makeReading(80.0, 58, 3000);
  const t3 = detectThermalTransitions({
    reading: r3,
    evaluation: evaluateThermalSnapshot(r3, thresholds),
    prevState: state,
  });
  assert.equal(t3.notifications.length, 0);
  state = t3.nextState;

  // 4. CPU escalates to CRITICAL (89.2°C >= 88°C) & GPU crosses WARNING (77.0°C) -> emits 2 alerts
  const r4 = makeReading(89.2, 77.0, 4000);
  const t4 = detectThermalTransitions({
    reading: r4,
    evaluation: evaluateThermalSnapshot(r4, thresholds),
    prevState: state,
  });
  assert.equal(t4.notifications.length, 2);
  assert.equal(t4.notifications.some((n) => n.sensor === 'CPU' && n.kind === 'CRITICAL'), true);
  assert.equal(t4.notifications.some((n) => n.sensor === 'GPU' && n.kind === 'WARNING'), true);
  state = t4.nextState;

  // 5. Both cool back down below safe limits -> emits 2 RESOLVED notifications
  const r5 = makeReading(64.0, 61.0, 5000);
  const t5 = detectThermalTransitions({
    reading: r5,
    evaluation: evaluateThermalSnapshot(r5, thresholds),
    prevState: state,
  });
  assert.equal(t5.notifications.length, 2);
  assert.equal(t5.notifications.every((n) => n.kind === 'RESOLVED'), true);
});

test('HardwareHealthDashboard integrates ThermalSensorAlertPanel and server exposes /api/hardware/thermals with zero fake noise', () => {
  const hwSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/HardwareHealthDashboard.tsx'),
    'utf8'
  );
  const panelSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ThermalSensorAlertPanel.tsx'),
    'utf8'
  );
  const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');

  assert.match(hwSrc, /ThermalSensorAlertPanel/);
  assert.match(panelSrc, /role="alert"/);
  assert.match(panelSrc, /thermal-active-alert-banner/);
  assert.doesNotMatch(panelSrc, /Math\.sin|Math\.cos|Math\.random/);
  assert.match(serverSrc, /\/api\/hardware\/thermals/);
});
