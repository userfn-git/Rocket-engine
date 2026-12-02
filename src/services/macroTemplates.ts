import {
  MacroMechanicCategory,
  MacroTemplate,
  MacroTimingConfig,
  PhysicsConfig,
} from '../types/engine';
import { INITIAL_MACRO_TIMINGS } from '../data/initialData';

export const MACRO_MECHANIC_CATEGORIES: readonly MacroMechanicCategory[] = [
  'Speedflip',
  'Fast Aerial',
  'Half-Flip',
  'Wave-Dash',
  'Flip Reset',
  'Custom',
];

function cloneMacroTimings(src: MacroTimingConfig): MacroTimingConfig {
  return {
    fastAerial: { ...src.fastAerial },
    forwardSpeedflip: { ...src.forwardSpeedflip },
    leftSpeedflip: { ...src.leftSpeedflip },
    rightSpeedflip: { ...src.rightSpeedflip },
    mouseSpeedflip: { ...src.mouseSpeedflip },
    chainDash: { ...src.chainDash },
  };
}

export function formatGameInputSequenceSummary(
  timings: MacroTimingConfig,
  category: MacroMechanicCategory
): string {
  switch (category) {
    case 'Speedflip':
      return `Jump1 ${timings.forwardSpeedflip.firstJumpSleep}ms · Flip2 ${timings.forwardSpeedflip.delayBeforeSecond}ms · Cancel ${timings.forwardSpeedflip.cancelHold}ms`;
    case 'Fast Aerial':
      return `Jump1 ${timings.fastAerial.firstJumpSleep}ms · Release ${timings.fastAerial.backReleaseSleep}ms · Jump2 ${timings.fastAerial.secondJumpSleep}ms`;
    case 'Half-Flip':
      return `Jump ${timings.fastAerial.firstJumpSleep}ms · FlipCancel ${timings.fastAerial.flipCancelHold}ms · Pitch ${timings.fastAerial.forwardFlipDelay}ms`;
    case 'Wave-Dash':
      return `Hop ${timings.chainDash.jump1Sleep}ms · Fall ${timings.chainDash.fallDelay}ms · Dash ${timings.chainDash.jump2Sleep}ms`;
    case 'Flip Reset':
      return `Aerial ${timings.fastAerial.firstJumpSleep}ms · FlipGap ${timings.fastAerial.secondJumpSleep}ms · Cancel ${timings.leftSpeedflip.cancelHold}ms`;
    default:
      return `Speedflip ${timings.forwardSpeedflip.firstJumpSleep}ms / Cancel ${timings.forwardSpeedflip.cancelHold}ms · Aerial ${timings.fastAerial.firstJumpSleep}ms`;
  }
}

export const DEFAULT_MACRO_TEMPLATES: MacroTemplate[] = [
  {
    id: 'tpl_speedflip_28',
    name: '28° Diagonal Speedflip Kickoff',
    nameAr: 'قالب سبيد فليب قطري 28° (Kickoff)',
    mechanicCategory: 'Speedflip',
    description:
      'Aggressive 28° diagonal dodge with sub-30ms jump cadence and crisp 580ms pitch cancel for kickoff wins.',
    descriptionAr:
      'انطلاقة قطرية بزاوية 28° مع فاصل قفز فائق السرعة وإلغاء شقلبة 580ms للسيطرة على الـ Kickoff.',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    macroTimings: {
      ...cloneMacroTimings(INITIAL_MACRO_TIMINGS),
      forwardSpeedflip: { firstJumpSleep: 26, delayBeforeSecond: 26, cancelHold: 580 },
      leftSpeedflip: { firstJumpSleep: 26, delayBeforeSecond: 26, cancelHold: 590 },
      rightSpeedflip: { firstJumpSleep: 26, delayBeforeSecond: 26, cancelHold: 590 },
      mouseSpeedflip: { firstJumpSleep: 30, delayBeforeSecond: 38, cancelHold: 590 },
    },
    macroOrder: [
      'instant_kickoff',
      'speedflip_diagonal',
      'fast_aerial',
      'half_flip_recovery',
      'chain_wavedash',
    ],
    macroShortcuts: {
      instant_kickoff: 'MB4',
      speedflip_diagonal: 'G1',
      fast_aerial: 'G2',
      chain_wavedash: 'G3',
      half_flip_recovery: 'G4',
    },
    recommendedPhysics: {
      internalDeadzone: 0.05,
      dodgeDeadzone: 0.05,
      curveExponent: 1.45,
    },
    microsoftGameInputBinding: {
      apiTarget: 'IGameInput_v2',
      pollingIntervalUs: 1000,
      sequenceSummary: 'Jump1 26ms · Flip2 26ms · Cancel 580ms',
    },
  },
  {
    id: 'tpl_fast_aerial_double',
    name: 'Fast Aerial Double Jump',
    nameAr: 'قالب الطيران السريع المزدوج (Fast Aerial)',
    mechanicCategory: 'Fast Aerial',
    description:
      'Tightened 185ms first-jump boost lift and 24ms neutral release to avoid accidental backflips on high contested balls.',
    descriptionAr:
      'إقلاع عمودي سريع 185ms مع تحرير محور 24ms لمنع الـ Backflip غير المقصود في الكرات العالية.',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    macroTimings: {
      ...cloneMacroTimings(INITIAL_MACRO_TIMINGS),
      fastAerial: {
        firstJumpSleep: 185,
        backReleaseSleep: 24,
        secondJumpSleep: 26,
        forwardFlipDelay: 18,
        flipCancelHold: 165,
      },
    },
    macroOrder: [
      'fast_aerial',
      'instant_kickoff',
      'speedflip_diagonal',
      'half_flip_recovery',
      'chain_wavedash',
    ],
    macroShortcuts: {
      fast_aerial: 'G2',
      instant_kickoff: 'MB4',
      speedflip_diagonal: 'G1',
      chain_wavedash: 'G3',
      half_flip_recovery: 'G4',
    },
    recommendedPhysics: {
      internalDeadzone: 0.04,
      dodgeDeadzone: 0.06,
      curveExponent: 1.4,
    },
    microsoftGameInputBinding: {
      apiTarget: 'IGameInput_v2',
      pollingIntervalUs: 1000,
      sequenceSummary: 'Jump1 185ms · Release 24ms · Jump2 26ms',
    },
  },
  {
    id: 'tpl_half_flip_180',
    name: 'Half-Flip Recovery 180°',
    nameAr: 'قالب نصف شقلبة للاسترجاع 180°',
    mechanicCategory: 'Half-Flip',
    description:
      'Rapid backflip interrupt (210ms cancel hold) paired with immediate air-roll snap for instant defensive transitions.',
    descriptionAr:
      'إلغاء شقلبة خلفية خلال 210ms مع دوران فوري بالجو للارتداد الدفاعي السريع.',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    macroTimings: {
      ...cloneMacroTimings(INITIAL_MACRO_TIMINGS),
      fastAerial: {
        ...INITIAL_MACRO_TIMINGS.fastAerial,
        firstJumpSleep: 150,
        flipCancelHold: 210,
      },
    },
    macroOrder: [
      'half_flip_recovery',
      'chain_wavedash',
      'instant_kickoff',
      'fast_aerial',
      'speedflip_diagonal',
    ],
    macroShortcuts: {
      half_flip_recovery: 'G4',
      chain_wavedash: 'G3',
      instant_kickoff: 'MB4',
      fast_aerial: 'G2',
      speedflip_diagonal: 'G1',
    },
    microsoftGameInputBinding: {
      apiTarget: 'IGameInput_v2',
      pollingIntervalUs: 1000,
      sequenceSummary: 'Jump 150ms · FlipCancel 210ms · Pitch 20ms',
    },
  },
  {
    id: 'tpl_chain_wavedash',
    name: 'Chain Wave-Dash Boost',
    nameAr: 'قالب سلسلة Wave-Dash المتسارعة',
    mechanicCategory: 'Wave-Dash',
    description:
      'Ultra-low 24ms micro-hop and 48ms fall timing designed to chain momentum dashes on zero-boost recoveries.',
    descriptionAr:
      'قفزة منخفضة جدا 24ms وسقوط مضبوط 48ms لتجميع التسارع بدون تيربو.',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    macroTimings: {
      ...cloneMacroTimings(INITIAL_MACRO_TIMINGS),
      chainDash: {
        jump1Sleep: 24,
        fallDelay: 48,
        jump2Sleep: 24,
        releaseDelay: 38,
      },
    },
    macroOrder: [
      'chain_wavedash',
      'half_flip_recovery',
      'instant_kickoff',
      'speedflip_diagonal',
      'fast_aerial',
    ],
    macroShortcuts: {
      chain_wavedash: 'G3',
      half_flip_recovery: 'G4',
      instant_kickoff: 'MB4',
      speedflip_diagonal: 'G1',
      fast_aerial: 'G2',
    },
    microsoftGameInputBinding: {
      apiTarget: 'IGameInput_v2',
      pollingIntervalUs: 1000,
      sequenceSummary: 'Hop 24ms · Fall 48ms · Dash 24ms',
    },
  },
  {
    id: 'tpl_flip_reset_stall',
    name: 'Flip Reset Micro-Stall',
    nameAr: 'قالب Flip Reset Micro-Stall الاحترافي',
    mechanicCategory: 'Flip Reset',
    description:
      'Balanced aerial lift paired with crisp 540ms cancel stability for repeatable under-ball wheel resets and double touches.',
    descriptionAr:
      'توازن طيران محكم مع ثبات إلغاء 540ms لضبط ملامسة العجلات أسفل الكرة.',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    macroTimings: {
      ...cloneMacroTimings(INITIAL_MACRO_TIMINGS),
      fastAerial: {
        firstJumpSleep: 195,
        backReleaseSleep: 28,
        secondJumpSleep: 28,
        forwardFlipDelay: 16,
        flipCancelHold: 175,
      },
      leftSpeedflip: {
        firstJumpSleep: 28,
        delayBeforeSecond: 28,
        cancelHold: 540,
      },
      rightSpeedflip: {
        firstJumpSleep: 28,
        delayBeforeSecond: 28,
        cancelHold: 540,
      },
    },
    recommendedPhysics: {
      internalDeadzone: 0.03,
      dodgeDeadzone: 0.05,
      curveExponent: 1.35,
    },
    microsoftGameInputBinding: {
      apiTarget: 'IGameInput_v2',
      pollingIntervalUs: 1000,
      sequenceSummary: 'Aerial 195ms · FlipGap 28ms · Cancel 540ms',
    },
  },
];

function isValidMacroTimings(candidate: unknown): candidate is MacroTimingConfig {
  if (!candidate || typeof candidate !== 'object') return false;
  const c = candidate as Partial<MacroTimingConfig>;
  return Boolean(
    c.fastAerial &&
      typeof c.fastAerial.firstJumpSleep === 'number' &&
      c.forwardSpeedflip &&
      typeof c.forwardSpeedflip.firstJumpSleep === 'number' &&
      c.leftSpeedflip &&
      c.rightSpeedflip &&
      c.mouseSpeedflip &&
      c.chainDash
  );
}

export function mergeWithBuiltInMacroTemplates(
  savedTemplates?: MacroTemplate[] | null
): MacroTemplate[] {
  const byId = new Map<string, MacroTemplate>();

  for (const builtIn of DEFAULT_MACRO_TEMPLATES) {
    byId.set(builtIn.id, {
      ...builtIn,
      macroTimings: cloneMacroTimings(builtIn.macroTimings),
      macroOrder: builtIn.macroOrder ? [...builtIn.macroOrder] : undefined,
      macroShortcuts: builtIn.macroShortcuts ? { ...builtIn.macroShortcuts } : undefined,
    });
  }

  if (Array.isArray(savedTemplates)) {
    for (const item of savedTemplates) {
      if (
        item &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        isValidMacroTimings(item.macroTimings)
      ) {
        const sanitizedTimings = cloneMacroTimings(item.macroTimings);
        const category: MacroMechanicCategory = MACRO_MECHANIC_CATEGORIES.includes(
          item.mechanicCategory
        )
          ? item.mechanicCategory
          : 'Custom';
        byId.set(item.id, {
          ...item,
          name: item.name.trim().slice(0, 64) || 'Saved Template',
          nameAr: (item.nameAr || item.name).trim().slice(0, 64) || 'قالب محفوظ',
          mechanicCategory: category,
          isBuiltIn: Boolean(item.isBuiltIn && DEFAULT_MACRO_TEMPLATES.some((d) => d.id === item.id)),
          macroTimings: sanitizedTimings,
          macroOrder: Array.isArray(item.macroOrder) ? [...item.macroOrder] : undefined,
          macroShortcuts:
            item.macroShortcuts && typeof item.macroShortcuts === 'object'
              ? { ...item.macroShortcuts }
              : undefined,
          microsoftGameInputBinding: item.microsoftGameInputBinding?.apiTarget
            ? item.microsoftGameInputBinding
            : {
                apiTarget: 'IGameInput_v2',
                pollingIntervalUs: 1000,
                sequenceSummary: formatGameInputSequenceSummary(sanitizedTimings, category),
              },
        });
      }
    }
  }

  // Keep user-created custom templates visible first after built-ins or sorted cleanly
  const all = Array.from(byId.values());
  const customFirst = all.filter((t) => !t.isBuiltIn);
  const builtIns = all.filter((t) => t.isBuiltIn);
  return [...customFirst, ...builtIns];
}

export function createMacroTemplateFromState(params: {
  name: string;
  nameAr?: string;
  mechanicCategory: MacroMechanicCategory;
  description?: string;
  descriptionAr?: string;
  macroTimings: MacroTimingConfig;
  macroOrder?: string[];
  macroShortcuts?: Record<string, string>;
  physicsConfig?: PhysicsConfig;
}): MacroTemplate {
  const now = new Date().toISOString();
  const trimmedName = params.name.trim().slice(0, 64) || `${params.mechanicCategory} Preset`;
  const trimmedNameAr = (params.nameAr || trimmedName).trim().slice(0, 64);
  const clonedTimings = cloneMacroTimings(params.macroTimings);
  const pollingIntervalUs =
    params.physicsConfig && params.physicsConfig.pollingRateAdj > 1
      ? Math.round(params.physicsConfig.pollingRateAdj * 1000)
      : 1000;
  const sequenceSummary = formatGameInputSequenceSummary(
    clonedTimings,
    params.mechanicCategory
  );

  return {
    id: `tpl_user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: trimmedName,
    nameAr: trimmedNameAr,
    mechanicCategory: params.mechanicCategory,
    description:
      params.description?.trim() ||
      `Saved ${params.mechanicCategory} mechanical timings & GameInput bindings (${sequenceSummary}).`,
    descriptionAr:
      params.descriptionAr?.trim() ||
      `قالب ${params.mechanicCategory} محفوظ بتوقيتات Microsoft GameInput (${sequenceSummary}).`,
    isBuiltIn: false,
    createdAt: now,
    updatedAt: now,
    macroTimings: clonedTimings,
    macroOrder: params.macroOrder ? [...params.macroOrder] : undefined,
    macroShortcuts: params.macroShortcuts ? { ...params.macroShortcuts } : undefined,
    recommendedPhysics: params.physicsConfig
      ? {
          internalDeadzone: params.physicsConfig.internalDeadzone,
          dodgeDeadzone: params.physicsConfig.dodgeDeadzone,
          curveExponent: params.physicsConfig.curveExponent,
        }
      : undefined,
    microsoftGameInputBinding: {
      apiTarget: 'IGameInput_v2',
      pollingIntervalUs,
      sequenceSummary,
    },
  };
}

export function upsertMacroTemplate(
  templates: MacroTemplate[],
  newTemplate: MacroTemplate
): MacroTemplate[] {
  const filtered = templates.filter((t) => t.id !== newTemplate.id);
  const custom = [newTemplate, ...filtered.filter((t) => !t.isBuiltIn)].slice(0, 24);
  const builtIns = filtered.filter((t) => t.isBuiltIn);
  return [...custom, ...builtIns];
}

export function deleteMacroTemplateById(
  templates: MacroTemplate[],
  templateId: string
): MacroTemplate[] {
  return templates.filter((t) => t.id !== templateId || t.isBuiltIn);
}

export type TimelineTrackMode = 'primary' | 'speedflip' | 'fast_aerial' | 'chain_dash';

export type TimelineSegmentColor = 'cyan' | 'indigo' | 'amber' | 'emerald' | 'rose';

export interface MacroTimelineSegment {
  id: string;
  labelEn: string;
  labelAr: string;
  startMs: number;
  durationMs: number;
  endMs: number;
  colorKey: TimelineSegmentColor;
}

export interface MacroTemplateTimeline {
  templateId: string;
  trackMode: TimelineTrackMode;
  totalDurationMs: number;
  segments: MacroTimelineSegment[];
}

export interface TimelineComparisonMetrics {
  maxDurationMs: number;
  scaleMaxMs: number;
  fastestTemplateId: string | null;
  deltasByTemplateId: Record<string, number>;
}

function buildSequentialSegments(
  rawSteps: Array<{
    id: string;
    labelEn: string;
    labelAr: string;
    durationMs: number;
    colorKey: TimelineSegmentColor;
  }>
): MacroTimelineSegment[] {
  let cursor = 0;
  return rawSteps.map((step) => {
    const safeDuration = Math.max(1, Math.round(step.durationMs));
    const startMs = cursor;
    const endMs = cursor + safeDuration;
    cursor = endMs;
    return {
      id: step.id,
      labelEn: step.labelEn,
      labelAr: step.labelAr,
      startMs,
      durationMs: safeDuration,
      endMs,
      colorKey: step.colorKey,
    };
  });
}

export function buildMacroTemplateTimeline(
  template: MacroTemplate,
  trackMode: TimelineTrackMode = 'primary'
): MacroTemplateTimeline {
  const t = template.macroTimings;

  let resolvedMode: 'speedflip' | 'fast_aerial' | 'half_flip' | 'chain_dash' | 'flip_reset' =
    'speedflip';

  if (trackMode === 'speedflip') {
    resolvedMode = 'speedflip';
  } else if (trackMode === 'fast_aerial') {
    resolvedMode = 'fast_aerial';
  } else if (trackMode === 'chain_dash') {
    resolvedMode = 'chain_dash';
  } else {
    switch (template.mechanicCategory) {
      case 'Fast Aerial':
        resolvedMode = 'fast_aerial';
        break;
      case 'Half-Flip':
        resolvedMode = 'half_flip';
        break;
      case 'Wave-Dash':
        resolvedMode = 'chain_dash';
        break;
      case 'Flip Reset':
        resolvedMode = 'flip_reset';
        break;
      default:
        resolvedMode = 'speedflip';
        break;
    }
  }

  let segments: MacroTimelineSegment[];

  if (resolvedMode === 'fast_aerial') {
    segments = buildSequentialSegments([
      {
        id: 'jump1',
        labelEn: 'Jump 1 + Boost Lift',
        labelAr: 'القفزة 1 + إقلاع التيربو',
        durationMs: t.fastAerial.firstJumpSleep,
        colorKey: 'cyan',
      },
      {
        id: 'neutral',
        labelEn: 'Pitch Neutral Release',
        labelAr: 'تصفير المحور',
        durationMs: t.fastAerial.backReleaseSleep,
        colorKey: 'indigo',
      },
      {
        id: 'jump2',
        labelEn: 'Double Jump Snap',
        labelAr: 'القفزة الثانية',
        durationMs: t.fastAerial.secondJumpSleep,
        colorKey: 'amber',
      },
      {
        id: 'stabilize',
        labelEn: 'Flip-Cancel Stabilize',
        labelAr: 'تثبيت المسار الجوي',
        durationMs: t.fastAerial.flipCancelHold,
        colorKey: 'emerald',
      },
    ]);
  } else if (resolvedMode === 'half_flip') {
    segments = buildSequentialSegments([
      {
        id: 'backflip',
        labelEn: 'Reverse Backflip',
        labelAr: 'قفزة خلفية عكسية',
        durationMs: t.fastAerial.firstJumpSleep,
        colorKey: 'cyan',
      },
      {
        id: 'cancel',
        labelEn: 'Upward Pitch Cancel',
        labelAr: 'إلغاء الشقلبة للأمام',
        durationMs: t.fastAerial.flipCancelHold,
        colorKey: 'emerald',
      },
      {
        id: 'airroll',
        labelEn: '180° Air-Roll Recovery',
        labelAr: 'دوران 180° وتثبيت',
        durationMs: Math.max(90, t.fastAerial.forwardFlipDelay * 5),
        colorKey: 'amber',
      },
    ]);
  } else if (resolvedMode === 'chain_dash') {
    segments = buildSequentialSegments([
      {
        id: 'hop',
        labelEn: 'Micro-Hop Launch',
        labelAr: 'قفزة منخفضة',
        durationMs: t.chainDash.jump1Sleep,
        colorKey: 'cyan',
      },
      {
        id: 'fall',
        labelEn: 'Nose Pitch & Drop',
        labelAr: 'إمالة وسقوط للعجلات',
        durationMs: t.chainDash.fallDelay,
        colorKey: 'indigo',
      },
      {
        id: 'dash',
        labelEn: 'Wave-Dash Snap',
        labelAr: 'ضربة Wave-Dash',
        durationMs: t.chainDash.jump2Sleep,
        colorKey: 'amber',
      },
      {
        id: 'release',
        labelEn: 'Powerslide Chain Release',
        labelAr: 'تحرير الدرفت والتسارع',
        durationMs: t.chainDash.releaseDelay,
        colorKey: 'emerald',
      },
    ]);
  } else if (resolvedMode === 'flip_reset') {
    segments = buildSequentialSegments([
      {
        id: 'aerial_lift',
        labelEn: 'Aerial Approach',
        labelAr: 'صعود نحو الكرة',
        durationMs: t.fastAerial.firstJumpSleep,
        colorKey: 'cyan',
      },
      {
        id: 'gap',
        labelEn: 'Wheel Contact Window',
        labelAr: 'نافذة ملامسة العجلات',
        durationMs: t.fastAerial.backReleaseSleep + t.fastAerial.secondJumpSleep,
        colorKey: 'amber',
      },
      {
        id: 'stall_cancel',
        labelEn: 'Micro-Stall Cancel',
        labelAr: 'ثبات إلغاء الـ Stall',
        durationMs: t.leftSpeedflip.cancelHold,
        colorKey: 'emerald',
      },
    ]);
  } else {
    segments = buildSequentialSegments([
      {
        id: 'jump1',
        labelEn: 'Diagonal Jump 1',
        labelAr: 'القفزة القطرية الأولى',
        durationMs: t.forwardSpeedflip.firstJumpSleep,
        colorKey: 'cyan',
      },
      {
        id: 'gap',
        labelEn: 'Dodge Cadence Gap',
        labelAr: 'فاصل المراوغة الثانية',
        durationMs: t.forwardSpeedflip.delayBeforeSecond,
        colorKey: 'indigo',
      },
      {
        id: 'cancel',
        labelEn: 'Strict Pitch Cancel',
        labelAr: 'إلغاء المحور الرأسي',
        durationMs: t.forwardSpeedflip.cancelHold,
        colorKey: 'emerald',
      },
      {
        id: 'land',
        labelEn: 'Powerslide Wheel Lock',
        labelAr: 'هبوط وتثبيت الدرفت',
        durationMs: Math.max(40, t.chainDash.releaseDelay),
        colorKey: 'amber',
      },
    ]);
  }

  const totalDurationMs =
    segments.length > 0 ? segments[segments.length - 1].endMs : 0;

  return {
    templateId: template.id,
    trackMode,
    totalDurationMs,
    segments,
  };
}

export function getActiveSegmentAtTime(
  timeline: MacroTemplateTimeline,
  timeMs: number
): MacroTimelineSegment | null {
  if (timeMs < 0 || timeline.segments.length === 0) return null;
  if (timeMs >= timeline.totalDurationMs) return null;
  return (
    timeline.segments.find((seg) => timeMs >= seg.startMs && timeMs < seg.endMs) ||
    null
  );
}

export function computeComparisonMetrics(
  timelines: MacroTemplateTimeline[]
): TimelineComparisonMetrics {
  if (timelines.length === 0) {
    return {
      maxDurationMs: 0,
      scaleMaxMs: 100,
      fastestTemplateId: null,
      deltasByTemplateId: {},
    };
  }

  let maxDurationMs = 0;
  let minDurationMs = Number.POSITIVE_INFINITY;
  let fastestTemplateId: string | null = null;

  for (const tl of timelines) {
    if (tl.totalDurationMs > maxDurationMs) {
      maxDurationMs = tl.totalDurationMs;
    }
    if (tl.totalDurationMs < minDurationMs) {
      minDurationMs = tl.totalDurationMs;
      fastestTemplateId = tl.templateId;
    }
  }

  const baselineMs = timelines[0].totalDurationMs;
  const deltasByTemplateId: Record<string, number> = {};
  for (const tl of timelines) {
    deltasByTemplateId[tl.templateId] = tl.totalDurationMs - baselineMs;
  }

  const scaleMaxMs = Math.max(100, Math.ceil(maxDurationMs / 50) * 50);

  return {
    maxDurationMs,
    scaleMaxMs,
    fastestTemplateId,
    deltasByTemplateId,
  };
}
