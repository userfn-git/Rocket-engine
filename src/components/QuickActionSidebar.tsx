import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Circle,
  GripVertical,
  Keyboard,
  Play,
  RotateCcw,
  Square,
  Trash2,
  Zap,
} from 'lucide-react';
import { Language, MacroTimingConfig } from '../types/engine';
import { INITIAL_MACRO_TIMINGS } from '../data/initialData';
import {
  AVAILABLE_MACRO_SHORTCUTS,
  buildCustomQuickMacroFromEvents,
  BuiltInQuickMacroId,
  CustomQuickMacroSpec,
  formatKeyboardEventToShortcut,
  normalizeRecordedKey,
  normalizeShortcutLabel,
  QUICK_ACTION_MACROS,
  QuickActionMacroId,
  QuickActionMacroSpec,
  QuickMacroFrameSample,
  RECORD_SEQUENCE_DURATION_MS,
  RecordedKeyEvent,
} from '../services/quickActionMacros';

export interface QuickActionSidebarProps {
  language: Language;
  macroTimings?: MacroTimingConfig;
  activeMacro: QuickMacroFrameSample | null;
  onScreenInputsEnabled: boolean;
  onToggleOnScreenInputs: (nextEnabled: boolean) => void;
  onTriggerMacro: (macroId: QuickActionMacroId) => void;
  onCancelMacro: () => void;
  macroOrder: BuiltInQuickMacroId[];
  macroShortcuts: Record<string, string>;
  onReorderMacros: (sourceId: BuiltInQuickMacroId, targetId: BuiltInQuickMacroId) => void;
  onReassignShortcut: (targetMacroId: string, shortcut: string, sourceMacroId?: string) => void;
  onResetMacroLayout: () => void;
  onRecordingStateChange?: (recording: boolean) => void;
  customMacros: CustomQuickMacroSpec[];
  onSaveCustomMacro: (macro: CustomQuickMacroSpec) => void;
  onDeleteCustomMacro: (macroId: string) => void;
  lastTriggeredId?: QuickActionMacroId | null;
  triggerCount?: number;
}

type DragPayload =
  | { kind: 'macro-reorder'; macroId: BuiltInQuickMacroId }
  | { kind: 'shortcut'; shortcut: string; sourceMacroId?: string };

const CAPTURE_PAD_KEYS: readonly { key: string; code: string; label: string }[] = [
  { key: 'w', code: 'KeyW', label: 'W' },
  { key: 'a', code: 'KeyA', label: 'A' },
  { key: 's', code: 'KeyS', label: 'S' },
  { key: 'd', code: 'KeyD', label: 'D' },
  { key: 'q', code: 'KeyQ', label: 'Q' },
  { key: 'e', code: 'KeyE', label: 'E' },
  { key: ' ', code: 'Space', label: 'SPACE' },
  { key: 'Shift', code: 'ShiftLeft', label: 'SHIFT' },
];

export const QuickActionSidebar: React.FC<QuickActionSidebarProps> = ({
  language,
  macroTimings,
  activeMacro,
  onScreenInputsEnabled,
  onToggleOnScreenInputs,
  onTriggerMacro,
  onCancelMacro,
  macroOrder,
  macroShortcuts,
  onReorderMacros,
  onReassignShortcut,
  onResetMacroLayout,
  onRecordingStateChange,
  customMacros,
  onSaveCustomMacro,
  onDeleteCustomMacro,
  lastTriggeredId = null,
  triggerCount = 0,
}) => {
  const isAr = language === 'ar';
  const effectiveTimings = macroTimings || INITIAL_MACRO_TIMINGS;

  const [isRecording, setIsRecording] = useState(false);
  const [remainingMs, setRemainingMs] = useState(RECORD_SEQUENCE_DURATION_MS);
  const [capturedEvents, setCapturedEvents] = useState<RecordedKeyEvent[]>([]);
  const [customNameInput, setCustomNameInput] = useState('');
  const [recorderNotice, setRecorderNotice] = useState<string | null>(null);

  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [dragOverMacroId, setDragOverMacroId] = useState<string | null>(null);
  const [customShortcutChip, setCustomShortcutChip] = useState<string>('F9');
  const [listeningMacroId, setListeningMacroId] = useState<string | null>(null);
  const dragPayloadRef = useRef<DragPayload | null>(null);

  useEffect(() => {
    onRecordingStateChange?.(isRecording);
  }, [isRecording, onRecordingStateChange]);

  const recordingStartedAtRef = useRef<number>(0);
  const openPressesRef = useRef<Map<string, { key: string; code: string; startMs: number }>>(new Map());
  const capturedRef = useRef<RecordedKeyEvent[]>([]);
  const customNameRef = useRef<string>('');
  const customMacrosCountRef = useRef<number>(customMacros.length);
  const nameInputElRef = useRef<HTMLInputElement | null>(null);

  customNameRef.current = customNameInput;
  customMacrosCountRef.current = customMacros.length;

  const finalizeRecording = useCallback(
    (shouldSave: boolean) => {
      const now = Date.now();
      const elapsedAtStop = Math.min(
        RECORD_SEQUENCE_DURATION_MS,
        Math.max(0, now - recordingStartedAtRef.current)
      );

      const finalized: RecordedKeyEvent[] = [...capturedRef.current];
      openPressesRef.current.forEach((press) => {
        finalized.push({
          key: press.key,
          code: press.code,
          startMs: press.startMs,
          durationMs: Math.max(85, elapsedAtStop - press.startMs),
        });
      });
      openPressesRef.current.clear();
      setIsRecording(false);
      setRemainingMs(RECORD_SEQUENCE_DURATION_MS);

      if (!shouldSave) {
        capturedRef.current = [];
        setCapturedEvents([]);
        setRecorderNotice(isAr ? 'تم إلغاء التسجيل.' : 'Recording cancelled.');
        return;
      }

      if (finalized.length === 0) {
        capturedRef.current = [];
        setCapturedEvents([]);
        setRecorderNotice(
          isAr
            ? 'لم يتم التقاط أي مفاتيح خلال الـ 5 ثوانٍ. اضغط المفاتيح أثناء التسجيل.'
            : 'No key inputs captured during the 5s window. Press keys while recording.'
        );
        return;
      }

      const newMacro = buildCustomQuickMacroFromEvents(
        finalized,
        customNameRef.current,
        customMacrosCountRef.current
      );
      capturedRef.current = [];
      setCapturedEvents([]);
      setCustomNameInput('');
      setRecorderNotice(
        isAr
          ? `تم حفظ "${newMacro.nameAr}" (${newMacro.events.length} إدخالات)`
          : `Saved "${newMacro.nameEn}" (${newMacro.events.length} inputs)`
      );
      onSaveCustomMacro(newMacro);
    },
    [isAr, onSaveCustomMacro]
  );

  const startRecording = () => {
    setRecorderNotice(null);
    capturedRef.current = [];
    openPressesRef.current.clear();
    setCapturedEvents([]);
    recordingStartedAtRef.current = Date.now();
    setRemainingMs(RECORD_SEQUENCE_DURATION_MS);
    setIsRecording(true);
    nameInputElRef.current?.blur();
  };

  const appendTapKey = (key: string, code: string) => {
    if (!isRecording) return;
    const elapsed = Math.min(
      RECORD_SEQUENCE_DURATION_MS,
      Math.max(0, Date.now() - recordingStartedAtRef.current)
    );
    const normalized = normalizeRecordedKey(key, code);
    const event: RecordedKeyEvent = {
      key: normalized,
      code,
      startMs: elapsed,
      durationMs: 120,
    };
    capturedRef.current = [...capturedRef.current, event];
    setCapturedEvents(capturedRef.current);
  };

  // Live 5-second countdown & keyboard listener
  useEffect(() => {
    if (!isRecording) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      const normalized = normalizeRecordedKey(e.key, e.code);
      const elapsed = Math.min(
        RECORD_SEQUENCE_DURATION_MS,
        Math.max(0, Date.now() - recordingStartedAtRef.current)
      );
      const pressId = e.code || normalized;
      if (!openPressesRef.current.has(pressId)) {
        openPressesRef.current.set(pressId, {
          key: normalized,
          code: e.code || normalized,
          startMs: elapsed,
        });
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const normalized = normalizeRecordedKey(e.key, e.code);
      const pressId = e.code || normalized;
      const open = openPressesRef.current.get(pressId);
      if (!open) return;
      openPressesRef.current.delete(pressId);
      const elapsed = Math.min(
        RECORD_SEQUENCE_DURATION_MS,
        Math.max(0, Date.now() - recordingStartedAtRef.current)
      );
      const completed: RecordedKeyEvent = {
        key: open.key,
        code: open.code,
        startMs: open.startMs,
        durationMs: Math.max(85, elapsed - open.startMs),
      };
      capturedRef.current = [...capturedRef.current, completed];
      setCapturedEvents(capturedRef.current);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    const intervalId = window.setInterval(() => {
      const elapsed = Date.now() - recordingStartedAtRef.current;
      const left = Math.max(0, RECORD_SEQUENCE_DURATION_MS - elapsed);
      setRemainingMs(left);
      if (left <= 0) {
        window.clearInterval(intervalId);
        finalizeRecording(true);
      }
    }, 50);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.clearInterval(intervalId);
    };
  }, [isRecording, finalizeRecording]);

  const activeBuiltIn: QuickActionMacroSpec | undefined = activeMacro
    ? QUICK_ACTION_MACROS.find((m) => m.id === activeMacro.macroId)
    : undefined;
  const activeCustom: CustomQuickMacroSpec | undefined = activeMacro
    ? customMacros.find((m) => m.id === activeMacro.macroId)
    : undefined;
  const activeName = activeBuiltIn
    ? isAr
      ? activeBuiltIn.nameAr
      : activeBuiltIn.nameEn
    : activeCustom
    ? isAr
      ? activeCustom.nameAr
      : activeCustom.nameEn
    : undefined;

  const lastBuiltIn = lastTriggeredId
    ? QUICK_ACTION_MACROS.find((m) => m.id === lastTriggeredId)
    : undefined;
  const lastCustom = lastTriggeredId
    ? customMacros.find((m) => m.id === lastTriggeredId)
    : undefined;
  const lastName = lastBuiltIn
    ? isAr
      ? lastBuiltIn.nameAr
      : lastBuiltIn.nameEn
    : lastCustom
    ? isAr
      ? lastCustom.nameAr
      : lastCustom.nameEn
    : undefined;

  const liveCapturedSequence = [
    ...capturedEvents.map((e) => e.key),
    ...Array.from(openPressesRef.current.values()).map((e) => e.key),
  ].join(' → ');

  const remainingSecondsText = (remainingMs / 1000).toFixed(1);
  const recordProgressPercent = Math.round(
    ((RECORD_SEQUENCE_DURATION_MS - remainingMs) / RECORD_SEQUENCE_DURATION_MS) * 100
  );

  // Listen for direct click-to-rebind key press when a macro badge is armed
  useEffect(() => {
    if (!listeningMacroId) return;
    const handleRebindKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setListeningMacroId(null);
        return;
      }
      const next = formatKeyboardEventToShortcut(e);
      if (!next || ['CTRL', 'ALT', 'SHIFT'].includes(next)) return;
      onReassignShortcut(listeningMacroId, next);
      setListeningMacroId(null);
    };
    window.addEventListener('keydown', handleRebindKey, { capture: true });
    return () => window.removeEventListener('keydown', handleRebindKey, { capture: true });
  }, [listeningMacroId, onReassignShortcut]);

  const orderedBuiltInMacros: QuickActionMacroSpec[] = macroOrder
    .map((id) => QUICK_ACTION_MACROS.find((m) => m.id === id))
    .filter((m): m is QuickActionMacroSpec => Boolean(m));

  const readDropPayload = (e: React.DragEvent): DragPayload | null => {
    try {
      const raw = e.dataTransfer.getData('application/json') || e.dataTransfer.getData('text/plain');
      if (raw && raw.startsWith('{')) {
        const parsed = JSON.parse(raw) as DragPayload;
        if (parsed && (parsed.kind === 'macro-reorder' || parsed.kind === 'shortcut')) {
          return parsed;
        }
      }
    } catch {}
    return dragPayloadRef.current;
  };

  const beginDrag = (e: React.DragEvent, payload: DragPayload) => {
    dragPayloadRef.current = payload;
    setDragPayload(payload);
    try {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('application/json', JSON.stringify(payload));
      e.dataTransfer.setData(
        'text/plain',
        payload.kind === 'shortcut' ? payload.shortcut : payload.macroId
      );
    } catch {}
  };

  const endDrag = () => {
    dragPayloadRef.current = null;
    setDragPayload(null);
    setDragOverMacroId(null);
  };

  const handleDropOnMacro = (e: React.DragEvent, targetMacroId: string, isBuiltIn: boolean) => {
    e.preventDefault();
    const payload = readDropPayload(e);
    endDrag();
    if (!payload) return;

    if (payload.kind === 'shortcut') {
      onReassignShortcut(targetMacroId, payload.shortcut, payload.sourceMacroId);
      return;
    }

    if (payload.kind === 'macro-reorder' && isBuiltIn) {
      onReorderMacros(payload.macroId, targetMacroId as BuiltInQuickMacroId);
    }
  };

  const assignedShortcutsLookup = new Map<string, string>();
  for (const [mId, sc] of Object.entries(macroShortcuts)) {
    const norm = normalizeShortcutLabel(sc);
    if (norm) assignedShortcutsLookup.set(norm, mId);
  }

  return (
    <aside
      aria-label={isAr ? 'شريط الإجراءات السريعة' : 'Quick Action Sidebar'}
      data-testid="quick-action-sidebar"
      className="w-full xl:w-80 shrink-0 bg-[#040714] border border-slate-800 rounded-2xl p-4 space-y-4 shadow-lg"
    >
      {/* Header */}
      <div className="space-y-1 border-b border-slate-800/80 pb-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
            <Zap className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
            <span>{isAr ? 'الإجراءات السريعة' : 'Quick Actions'}</span>
          </h2>
          <span
            className="text-[11px] font-mono tabular-nums text-slate-400"
            data-testid="quick-action-trigger-count"
          >
            {isAr ? `${triggerCount} تشغيل` : `${triggerCount} runs`}
          </span>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          {isAr
            ? 'تشغيل ماكرو حلقة اللعب مباشرة بنقرة واحدة أو تسجيل تسلسل مفاتيح مخصص.'
            : 'Trigger timed game-loop macros in the 1000Hz loop or record a custom sequence.'}
        </p>
      </div>

      {/* On-Screen Inputs Enable / Disable Toggle */}
      <div className="rounded-xl border border-slate-800 bg-[#070d1d] p-3 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span
              id="onscreen-inputs-label"
              className="text-xs font-semibold text-slate-100 block"
            >
              {isAr ? 'أزرار الإدخال على الشاشة' : 'On-Screen Inputs'}
            </span>
            <span
              className={`text-[11px] font-medium ${
                onScreenInputsEnabled ? 'text-emerald-400' : 'text-amber-400'
              }`}
              data-testid="onscreen-inputs-state"
            >
              {onScreenInputsEnabled
                ? isAr
                  ? 'مفعّل — جاهز للتشغيل'
                  : 'Enabled'
                : isAr
                ? 'معطّل — مقفل للأمان'
                : 'Disabled'}
            </span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={onScreenInputsEnabled}
            aria-labelledby="onscreen-inputs-label"
            onClick={() => onToggleOnScreenInputs(!onScreenInputsEnabled)}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              onScreenInputsEnabled
                ? 'bg-cyan-600 border-cyan-400/70'
                : 'bg-slate-800 border-slate-600'
            }`}
          >
            <span className="sr-only">
              {isAr ? 'تبديل تفعيل أزرار الإدخال على الشاشة' : 'Toggle on-screen macro inputs'}
            </span>
            <span
              aria-hidden="true"
              className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-150 ${
                onScreenInputsEnabled
                  ? isAr
                    ? '-translate-x-6'
                    : 'translate-x-6'
                  : isAr
                  ? '-translate-x-1'
                  : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <p className="text-[11px] text-slate-400 leading-snug">
          {onScreenInputsEnabled
            ? isAr
              ? 'الأزرار نشطة وترسل تسلسل الماكرو فوراً إلى المحرك.'
              : 'Buttons are active and inject sequences immediately on click.'
            : isAr
            ? 'تم قفل الأزرار لمنع الضغط غير المقصود أثناء اللعب.'
            : 'Macro trigger buttons are locked to prevent accidental clicks.'}
        </p>
      </div>

      {/* Record Sequence (5s Key Capture) */}
      <div
        className="rounded-xl border border-slate-800 bg-[#070d1d] p-3 space-y-2.5"
        data-testid="record-sequence-panel"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-100">
            {isAr ? 'تسجيل تسلسل مخصص (5 ثوانٍ)' : 'Record Sequence (5s)'}
          </span>
          {isRecording && (
            <span
              dir="ltr"
              data-testid="record-sequence-countdown"
              className="text-[11px] font-mono tabular-nums font-bold text-rose-400"
            >
              REC · {remainingSecondsText}s
            </span>
          )}
        </div>

        {!isRecording ? (
          <div className="space-y-2">
            <input
              ref={nameInputElRef}
              type="text"
              value={customNameInput}
              onChange={(e) => setCustomNameInput(e.target.value)}
              maxLength={48}
              placeholder={isAr ? 'اسم الماكرو المخصص (اختياري)...' : 'Custom macro name (optional)...'}
              aria-label={isAr ? 'اسم الماكرو المخصص' : 'Custom macro name'}
              data-testid="custom-macro-name-input"
              className="w-full rounded-lg bg-[#030611] border border-slate-700 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
            <button
              type="button"
              onClick={startRecording}
              data-testid="record-sequence-btn"
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/35 hover:bg-rose-900/45 text-rose-200 text-xs font-bold px-4 py-2 transition-colors cursor-pointer"
            >
              <Circle className="w-3.5 h-3.5 fill-rose-500 text-rose-400 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'تسجيل تسلسل (5 ثوانٍ)' : 'Record Sequence (5s)'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-rose-500 transition-all duration-75"
                style={{ width: `${recordProgressPercent}%` }}
              />
            </div>

            <div
              dir="ltr"
              data-testid="recorded-keys-preview"
              className="min-h-[34px] rounded-lg bg-[#030611] border border-rose-500/30 px-2.5 py-1.5 text-[11px] font-mono text-cyan-200 flex items-center flex-wrap gap-1"
            >
              {liveCapturedSequence || (
                <span className="text-slate-500">
                  {isAr ? 'اضغط أي مفاتيح الآن...' : 'Press keyboard keys or tap below...'}
                </span>
              )}
            </div>

            {/* Interactive Capture Pads for Touch / Mouse / Keyboard Users */}
            <div className="grid grid-cols-4 gap-1.5">
              {CAPTURE_PAD_KEYS.map((pad) => (
                <button
                  key={pad.code}
                  type="button"
                  onClick={() => appendTapKey(pad.key, pad.code)}
                  data-testid={`capture-pad-${pad.label.toLowerCase()}`}
                  className="min-h-[32px] rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-400 hover:bg-slate-800 text-[11px] font-mono font-bold text-slate-200 cursor-pointer active:scale-95 transition-all"
                >
                  {pad.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => finalizeRecording(true)}
                data-testid="record-sequence-save-btn"
                className="min-h-[38px] rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3 py-1.5 cursor-pointer transition-colors"
              >
                {isAr ? 'حفظ الآن' : 'Stop & Save'}
              </button>
              <button
                type="button"
                onClick={() => finalizeRecording(false)}
                data-testid="record-sequence-cancel-btn"
                className="min-h-[38px] rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold px-3 py-1.5 cursor-pointer transition-colors"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </div>
        )}

        {recorderNotice && (
          <p className="text-[11px] text-cyan-300 leading-snug" data-testid="recorder-notice">
            {recorderNotice}
          </p>
        )}
      </div>

      {/* Drag & Drop Shortcut Palette & Reorder Controls */}
      <div
        className="rounded-xl border border-slate-800 bg-[#070d1d] p-3 space-y-2.5"
        data-testid="shortcut-palette-tray"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
            <Keyboard className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
            <span>{isAr ? 'سحب وترتيب الاختصارات' : 'Drag Order & Shortcuts'}</span>
          </span>
          <button
            type="button"
            onClick={onResetMacroLayout}
            data-testid="reset-macro-layout-btn"
            className="min-h-[30px] inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-300 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>{isAr ? 'افتراضي' : 'Reset'}</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-400 leading-snug">
          {isAr
            ? 'اسحب أي مفتاح اختصار وأفلته على زر الماكرو، أو اسحب مقبض الماكرو لإعادة الترتيب.'
            : 'Drag a shortcut chip onto any macro to rebind, or drag a macro handle to reorder.'}
        </p>

        <div className="flex flex-wrap gap-1.5" dir="ltr">
          {AVAILABLE_MACRO_SHORTCUTS.map((sc) => {
            const ownerId = assignedShortcutsLookup.get(normalizeShortcutLabel(sc));
            return (
              <div
                key={sc}
                draggable
                onDragStart={(e) => beginDrag(e, { kind: 'shortcut', shortcut: sc, sourceMacroId: ownerId })}
                onDragEnd={endDrag}
                data-testid={`draggable-shortcut-${sc}`}
                title={ownerId ? `${sc} -> ${ownerId}` : `${sc} (Unassigned)`}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg border font-mono text-[11px] font-bold select-none cursor-grab active:cursor-grabbing inline-flex items-center gap-1.5 transition-colors ${
                  ownerId
                    ? 'border-cyan-500/45 bg-cyan-950/45 text-cyan-200 hover:border-cyan-400'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-400/70'
                }`}
              >
                <span>{sc}</span>
              </div>
            );
          })}

          {/* Custom Key Capture Draggable Chip */}
          <div className="flex items-center gap-1">
            <input
              type="text"
              readOnly
              value={customShortcutChip}
              onKeyDown={(e) => {
                e.preventDefault();
                const formatted = formatKeyboardEventToShortcut(e);
                if (formatted && !['CTRL', 'ALT', 'SHIFT'].includes(formatted)) {
                  setCustomShortcutChip(formatted);
                }
              }}
              data-testid="custom-shortcut-capture-input"
              aria-label={isAr ? 'التقاط مفتاح اختصار مخصص' : 'Capture custom shortcut key'}
              title={isAr ? 'انقر واضغط أي مفتاح لالتقاطه' : 'Focus and press any key to set'}
              className="w-16 min-h-[30px] rounded-lg border border-indigo-500/40 bg-[#030611] px-2 py-1 text-center font-mono text-[11px] font-bold text-indigo-200 focus:outline-none focus:border-indigo-400"
            />
            <div
              draggable
              onDragStart={(e) =>
                beginDrag(e, {
                  kind: 'shortcut',
                  shortcut: customShortcutChip,
                  sourceMacroId: assignedShortcutsLookup.get(normalizeShortcutLabel(customShortcutChip)),
                })
              }
              onDragEnd={endDrag}
              data-testid="draggable-shortcut-custom"
              className="min-h-[30px] px-2 py-1 rounded-lg border border-indigo-500/50 bg-indigo-950/50 text-indigo-200 font-mono text-[11px] font-bold cursor-grab active:cursor-grabbing select-none"
            >
              {isAr ? 'اسحب' : 'Drag'}
            </div>
          </div>
        </div>
      </div>

      {/* One-Click Built-in Macro Trigger Buttons (Draggable + Droppable) */}
      <div
        className="space-y-2"
        role="group"
        aria-label={isAr ? 'أزرار تشغيل الماكرو' : 'Game-Loop Macro Triggers'}
        data-testid="builtin-macros-list"
      >
        {orderedBuiltInMacros.map((macro, index) => {
          const durationMs = macro.getTotalDurationMs(effectiveTimings);
          const isRunning = activeMacro?.macroId === macro.id;
          const assignedShortcut = macroShortcuts[macro.id] || macro.hotkeyLabel;
          const isDropHovered = dragOverMacroId === macro.id;
          const isRebindingHere = listeningMacroId === macro.id;

          return (
            <div
              key={macro.id}
              draggable
              onDragStart={(e) => {
                // Only initiate macro reorder if the drag did not start on the inner shortcut badge
                const targetEl = e.target as HTMLElement | null;
                if (targetEl?.closest('[data-shortcut-draggable="true"]')) return;
                beginDrag(e, { kind: 'macro-reorder', macroId: macro.id });
              }}
              onDragEnd={endDrag}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverMacroId !== macro.id) {
                  setDragOverMacroId(macro.id);
                }
              }}
              onDragLeave={() => {
                if (dragOverMacroId === macro.id) setDragOverMacroId(null);
              }}
              onDrop={(e) => handleDropOnMacro(e, macro.id, true)}
              data-testid={`macro-row-${macro.id}`}
              className={`rounded-xl border transition-all duration-150 ${
                isDropHovered
                  ? 'border-cyan-400 bg-cyan-950/35 ring-1 ring-cyan-400/50'
                  : !onScreenInputsEnabled
                  ? 'border-slate-800/70 bg-slate-900/40'
                  : isRunning
                  ? 'border-cyan-400 bg-cyan-950/60'
                  : 'border-slate-800 bg-[#070d1d] hover:border-cyan-500/60'
              }`}
            >
              <div className="flex items-stretch gap-1 p-1.5">
                {/* Drag Handle + Accessible Up/Down Reorder */}
                <div className="flex flex-col items-center justify-between gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => {
                      if (index > 0) onReorderMacros(macro.id, orderedBuiltInMacros[index - 1].id);
                    }}
                    data-testid={`macro-move-up-${macro.id}`}
                    aria-label={isAr ? `نقل ${macro.nameAr} للأعلى` : `Move ${macro.nameEn} up`}
                    className="w-6 h-5 flex items-center justify-center rounded text-slate-500 hover:text-cyan-300 hover:bg-slate-800/80 disabled:opacity-25 cursor-pointer disabled:cursor-default"
                  >
                    <ArrowUp className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <span
                    data-testid={`macro-drag-handle-${macro.id}`}
                    title={isAr ? 'اسحب لإعادة الترتيب' : 'Drag to reorder'}
                    className="w-6 flex-1 flex items-center justify-center text-slate-500 hover:text-cyan-300 cursor-grab active:cursor-grabbing"
                  >
                    <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <button
                    type="button"
                    disabled={index === orderedBuiltInMacros.length - 1}
                    onClick={() => {
                      if (index < orderedBuiltInMacros.length - 1) {
                        onReorderMacros(macro.id, orderedBuiltInMacros[index + 1].id);
                      }
                    }}
                    data-testid={`macro-move-down-${macro.id}`}
                    aria-label={isAr ? `نقل ${macro.nameAr} للأسفل` : `Move ${macro.nameEn} down`}
                    className="w-6 h-5 flex items-center justify-center rounded text-slate-500 hover:text-cyan-300 hover:bg-slate-800/80 disabled:opacity-25 cursor-pointer disabled:cursor-default"
                  >
                    <ArrowDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>

                {/* Main Trigger Button */}
                <button
                  type="button"
                  disabled={!onScreenInputsEnabled}
                  onClick={() => onTriggerMacro(macro.id)}
                  aria-pressed={isRunning}
                  data-testid={`quick-macro-btn-${macro.id}`}
                  className={`flex-1 min-w-0 min-h-[44px] rounded-lg px-2 py-1.5 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    !onScreenInputsEnabled
                      ? 'text-slate-500 opacity-60 cursor-not-allowed'
                      : isRunning
                      ? 'text-white cursor-pointer'
                      : 'text-slate-100 cursor-pointer'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold flex items-start gap-1.5 min-w-0 leading-snug">
                      <Play
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          !onScreenInputsEnabled
                            ? 'text-slate-600'
                            : isRunning
                            ? 'text-cyan-300'
                            : 'text-cyan-400'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{isAr ? macro.nameAr : macro.nameEn}</span>
                    </span>
                    <span
                      dir="ltr"
                      className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0 whitespace-nowrap pt-0.5"
                    >
                      {durationMs}ms
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400 leading-snug line-clamp-2">
                    {isAr ? macro.summaryAr : macro.summaryEn}
                  </p>
                </button>

                {/* Draggable / Click-to-Rebind Shortcut Slot */}
                <button
                  type="button"
                  draggable
                  data-shortcut-draggable="true"
                  onDragStart={(e) => {
                    e.stopPropagation();
                    beginDrag(e, {
                      kind: 'shortcut',
                      shortcut: assignedShortcut,
                      sourceMacroId: macro.id,
                    });
                  }}
                  onDragEnd={endDrag}
                  onClick={() =>
                    setListeningMacroId((prev) => (prev === macro.id ? null : macro.id))
                  }
                  data-testid={`macro-shortcut-badge-${macro.id}`}
                  title={
                    isAr
                      ? 'اسحب لنقل الاختصار أو انقر واضغط مفتاحاً جديداً'
                      : 'Drag to swap shortcut or click and press a key'
                  }
                  className={`min-w-[54px] px-2 py-1 rounded-lg border font-mono text-[11px] font-bold self-center cursor-grab active:cursor-grabbing shrink-0 transition-colors ${
                    isRebindingHere
                      ? 'border-amber-400 bg-amber-950/60 text-amber-200 animate-pulse'
                      : 'border-cyan-500/35 bg-slate-900/90 hover:border-cyan-400 text-cyan-300'
                  }`}
                >
                  {isRebindingHere ? (isAr ? 'مفتاح...' : 'KEY...') : assignedShortcut}
                </button>
              </div>

              {isDropHovered && dragPayload && (
                <div className="px-3 pb-1.5 text-[10px] font-mono text-cyan-300">
                  {dragPayload.kind === 'shortcut'
                    ? isAr
                      ? `أفلت لتعيين الاختصار: ${dragPayload.shortcut}`
                      : `Drop to assign shortcut: ${dragPayload.shortcut}`
                    : isAr
                    ? 'أفلت لإعادة الترتيب هنا'
                    : 'Drop to reorder here'}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Saved Custom Recorded Macros */}
      {customMacros.length > 0 && (
        <div className="space-y-2 border-t border-slate-800/80 pt-3" data-testid="custom-macros-list">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-semibold text-slate-200">
              {isAr ? 'الماكرو المخصص المسجل' : 'Custom Recorded Macros'}
            </span>
            <span className="font-mono tabular-nums">{customMacros.length}</span>
          </div>
          {customMacros.map((custom) => {
            const isRunning = activeMacro?.macroId === custom.id;
            const customShortcut = macroShortcuts[custom.id] || custom.hotkeyLabel;
            const isDropHovered = dragOverMacroId === custom.id;
            const isRebindingHere = listeningMacroId === custom.id;
            return (
              <div
                key={custom.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverMacroId !== custom.id) setDragOverMacroId(custom.id);
                }}
                onDragLeave={() => {
                  if (dragOverMacroId === custom.id) setDragOverMacroId(null);
                }}
                onDrop={(e) => handleDropOnMacro(e, custom.id, false)}
                data-testid={`macro-row-${custom.id}`}
                className={`flex items-stretch gap-1.5 rounded-xl border p-1 transition-all ${
                  isDropHovered
                    ? 'border-emerald-400 bg-emerald-950/30'
                    : 'border-transparent'
                }`}
              >
                <button
                  type="button"
                  disabled={!onScreenInputsEnabled}
                  onClick={() => onTriggerMacro(custom.id)}
                  aria-pressed={isRunning}
                  data-testid={`custom-macro-btn-${custom.id}`}
                  className={`flex-1 min-w-0 min-h-[44px] rounded-xl border px-3 py-2 text-start transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    !onScreenInputsEnabled
                      ? 'border-slate-800/70 bg-slate-900/40 text-slate-500 opacity-55 cursor-not-allowed'
                      : isRunning
                      ? 'border-emerald-400 bg-emerald-950/50 text-white cursor-pointer'
                      : 'border-slate-800 bg-[#070d1d] hover:border-emerald-500/60 hover:bg-[#0b152d] text-slate-100 cursor-pointer'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold leading-snug truncate">
                      {isAr ? custom.nameAr : custom.nameEn}
                    </span>
                    <span
                      dir="ltr"
                      className="text-[11px] font-mono tabular-nums text-emerald-400 shrink-0 whitespace-nowrap"
                    >
                      {customShortcut} · {custom.totalDurationMs}ms
                    </span>
                  </div>
                  <p dir="ltr" className="mt-1 text-[11px] font-mono text-slate-400 truncate">
                    {custom.keySequenceString}
                  </p>
                </button>
                <button
                  type="button"
                  draggable
                  data-shortcut-draggable="true"
                  onDragStart={(e) => {
                    e.stopPropagation();
                    beginDrag(e, {
                      kind: 'shortcut',
                      shortcut: customShortcut,
                      sourceMacroId: custom.id,
                    });
                  }}
                  onDragEnd={endDrag}
                  onClick={() =>
                    setListeningMacroId((prev) => (prev === custom.id ? null : custom.id))
                  }
                  data-testid={`macro-shortcut-badge-${custom.id}`}
                  className={`min-w-[44px] rounded-xl border font-mono text-[11px] font-bold px-2 cursor-grab active:cursor-grabbing ${
                    isRebindingHere
                      ? 'border-amber-400 bg-amber-950/60 text-amber-200 animate-pulse'
                      : 'border-slate-800 bg-[#070d1d] hover:border-emerald-400 text-emerald-300'
                  }`}
                >
                  {isRebindingHere ? '...' : customShortcut}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteCustomMacro(custom.id)}
                  aria-label={
                    isAr ? `حذف ${custom.nameAr}` : `Delete ${custom.nameEn}`
                  }
                  data-testid={`delete-custom-macro-${custom.id}`}
                  className="min-w-[40px] rounded-xl border border-slate-800 bg-[#070d1d] hover:border-rose-500/50 hover:bg-rose-950/40 text-slate-400 hover:text-rose-300 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Live Execution / Idle State Readout */}
      <div
        className="rounded-xl border border-slate-800 bg-[#030611] p-3 space-y-2"
        aria-live="polite"
        data-testid="quick-action-status"
      >
        {activeMacro && activeName ? (
          <>
            <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
              <span className="font-bold text-cyan-300 leading-snug">{activeName}</span>
              <span
                dir="ltr"
                className="font-mono tabular-nums text-[11px] text-emerald-400 shrink-0 whitespace-nowrap"
              >
                {activeMacro.progressPercent}% · {activeMacro.velocityUu} uu/s
              </span>
            </div>
            <div className="text-[11px] text-slate-300">
              {isAr ? activeMacro.phaseNameAr : activeMacro.phaseNameEn}
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-all duration-75"
                style={{ width: `${activeMacro.progressPercent}%` }}
              />
            </div>
            <button
              type="button"
              onClick={onCancelMacro}
              className="w-full min-h-[40px] mt-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/40 hover:bg-rose-900/50 text-rose-200 text-xs font-semibold px-4 py-2 cursor-pointer transition-colors"
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isAr ? 'إيقاف الماكرو النشط' : 'Stop Active Macro'}</span>
            </button>
          </>
        ) : lastName ? (
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
            <span className="truncate">
              {isAr ? 'آخر تنفيذ:' : 'Last completed:'}{' '}
              <strong className="text-slate-200 font-semibold">{lastName}</strong>
            </span>
            <span className="font-mono tabular-nums text-emerald-400 shrink-0">
              {isAr ? 'مكتمل' : 'Done'}
            </span>
          </div>
        ) : (
          <p className="text-[11px] text-slate-400">
            {onScreenInputsEnabled
              ? isAr
                ? 'جاهز — اختر أي ماكرو لتشغيله في الحلقة الحية.'
                : 'Ready — click any macro above to inject into the live loop.'
              : isAr
              ? 'أزرار الإدخال على الشاشة معطلة حالياً.'
              : 'On-screen macro inputs are currently disabled.'}
          </p>
        )}
      </div>
    </aside>
  );
};
