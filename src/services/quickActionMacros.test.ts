import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCustomQuickMacroFromEvents,
  doesShortcutMatchEvent,
  evaluateCustomMacroFrame,
  evaluateQuickMacroFrame,
  formatKeyboardEventToShortcut,
  getDefaultMacroOrder,
  getDefaultMacroShortcuts,
  getQuickActionMacroSpec,
  normalizeRecordedKey,
  parseKeySequenceString,
  QUICK_ACTION_MACROS,
  reassignMacroShortcut,
  reorderMacroList,
} from './quickActionMacros';
import { INITIAL_MACRO_TIMINGS, INITIAL_PHYSICS_CONFIG } from '../data/initialData';
import { globalTreeSynchronizer } from './treeSynchronizerEngine';

test('QUICK_ACTION_MACROS exposes Instant Kickoff, Half-Flip Recovery, and dynamic timings', () => {
  const ids = QUICK_ACTION_MACROS.map((m) => m.id);
  assert.ok(ids.includes('instant_kickoff'));
  assert.ok(ids.includes('half_flip_recovery'));
  assert.ok(ids.includes('fast_aerial'));
  assert.ok(ids.includes('speedflip_diagonal'));
  assert.ok(ids.includes('chain_wavedash'));

  const customTimings = {
    ...INITIAL_MACRO_TIMINGS,
    forwardSpeedflip: {
      ...INITIAL_MACRO_TIMINGS.forwardSpeedflip,
      cancelHold: INITIAL_MACRO_TIMINGS.forwardSpeedflip.cancelHold + 100,
    },
  };

  const baseDur = getQuickActionMacroSpec('instant_kickoff').getTotalDurationMs(INITIAL_MACRO_TIMINGS);
  const tunedDur = getQuickActionMacroSpec('instant_kickoff').getTotalDurationMs(customTimings);
  assert.equal(tunedDur, baseDur + 100);
});

test('evaluateQuickMacroFrame progresses cleanly through phases and completes at total duration', () => {
  const startSample = evaluateQuickMacroFrame('instant_kickoff', 10, INITIAL_MACRO_TIMINGS, INITIAL_PHYSICS_CONFIG);
  assert.equal(startSample.phaseNameEn, 'Boost Launch');
  assert.equal(startSample.boost, true);
  assert.equal(startSample.isCompleted, false);

  const flipSample = evaluateQuickMacroFrame('instant_kickoff', 135, INITIAL_MACRO_TIMINGS, INITIAL_PHYSICS_CONFIG);
  assert.equal(flipSample.phaseNameEn, 'Diagonal Flip Trigger');
  assert.equal(flipSample.jump, true);

  const halfFlipStart = evaluateQuickMacroFrame('half_flip_recovery', 25, INITIAL_MACRO_TIMINGS, INITIAL_PHYSICS_CONFIG);
  assert.equal(halfFlipStart.phaseNameEn, 'Reverse & Backflip Dodge');
  assert.equal(halfFlipStart.jump, true);
  assert.equal(halfFlipStart.leftTrigger, 1.0);

  const halfFlipCancel = evaluateQuickMacroFrame('half_flip_recovery', 140, INITIAL_MACRO_TIMINGS, INITIAL_PHYSICS_CONFIG);
  assert.equal(halfFlipCancel.phaseNameEn, 'Flip Cancel Snap');
  assert.equal(halfFlipCancel.leftStickY, -1.0);

  const doneSample = evaluateQuickMacroFrame(
    'half_flip_recovery',
    halfFlipStart.totalDurationMs + 50,
    INITIAL_MACRO_TIMINGS,
    INITIAL_PHYSICS_CONFIG
  );
  assert.equal(doneSample.isCompleted, true);
  assert.equal(doneSample.progressPercent, 100);
});

test('Record Sequence captures key inputs, builds custom macro, and plays live telemetry', () => {
  assert.equal(normalizeRecordedKey(' ', 'Space'), 'SPACE');
  assert.equal(normalizeRecordedKey('Shift', 'ShiftLeft'), 'SHIFT');
  assert.equal(normalizeRecordedKey('w', 'KeyW'), 'W');

  const events = parseKeySequenceString('w -> space -> shift -> q', 150);
  assert.equal(events.length, 4);

  const custom = buildCustomQuickMacroFromEvents(events, 'Speedflip Lab', 0);
  assert.ok(custom.id.startsWith('custom_'));
  assert.equal(custom.nameEn, 'Speedflip Lab');
  assert.equal(custom.keySequenceString, 'W → SPACE → SHIFT → Q');
  assert.ok(custom.totalDurationMs >= 500 && custom.totalDurationMs <= 5100);

  const frameAtJump = evaluateCustomMacroFrame(custom, 170, INITIAL_PHYSICS_CONFIG);
  assert.equal(frameAtJump.jump, true);

  const frameAtBoost = evaluateCustomMacroFrame(custom, 320, INITIAL_PHYSICS_CONFIG);
  assert.equal(frameAtBoost.boost, true);

  globalTreeSynchronizer.setCustomQuickMacros([custom]);
  const started = globalTreeSynchronizer.triggerQuickMacro(custom.id);
  assert.equal(started.macroId, custom.id);
  assert.equal(started.rightTrigger, 1.0);
  assert.ok(started.leftStickY < 0);

  globalTreeSynchronizer.cancelQuickMacro();
  globalTreeSynchronizer.setCustomQuickMacros([]);
});

test('globalTreeSynchronizer triggers and cancels quick-action macros in live telemetry', () => {
  const dispatched = globalTreeSynchronizer.triggerQuickMacro('instant_kickoff');
  assert.equal(dispatched.macroId, 'instant_kickoff');

  const snap = globalTreeSynchronizer.getSnapshot();
  assert.ok(snap.activeMacro !== null);
  assert.equal(snap.activeMacro?.macroId, 'instant_kickoff');
  assert.match(snap.controller.gamepadId, /Quick Macro Active:/);
  assert.equal(snap.controller.buttons.b, true);

  globalTreeSynchronizer.cancelQuickMacro();
  const afterCancel = globalTreeSynchronizer.getSnapshot();
  assert.equal(afterCancel.activeMacro, null);
});

test('reorderMacroList moves macros cleanly and preserves all entries', () => {
  const initial = getDefaultMacroOrder();
  assert.equal(initial[0], 'instant_kickoff');
  assert.equal(initial[1], 'half_flip_recovery');

  const reordered = reorderMacroList(initial, 'half_flip_recovery', 'instant_kickoff');
  assert.equal(reordered[0], 'half_flip_recovery');
  assert.equal(reordered[1], 'instant_kickoff');
  assert.equal(reordered.length, initial.length);

  const unchanged = reorderMacroList(reordered, 'fast_aerial', 'fast_aerial');
  assert.deepEqual(unchanged, reordered);
});

test('reassignMacroShortcut assigns, swaps without duplicates, and matches keyboard events', () => {
  const defaults = getDefaultMacroShortcuts();
  assert.equal(defaults.instant_kickoff, 'MB4');
  assert.equal(defaults.half_flip_recovery, 'G4');

  // Assign unassigned shortcut F1 to instant_kickoff
  const withF1 = reassignMacroShortcut(defaults, 'instant_kickoff', 'f1');
  assert.equal(withF1.instant_kickoff, 'F1');

  // Dragging G4 (from half_flip_recovery) onto fast_aerial (G2) swaps G4 and G2 cleanly
  const swapped = reassignMacroShortcut(withF1, 'fast_aerial', 'G4', 'half_flip_recovery');
  assert.equal(swapped.fast_aerial, 'G4');
  assert.equal(swapped.half_flip_recovery, 'G2');

  // Keyboard matching for function keys and modifier combos
  assert.equal(formatKeyboardEventToShortcut({ key: 'F1', code: 'F1' }), 'F1');
  assert.equal(
    formatKeyboardEventToShortcut({ key: '1', code: 'Digit1', altKey: true }),
    'ALT+1'
  );
  assert.equal(doesShortcutMatchEvent('F1', { key: 'F1', code: 'F1' }), true);
  assert.equal(
    doesShortcutMatchEvent('ALT+1', { key: '1', code: 'Digit1', altKey: true }),
    true
  );
  assert.equal(doesShortcutMatchEvent('F1', { key: 'F2', code: 'F2' }), false);
});

