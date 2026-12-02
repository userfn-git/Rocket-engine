import { MacroTimingConfig, PhysicsConfig } from '../types/engine';
import { INITIAL_MACRO_TIMINGS } from '../data/initialData';

export type BuiltInQuickMacroId =
  | 'instant_kickoff'
  | 'half_flip_recovery'
  | 'fast_aerial'
  | 'speedflip_diagonal'
  | 'chain_wavedash';

export type QuickActionMacroId = BuiltInQuickMacroId | string;

export interface RecordedKeyEvent {
  key: string;
  code: string;
  startMs: number;
  durationMs: number;
}

export interface CustomQuickMacroSpec {
  id: string;
  nameEn: string;
  nameAr: string;
  keySequenceString: string;
  events: RecordedKeyEvent[];
  totalDurationMs: number;
  createdAt: string;
  hotkeyLabel: string;
}

export interface QuickActionMacroSpec {
  id: BuiltInQuickMacroId;
  nameEn: string;
  nameAr: string;
  summaryEn: string;
  summaryAr: string;
  hotkeyLabel: string;
  getTotalDurationMs: (timings: MacroTimingConfig) => number;
}

export interface QuickMacroFrameSample {
  macroId: QuickActionMacroId;
  elapsedMs: number;
  totalDurationMs: number;
  progressPercent: number;
  phaseNameEn: string;
  phaseNameAr: string;
  leftStickX: number;
  leftStickY: number;
  rightTrigger: number;
  leftTrigger: number;
  jump: boolean;
  boost: boolean;
  powerslide: boolean;
  airRollLeft: boolean;
  velocityUu: number;
  isCompleted: boolean;
}

export const RECORD_SEQUENCE_DURATION_MS = 5000;
export const CUSTOM_MACROS_STORAGE_KEY = 'fnpro_cockpit_custom_macros_v1';
export const QUICK_MACRO_ORDER_STORAGE_KEY = 'fnpro_cockpit_quick_macro_order_v1';
export const QUICK_MACRO_SHORTCUTS_STORAGE_KEY = 'fnpro_cockpit_quick_macro_shortcuts_v1';

export const AVAILABLE_MACRO_SHORTCUTS: readonly string[] = [
  'MB4',
  'G1',
  'G2',
  'G3',
  'G4',
  'G5',
  'F1',
  'F2',
  'F3',
  'F4',
  'F5',
  'F6',
  'ALT+1',
  'ALT+2',
  'ALT+3',
];

export const QUICK_ACTION_MACROS: readonly QuickActionMacroSpec[] = [
  {
    id: 'instant_kickoff',
    nameEn: 'Instant Kickoff',
    nameAr: 'انطلاقة Kickoff فورية',
    summaryEn: 'Full boost launch into diagonal speedflip and supersonic boost finish.',
    summaryAr: 'انطلاق بتيربو كامل مع سبيد فليب قطري للوصول إلى 2300 uu/s.',
    hotkeyLabel: 'MB4',
    getTotalDurationMs: (t) =>
      Math.max(
        420,
        t.forwardSpeedflip.firstJumpSleep +
          t.forwardSpeedflip.delayBeforeSecond +
          t.forwardSpeedflip.cancelHold +
          280
      ),
  },
  {
    id: 'half_flip_recovery',
    nameEn: 'Half-Flip Recovery',
    nameAr: 'نصف شقلبة للاسترجاع (Half-Flip)',
    summaryEn: 'Backflip dodge with instant upward pitch cancel and 180° air roll snap.',
    summaryAr: 'قفزة خلفية مع إلغاء شقلبة فوري ودوران 180 درجة بالجو.',
    hotkeyLabel: 'G4',
    getTotalDurationMs: (t) =>
      Math.max(380, t.fastAerial.firstJumpSleep + t.fastAerial.flipCancelHold + 240),
  },
  {
    id: 'fast_aerial',
    nameEn: 'Fast Aerial',
    nameAr: 'طيران سريع مزدوج (Fast Aerial)',
    summaryEn: 'Boost-assisted vertical liftoff with back pitch release and double jump.',
    summaryAr: 'إقلاع عمودي بالتيربو مع تحرير المحور وقفزة ثانية بدون Backflip.',
    hotkeyLabel: 'G2',
    getTotalDurationMs: (t) =>
      Math.max(
        320,
        t.fastAerial.firstJumpSleep +
          t.fastAerial.backReleaseSleep +
          t.fastAerial.secondJumpSleep +
          160
      ),
  },
  {
    id: 'speedflip_diagonal',
    nameEn: 'Diagonal Speedflip',
    nameAr: 'سبيد فليب قطري 28°',
    summaryEn: '28° diagonal dodge paired with strict vertical cancel and air-roll land.',
    summaryAr: 'شقلبة قطرية بزاوية 28° مع إلغاء محوري دقيقة وتثبيت العجلات.',
    hotkeyLabel: 'G1',
    getTotalDurationMs: (t) =>
      Math.max(
        340,
        t.leftSpeedflip.firstJumpSleep +
          t.leftSpeedflip.delayBeforeSecond +
          t.leftSpeedflip.cancelHold +
          140
      ),
  },
  {
    id: 'chain_wavedash',
    nameEn: 'Chain Wave-Dash',
    nameAr: 'سلسلة Wave-Dash متتابعة',
    summaryEn: 'Low hop, nose pitch tilt, and rapid ground-contact powerslide flip.',
    summaryAr: 'قفزة منخفضة مع إمالة مقدمة السيارة وضربة Wave-Dash مع درفت.',
    hotkeyLabel: 'G3',
    getTotalDurationMs: (t) =>
      Math.max(
        300,
        t.chainDash.jump1Sleep +
          t.chainDash.fallDelay +
          t.chainDash.jump2Sleep +
          t.chainDash.releaseDelay +
          80
      ),
  },
];

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function normalizeRecordedKey(key: string, code?: string): string {
  const c = (code || '').trim();
  const k = (key || '').trim();
  if (c === 'Space' || k === ' ' || k.toLowerCase() === 'space' || k.toLowerCase() === 'spacebar') {
    return 'SPACE';
  }
  if (c === 'ShiftLeft' || c === 'ShiftRight' || k.toLowerCase() === 'shift') {
    return 'SHIFT';
  }
  if (c === 'ControlLeft' || c === 'ControlRight' || k.toLowerCase() === 'control' || k.toLowerCase() === 'ctrl') {
    return 'CTRL';
  }
  if (c === 'AltLeft' || c === 'AltRight' || k.toLowerCase() === 'alt') {
    return 'ALT';
  }
  if (k === 'ArrowUp' || c === 'ArrowUp' || k.toUpperCase() === 'UP') return 'UP';
  if (k === 'ArrowDown' || c === 'ArrowDown' || k.toUpperCase() === 'DOWN') return 'DOWN';
  if (k === 'ArrowLeft' || c === 'ArrowLeft' || k.toUpperCase() === 'LEFT') return 'LEFT';
  if (k === 'ArrowRight' || c === 'ArrowRight' || k.toUpperCase() === 'RIGHT') return 'RIGHT';
  if (k.length === 1) return k.toUpperCase();
  if (c.startsWith('Key') && c.length === 4) return c.slice(3).toUpperCase();
  return (k || c || 'KEY').toUpperCase().slice(0, 12);
}

export function parseKeySequenceString(
  sequenceStr: string,
  stepMs: number = 140
): RecordedKeyEvent[] {
  const safeStep = clamp(Math.round(stepMs), 50, 500);
  const tokens = sequenceStr
    .split(/[\s,→>+;|/-]+/)
    .map((tok) => tok.trim())
    .filter((tok) => tok.length > 0)
    .slice(0, 32);

  return tokens.map((tok, index) => {
    const normalized = normalizeRecordedKey(tok);
    return {
      key: normalized,
      code: normalized === 'SPACE' ? 'Space' : normalized.length === 1 ? `Key${normalized}` : normalized,
      startMs: index * safeStep,
      durationMs: Math.max(80, safeStep - 20),
    };
  });
}

export function buildCustomQuickMacroFromEvents(
  events: RecordedKeyEvent[],
  customName?: string,
  existingCount: number = 0
): CustomQuickMacroSpec {
  const cleaned = events
    .filter((ev) => ev && ev.key && ev.key.trim().length > 0)
    .map((ev) => ({
      key: normalizeRecordedKey(ev.key, ev.code),
      code: ev.code || ev.key,
      startMs: clamp(Math.round(ev.startMs), 0, RECORD_SEQUENCE_DURATION_MS),
      durationMs: clamp(Math.round(ev.durationMs), 50, RECORD_SEQUENCE_DURATION_MS),
    }))
    .sort((a, b) => a.startMs - b.startMs)
    .slice(0, 64);

  const firstStart = cleaned.length > 0 ? cleaned[0].startMs : 0;
  const shifted = cleaned.map((ev) => ({
    ...ev,
    startMs: Math.max(0, ev.startMs - firstStart),
  }));

  const maxEnd = shifted.reduce((acc, ev) => Math.max(acc, ev.startMs + ev.durationMs), 0);
  const totalDurationMs = clamp(maxEnd + 60, 260, RECORD_SEQUENCE_DURATION_MS + 100);
  const keySequenceString = shifted.map((ev) => ev.key).join(' → ');
  const idx = existingCount + 1;
  const trimmedName = (customName || '').trim().slice(0, 48);

  return {
    id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    nameEn: trimmedName || `Custom Sequence #${idx}`,
    nameAr: trimmedName || `تسلسل مخصص #${idx}`,
    keySequenceString,
    events: shifted,
    totalDurationMs,
    createdAt: new Date().toISOString(),
    hotkeyLabel: `C${idx}`,
  };
}

export function evaluateCustomMacroFrame(
  customSpec: CustomQuickMacroSpec,
  elapsedMs: number,
  physics?: PhysicsConfig
): QuickMacroFrameSample {
  const totalDurationMs = Math.max(200, customSpec.totalDurationMs);
  const safeElapsed = Math.max(0, elapsedMs);
  const isCompleted = safeElapsed >= totalDurationMs;
  const clampedElapsed = Math.min(safeElapsed, totalDurationMs);
  const progressPercent = Math.round(clamp((clampedElapsed / totalDurationMs) * 100, 0, 100));
  const maxVel = clamp(physics?.supersonicVelocity ?? 2300, 2200, 2300);

  const activeEvents = customSpec.events.filter(
    (ev) => clampedElapsed >= ev.startMs && clampedElapsed <= ev.startMs + ev.durationMs
  );

  let leftStickX = 0;
  let leftStickY = 0;
  let rightTrigger = 0.25;
  let leftTrigger = 0;
  let jump = false;
  let boost = false;
  let powerslide = false;
  let airRollLeft = false;

  for (const ev of activeEvents) {
    const k = ev.key;
    if (k === 'W' || k === 'UP') {
      rightTrigger = 1.0;
      leftStickY = Math.max(-1.0, leftStickY - 0.92);
    } else if (k === 'S' || k === 'DOWN') {
      leftTrigger = 1.0;
      leftStickY = Math.min(1.0, leftStickY + 0.92);
    } else if (k === 'A' || k === 'LEFT') {
      leftStickX = Math.max(-1.0, leftStickX - 0.95);
    } else if (k === 'D' || k === 'RIGHT') {
      leftStickX = Math.min(1.0, leftStickX + 0.95);
    } else if (k === 'Q') {
      airRollLeft = true;
    } else if (k === 'E') {
      leftStickX = Math.min(1.0, leftStickX + 0.55);
    } else if (k === 'SPACE') {
      jump = true;
    } else if (k === 'SHIFT' || k === 'RMB' || k === 'LMB') {
      boost = true;
      rightTrigger = 1.0;
    } else if (k === 'ALT' || k === 'CTRL') {
      powerslide = true;
    } else {
      rightTrigger = Math.max(rightTrigger, 0.85);
    }
  }

  const activeKeysLabel =
    activeEvents.length > 0
      ? activeEvents.map((e) => e.key).join(' + ')
      : customSpec.keySequenceString || 'Custom Sequence';

  const velocityUu = Math.round(
    clamp(
      boost ? 1850 + (progressPercent / 100) * (maxVel - 1850) : 1380 + (progressPercent / 100) * 620,
      900,
      maxVel
    )
  );

  return {
    macroId: customSpec.id,
    elapsedMs: clampedElapsed,
    totalDurationMs,
    progressPercent,
    phaseNameEn: activeEvents.length > 0 ? `Keys: ${activeKeysLabel}` : 'Sequence Transition',
    phaseNameAr: activeEvents.length > 0 ? `المفاتيح: ${activeKeysLabel}` : 'انتقال التسلسل المسجل',
    leftStickX: clamp(leftStickX, -1, 1),
    leftStickY: clamp(leftStickY, -1, 1),
    rightTrigger,
    leftTrigger,
    jump,
    boost,
    powerslide,
    airRollLeft,
    velocityUu,
    isCompleted,
  };
}

export function loadCustomQuickMacros(): CustomQuickMacroSpec[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_MACROS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomQuickMacroSpec =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.nameEn === 'string' &&
        Array.isArray(item.events) &&
        typeof item.totalDurationMs === 'number'
    );
  } catch {
    return [];
  }
}

export function saveCustomQuickMacros(items: CustomQuickMacroSpec[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_MACROS_STORAGE_KEY, JSON.stringify(items.slice(0, 24)));
  } catch {}
}

export function getDefaultMacroOrder(): BuiltInQuickMacroId[] {
  return QUICK_ACTION_MACROS.map((m) => m.id);
}

export function getDefaultMacroShortcuts(): Record<string, string> {
  const map: Record<string, string> = {};
  for (const m of QUICK_ACTION_MACROS) {
    map[m.id] = m.hotkeyLabel;
  }
  return map;
}

export function normalizeShortcutLabel(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function reorderMacroList<T extends string>(
  currentOrder: readonly T[],
  sourceId: T,
  targetId: T
): T[] {
  if (sourceId === targetId) return [...currentOrder];
  const next = [...currentOrder];
  const fromIdx = next.indexOf(sourceId);
  const toIdx = next.indexOf(targetId);
  if (fromIdx === -1 || toIdx === -1) return next;
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export function reassignMacroShortcut(
  currentMap: Record<string, string>,
  targetMacroId: string,
  nextShortcutRaw: string,
  sourceMacroId?: string
): Record<string, string> {
  const nextShortcut = normalizeShortcutLabel(nextShortcutRaw);
  if (!nextShortcut) return { ...currentMap };

  const updated: Record<string, string> = { ...currentMap };
  const previousTargetShortcut = updated[targetMacroId];

  // Find if another macro already holds nextShortcut
  const existingHolderId =
    sourceMacroId && sourceMacroId !== targetMacroId && updated[sourceMacroId] === nextShortcut
      ? sourceMacroId
      : Object.keys(updated).find(
          (id) => id !== targetMacroId && normalizeShortcutLabel(updated[id] || '') === nextShortcut
        );

  updated[targetMacroId] = nextShortcut;

  if (existingHolderId) {
    if (previousTargetShortcut) {
      updated[existingHolderId] = previousTargetShortcut;
    } else {
      delete updated[existingHolderId];
    }
  }

  return updated;
}

export function formatKeyboardEventToShortcut(e: {
  key: string;
  code: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
}): string {
  const parts: string[] = [];
  const lowerKey = (e.key || '').toLowerCase();
  if (e.ctrlKey && lowerKey !== 'control') parts.push('CTRL');
  if (e.altKey && lowerKey !== 'alt') parts.push('ALT');
  if (e.shiftKey && lowerKey !== 'shift' && !/^F\d+$/i.test(e.key)) parts.push('SHIFT');

  let baseKey = '';
  if (/^F([1-9]|1[0-2])$/i.test(e.key)) {
    baseKey = e.key.toUpperCase();
  } else if (e.code && e.code.startsWith('Digit') && e.code.length === 6) {
    baseKey = e.code.slice(5);
  } else if (e.code && e.code.startsWith('Key') && e.code.length === 4) {
    baseKey = e.code.slice(3).toUpperCase();
  } else {
    baseKey = normalizeRecordedKey(e.key, e.code);
  }

  if (!baseKey || ['CTRL', 'ALT', 'SHIFT'].includes(baseKey)) {
    return baseKey || '';
  }

  return parts.length > 0 ? `${parts.join('+')}+${baseKey}` : baseKey;
}

export function doesShortcutMatchEvent(
  assignedShortcut: string,
  e: {
    key: string;
    code: string;
    altKey?: boolean;
    ctrlKey?: boolean;
    shiftKey?: boolean;
  }
): boolean {
  const normalized = normalizeShortcutLabel(assignedShortcut);
  if (!normalized) return false;
  const pressed = formatKeyboardEventToShortcut(e);
  return normalized === pressed;
}

export function loadQuickMacroOrder(): BuiltInQuickMacroId[] {
  const defaults = getDefaultMacroOrder();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(QUICK_MACRO_ORDER_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return defaults;
    const validSet = new Set<BuiltInQuickMacroId>(defaults);
    const filtered = parsed.filter((id): id is BuiltInQuickMacroId => validSet.has(id));
    for (const defId of defaults) {
      if (!filtered.includes(defId)) filtered.push(defId);
    }
    return filtered;
  } catch {
    return defaults;
  }
}

export function saveQuickMacroOrder(order: readonly BuiltInQuickMacroId[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(QUICK_MACRO_ORDER_STORAGE_KEY, JSON.stringify(order));
  } catch {}
}

export function loadQuickMacroShortcuts(): Record<string, string> {
  const defaults = getDefaultMacroShortcuts();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(QUICK_MACRO_SHORTCUTS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return defaults;
    const merged: Record<string, string> = { ...defaults };
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && v.trim().length > 0) {
        merged[k] = normalizeShortcutLabel(v);
      }
    }
    return merged;
  } catch {
    return defaults;
  }
}

export function saveQuickMacroShortcuts(shortcuts: Record<string, string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(QUICK_MACRO_SHORTCUTS_STORAGE_KEY, JSON.stringify(shortcuts));
  } catch {}
}

export function getQuickActionMacroSpec(
  id: QuickActionMacroId,
  customMacros: CustomQuickMacroSpec[] = []
): QuickActionMacroSpec {
  const builtIn = QUICK_ACTION_MACROS.find((m) => m.id === id);
  if (builtIn) return builtIn;
  const custom = customMacros.find((m) => m.id === id);
  if (custom) {
    return {
      id: custom.id as BuiltInQuickMacroId,
      nameEn: custom.nameEn,
      nameAr: custom.nameAr,
      summaryEn: `Recorded keys: ${custom.keySequenceString}`,
      summaryAr: `تسلسل مسجل: ${custom.keySequenceString}`,
      hotkeyLabel: custom.hotkeyLabel,
      getTotalDurationMs: () => custom.totalDurationMs,
    };
  }
  return QUICK_ACTION_MACROS[0];
}

export function evaluateQuickMacroFrame(
  macroId: QuickActionMacroId,
  elapsedMs: number,
  timings: MacroTimingConfig = INITIAL_MACRO_TIMINGS,
  physics?: PhysicsConfig,
  customMacros: CustomQuickMacroSpec[] = []
): QuickMacroFrameSample {
  const customSpec = customMacros.find((m) => m.id === macroId);
  if (customSpec) {
    return evaluateCustomMacroFrame(customSpec, elapsedMs, physics);
  }

  const spec = QUICK_ACTION_MACROS.find((m) => m.id === macroId) || QUICK_ACTION_MACROS[0];
  const totalDurationMs = spec.getTotalDurationMs(timings);
  const safeElapsed = Math.max(0, elapsedMs);
  const isCompleted = safeElapsed >= totalDurationMs;
  const clampedElapsed = Math.min(safeElapsed, totalDurationMs);
  const progressPercent = Math.round(clamp((clampedElapsed / totalDurationMs) * 100, 0, 100));
  const maxVel = clamp(physics?.supersonicVelocity ?? 2300, 2200, 2300);

  if (macroId === 'instant_kickoff') {
    const tJump1 = 120;
    const tJump2 = tJump1 + timings.forwardSpeedflip.firstJumpSleep + timings.forwardSpeedflip.delayBeforeSecond;
    const tCancelEnd = tJump2 + timings.forwardSpeedflip.cancelHold;

    if (clampedElapsed < tJump1) {
      return {
        macroId,
        elapsedMs: clampedElapsed,
        totalDurationMs,
        progressPercent,
        phaseNameEn: 'Boost Launch',
        phaseNameAr: 'إطلاق التيربو الأولي',
        leftStickX: 0.12,
        leftStickY: -0.95,
        rightTrigger: 1.0,
        leftTrigger: 0,
        jump: false,
        boost: true,
        powerslide: false,
        airRollLeft: false,
        velocityUu: Math.round(1150 + (clampedElapsed / tJump1) * 550),
        isCompleted,
      };
    }
    if (clampedElapsed < tJump2) {
      return {
        macroId,
        elapsedMs: clampedElapsed,
        totalDurationMs,
        progressPercent,
        phaseNameEn: 'Diagonal Flip Trigger',
        phaseNameAr: 'تنفيذ الشقلبة القطرية',
        leftStickX: -0.47,
        leftStickY: -0.88,
        rightTrigger: 1.0,
        leftTrigger: 0,
        jump: true,
        boost: true,
        powerslide: false,
        airRollLeft: true,
        velocityUu: 1940,
        isCompleted,
      };
    }
    if (clampedElapsed < tCancelEnd) {
      return {
        macroId,
        elapsedMs: clampedElapsed,
        totalDurationMs,
        progressPercent,
        phaseNameEn: 'Pitch Cancel Hold',
        phaseNameAr: 'إلغاء المحور الرأسي',
        leftStickX: -0.18,
        leftStickY: 0.96,
        rightTrigger: 1.0,
        leftTrigger: 0,
        jump: false,
        boost: true,
        powerslide: false,
        airRollLeft: true,
        velocityUu: Math.min(maxVel, 2210),
        isCompleted,
      };
    }
    return {
      macroId,
      elapsedMs: clampedElapsed,
      totalDurationMs,
      progressPercent,
      phaseNameEn: 'Supersonic Recovery Land',
      phaseNameAr: 'هبوط بسرعة السوبر سونيك',
      leftStickX: 0,
      leftStickY: -0.25,
      rightTrigger: 1.0,
      leftTrigger: 0,
      jump: false,
      boost: true,
      powerslide: true,
      airRollLeft: false,
      velocityUu: maxVel,
      isCompleted,
    };
  }

  if (macroId === 'half_flip_recovery') {
    const tBackflip = 110;
    const tCancelEnd = tBackflip + timings.fastAerial.flipCancelHold;
    if (clampedElapsed < tBackflip) {
      return {
        macroId,
        elapsedMs: clampedElapsed,
        totalDurationMs,
        progressPercent,
        phaseNameEn: 'Reverse & Backflip Dodge',
        phaseNameAr: 'رجوع للخلف + قفزة خلفية',
        leftStickX: 0,
        leftStickY: 0.98,
        rightTrigger: 0,
        leftTrigger: 1.0,
        jump: true,
        boost: false,
        powerslide: false,
        airRollLeft: false,
        velocityUu: 1280,
        isCompleted,
      };
    }
    if (clampedElapsed < tCancelEnd) {
      return {
        macroId,
        elapsedMs: clampedElapsed,
        totalDurationMs,
        progressPercent,
        phaseNameEn: 'Flip Cancel Snap',
        phaseNameAr: 'إلغاء الشقلبة للأمام',
        leftStickX: 0,
        leftStickY: -1.0,
        rightTrigger: 0.85,
        leftTrigger: 0,
        jump: false,
        boost: true,
        powerslide: false,
        airRollLeft: false,
        velocityUu: 1860,
        isCompleted,
      };
    }
    return {
      macroId,
      elapsedMs: clampedElapsed,
      totalDurationMs,
      progressPercent,
      phaseNameEn: '180° Air-Roll Alignment',
      phaseNameAr: 'دوران Air-Roll 180° للهبوط',
      leftStickX: -0.22,
      leftStickY: -0.9,
      rightTrigger: 1.0,
      leftTrigger: 0,
      jump: false,
      boost: true,
      powerslide: true,
      airRollLeft: true,
      velocityUu: 2140,
      isCompleted,
    };
  }

  if (macroId === 'fast_aerial') {
    const tFirst = timings.fastAerial.firstJumpSleep;
    const tNeutral = tFirst + timings.fastAerial.backReleaseSleep;
    if (clampedElapsed < tFirst) {
      return {
        macroId,
        elapsedMs: clampedElapsed,
        totalDurationMs,
        progressPercent,
        phaseNameEn: 'Pitch Up + Jump 1',
        phaseNameAr: 'رفع المقدمة + القفزة الأولى',
        leftStickX: 0,
        leftStickY: 0.94,
        rightTrigger: 1.0,
        leftTrigger: 0,
        jump: true,
        boost: true,
        powerslide: false,
        airRollLeft: false,
        velocityUu: 1750,
        isCompleted,
      };
    }
    if (clampedElapsed < tNeutral) {
      return {
        macroId,
        elapsedMs: clampedElapsed,
        totalDurationMs,
        progressPercent,
        phaseNameEn: 'Axis Neutral Release',
        phaseNameAr: 'تصفير المحور قبل القفزة الثانية',
        leftStickX: 0,
        leftStickY: 0,
        rightTrigger: 1.0,
        leftTrigger: 0,
        jump: false,
        boost: true,
        powerslide: false,
        airRollLeft: false,
        velocityUu: 1960,
        isCompleted,
      };
    }
    return {
      macroId,
      elapsedMs: clampedElapsed,
      totalDurationMs,
      progressPercent,
      phaseNameEn: 'Double Jump Altitude Boost',
      phaseNameAr: 'القفزة الثانية والارتفاع بالتيربو',
      leftStickX: 0.08,
      leftStickY: 0.72,
      rightTrigger: 1.0,
      leftTrigger: 0,
      jump: clampedElapsed < tNeutral + timings.fastAerial.secondJumpSleep,
      boost: true,
      powerslide: false,
      airRollLeft: false,
      velocityUu: 2190,
      isCompleted,
    };
  }

  if (macroId === 'speedflip_diagonal') {
    const tFlip = timings.leftSpeedflip.firstJumpSleep + timings.leftSpeedflip.delayBeforeSecond;
    const tCancel = tFlip + timings.leftSpeedflip.cancelHold;
    if (clampedElapsed < tFlip) {
      return {
        macroId,
        elapsedMs: clampedElapsed,
        totalDurationMs,
        progressPercent,
        phaseNameEn: '28° Diagonal Dodge',
        phaseNameAr: 'شقلبة قطرية بزاوية 28°',
        leftStickX: -0.47,
        leftStickY: -0.88,
        rightTrigger: 1.0,
        leftTrigger: 0,
        jump: true,
        boost: true,
        powerslide: false,
        airRollLeft: true,
        velocityUu: 1980,
        isCompleted,
      };
    }
    if (clampedElapsed < tCancel) {
      return {
        macroId,
        elapsedMs: clampedElapsed,
        totalDurationMs,
        progressPercent,
        phaseNameEn: 'Opposite Vector Cancel',
        phaseNameAr: 'إلغاء فوري بالمتجه المعاكس',
        leftStickX: 0.14,
        leftStickY: 0.98,
        rightTrigger: 1.0,
        leftTrigger: 0,
        jump: false,
        boost: true,
        powerslide: false,
        airRollLeft: true,
        velocityUu: maxVel,
        isCompleted,
      };
    }
    return {
      macroId,
      elapsedMs: clampedElapsed,
      totalDurationMs,
      progressPercent,
      phaseNameEn: 'Powerslide Wheel Lock',
      phaseNameAr: 'تثبيت العجلات مع الدرفت',
      leftStickX: 0,
      leftStickY: 0,
      rightTrigger: 1.0,
      leftTrigger: 0,
      jump: false,
      boost: true,
      powerslide: true,
      airRollLeft: false,
      velocityUu: maxVel,
      isCompleted,
    };
  }

  // chain_wavedash
  const tHopEnd = timings.chainDash.jump1Sleep + timings.chainDash.fallDelay;
  const tDashEnd = tHopEnd + timings.chainDash.jump2Sleep;
  if (clampedElapsed < tHopEnd) {
    return {
      macroId,
      elapsedMs: clampedElapsed,
      totalDurationMs,
      progressPercent,
      phaseNameEn: 'Micro-Hop & Pitch Prep',
      phaseNameAr: 'قفزة منخفضة وتجهيز الميلان',
      leftStickX: 0.2,
      leftStickY: 0.65,
      rightTrigger: 1.0,
      leftTrigger: 0,
      jump: clampedElapsed < timings.chainDash.jump1Sleep,
      boost: true,
      powerslide: true,
      airRollLeft: false,
      velocityUu: 1890,
      isCompleted,
    };
  }
  if (clampedElapsed < tDashEnd) {
    return {
      macroId,
      elapsedMs: clampedElapsed,
      totalDurationMs,
      progressPercent,
      phaseNameEn: 'Front Wave-Dash Snap',
      phaseNameAr: 'ضربة Wave-Dash لحظة التلامس',
      leftStickX: 0.45,
      leftStickY: -0.95,
      rightTrigger: 1.0,
      leftTrigger: 0,
      jump: true,
      boost: true,
      powerslide: true,
      airRollLeft: false,
      velocityUu: 2225,
      isCompleted,
    };
  }
  return {
    macroId,
    elapsedMs: clampedElapsed,
    totalDurationMs,
    progressPercent,
    phaseNameEn: 'Drift Chain Boost Finish',
    phaseNameAr: 'استمرار الدرفت وسحب التسارع',
    leftStickX: -0.3,
    leftStickY: -0.6,
    rightTrigger: 1.0,
    leftTrigger: 0,
    jump: false,
    boost: true,
    powerslide: true,
    airRollLeft: false,
    velocityUu: maxVel,
    isCompleted,
  };
}
