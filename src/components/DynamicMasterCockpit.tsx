import React, { useState, useEffect } from 'react';
import {
  Language,
  PhysicsConfig,
  KeyBinding,
  MacroTimingConfig,
  MacroTemplate,
  MacroMechanicCategory,
} from '../types/engine';
import { INITIAL_MACRO_TIMINGS } from '../data/initialData';
import { 
  TreeEngineTelemetry, 
  globalTreeSynchronizer, 
} from '../services/treeSynchronizerEngine';
import {
  getBridgeDiagnostics,
  dispatchHardwareCommand,
  generateStandalonePackagingBundle,
  BridgeDiagnostics,
} from '../services/tauriLocalBridge';
import {
  buildAllInLine1WithWindowsExe,
  downloadBuildWindowsExeScript,
  BUILD_WINDOWS_EXE_POWERSHELL_CMD,
} from '../services/windowsExeBuilder';
import { executeUnifiedOneLinePipeline } from '../services/oneLinePipeline';
import { generateLogitechLedSdkBundle } from '../utils/logitechLedSdkGenerator';
import {
  buildUnifiedMasterProfileSnapshot,
  persistUnifiedMasterProfileArm,
  UnifiedMasterProfileArm,
} from '../services/unifiedProfileArm';
import {
  createMacroTemplateFromState,
  DEFAULT_MACRO_TEMPLATES,
  deleteMacroTemplateById,
  mergeWithBuiltInMacroTemplates,
  upsertMacroTemplate,
} from '../services/macroTemplates';
import { MacroTemplatesPanel } from './MacroTemplatesPanel';
import { MacroTemplateTimelineComparison } from './MacroTemplateTimelineComparison';
import { AutonomousDualPipelinePanel } from './AutonomousDualPipelinePanel';
import { generateEpicTaInputIni } from '../services/epicGamesSdkService';
import { generateLuaScript } from '../utils/luaGenerator';
import { QuickActionSidebar } from './QuickActionSidebar';
import {
  BuiltInQuickMacroId,
  CustomQuickMacroSpec,
  doesShortcutMatchEvent,
  getDefaultMacroOrder,
  getDefaultMacroShortcuts,
  getQuickActionMacroSpec,
  loadCustomQuickMacros,
  loadQuickMacroOrder,
  loadQuickMacroShortcuts,
  QuickActionMacroId,
  reassignMacroShortcut,
  reorderMacroList,
  saveCustomQuickMacros,
  saveQuickMacroOrder,
  saveQuickMacroShortcuts,
} from '../services/quickActionMacros';
import { recordAuditEntry } from '../utils/engineAuditLog';
import { 
  Cpu, 
  Zap, 
  Gamepad2, 
  GitBranch, 
  Activity, 
  Radio, 
  ShieldCheck, 
  Download, 
  FileCode2, 
  Terminal, 
  Package, 
  CheckCircle2, 
  HardDrive, 
  Layers, 
  Clock, 
  Sliders, 
  ExternalLink,
  Flame,
  Gauge,
  Copy,
  Check,
  Rocket
} from 'lucide-react';
import { ClassicProLineConnector } from './ClassicProLineConnector';

interface DynamicMasterCockpitProps {
  language: Language;
  physicsConfig: PhysicsConfig;
  onUpdateConfig: (newConfig: PhysicsConfig) => void;
  keybindings: KeyBinding[];
  macroTimings?: MacroTimingConfig;
  onUpdateMacroTimings?: (nextTimings: MacroTimingConfig) => void;
  macroTemplates?: MacroTemplate[];
  activeMacroTemplateId?: string | null;
  onUpdateMacroTemplates?: (templates: MacroTemplate[], activeTemplateId: string | null) => void;
  unifiedProfileArm?: UnifiedMasterProfileArm;
  onNavigateTab: (tab: any) => void;
  hideLineConnector?: boolean;
}

export const DynamicMasterCockpit: React.FC<DynamicMasterCockpitProps> = ({
  language,
  physicsConfig,
  onUpdateConfig,
  keybindings,
  macroTimings,
  onUpdateMacroTimings,
  macroTemplates: macroTemplatesProp,
  activeMacroTemplateId: activeMacroTemplateIdProp,
  onUpdateMacroTemplates,
  unifiedProfileArm,
  onNavigateTab,
  hideLineConnector = false,
}) => {
  const isAr = language === 'ar';

  const [telemetry, setTelemetry] = useState<TreeEngineTelemetry>(() => globalTreeSynchronizer.getSnapshot());
  const [diagnostics, setDiagnostics] = useState<BridgeDiagnostics>(() => getBridgeDiagnostics());
  const [activeCodeTab, setActiveCodeTab] = useState<'tainput' | 'lua' | 'unified_arm' | 'packaging' | 'logitech_led'>('packaging');
  const [copiedCodeTab, setCopiedCodeTab] = useState<boolean>(false);
  const [copiedBuildCmd, setCopiedBuildCmd] = useState<boolean>(false);
  const [isBuildingAllExe, setIsBuildingAllExe] = useState<boolean>(false);
  const [dispatchToast, setDispatchToast] = useState<string | null>(null);
  const [onScreenInputsEnabled, setOnScreenInputsEnabled] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('fnpro_cockpit_onscreen_inputs_enabled');
        if (saved === 'false') return false;
      } catch {}
    }
    return true;
  });
  const [lastTriggeredMacroId, setLastTriggeredMacroId] = useState<QuickActionMacroId | null>(null);
  const [macroTriggerCount, setMacroTriggerCount] = useState<number>(0);
  const [customMacros, setCustomMacros] = useState<CustomQuickMacroSpec[]>(() =>
    loadCustomQuickMacros()
  );
  const [macroOrder, setMacroOrder] = useState<BuiltInQuickMacroId[]>(() =>
    loadQuickMacroOrder()
  );
  const [macroShortcuts, setMacroShortcuts] = useState<Record<string, string>>(() =>
    loadQuickMacroShortcuts()
  );
  const [isRecordingSequence, setIsRecordingSequence] = useState<boolean>(false);

  const [localMacroTemplates, setLocalMacroTemplates] = useState<MacroTemplate[]>(() =>
    mergeWithBuiltInMacroTemplates(DEFAULT_MACRO_TEMPLATES)
  );
  const [localActiveTemplateId, setLocalActiveTemplateId] = useState<string | null>(
    DEFAULT_MACRO_TEMPLATES[0]?.id ?? null
  );
  const [comparedTemplateIds, setComparedTemplateIds] = useState<string[]>(() => {
    const initialList = macroTemplatesProp ?? DEFAULT_MACRO_TEMPLATES;
    return initialList.slice(0, 2).map((t) => t.id);
  });

  const effectiveMacroTemplates = macroTemplatesProp ?? localMacroTemplates;
  const effectiveActiveTemplateId =
    activeMacroTemplateIdProp !== undefined ? activeMacroTemplateIdProp : localActiveTemplateId;

  const validComparedTemplateIds = React.useMemo(() => {
    const validIds = new Set(effectiveMacroTemplates.map((t) => t.id));
    return comparedTemplateIds.filter((id) => validIds.has(id));
  }, [comparedTemplateIds, effectiveMacroTemplates]);

  const handleToggleCompareTemplate = (templateId: string) => {
    setComparedTemplateIds((prev) => {
      const validIds = new Set(effectiveMacroTemplates.map((t) => t.id));
      const cleaned = prev.filter((id) => validIds.has(id));
      if (cleaned.includes(templateId)) {
        return cleaned.filter((id) => id !== templateId);
      }
      if (cleaned.length >= 4) return cleaned;
      return [...cleaned, templateId];
    });
  };

  const commitMacroTemplatesUpdate = (
    nextTemplates: MacroTemplate[],
    nextActiveId: string | null,
    nextTimings: MacroTimingConfig = macroTimings || INITIAL_MACRO_TIMINGS,
    nextPhysics: PhysicsConfig = physicsConfig
  ) => {
    setLocalMacroTemplates(nextTemplates);
    setLocalActiveTemplateId(nextActiveId);
    if (onUpdateMacroTemplates) {
      onUpdateMacroTemplates(nextTemplates, nextActiveId);
    } else {
      const fallbackSnapshot = buildUnifiedMasterProfileSnapshot({
        physicsConfig: nextPhysics,
        keybindings,
        macroTimings: nextTimings,
        macroTemplates: nextTemplates,
        activeMacroTemplateId: nextActiveId,
      });
      persistUnifiedMasterProfileArm(fallbackSnapshot);
    }
  };

  // Subscribe to live multi-threaded tree telemetry loop (auto-started on boot)
  useEffect(() => {
    globalTreeSynchronizer.setCustomQuickMacros(customMacros);
  }, [customMacros]);

  useEffect(() => {
    globalTreeSynchronizer.updateConfig(physicsConfig, macroTimings, keybindings);
    const unsubscribe = globalTreeSynchronizer.subscribe((data) => {
      setTelemetry(data);
    });

    const diagInterval = setInterval(() => {
      setDiagnostics(getBridgeDiagnostics());
    }, 1000);

    return () => {
      unsubscribe();
      clearInterval(diagInterval);
    };
  }, [physicsConfig, macroTimings, keybindings]);

  const controller = telemetry.controller;
  const packagingBundle = generateStandalonePackagingBundle();
  const activeArm =
    unifiedProfileArm ||
    buildUnifiedMasterProfileSnapshot({
      physicsConfig,
      keybindings,
      macroTimings,
      macroTemplates: effectiveMacroTemplates,
      activeMacroTemplateId: effectiveActiveTemplateId,
    });

  // Generated code in real-time under the Unified Master Profile Arm
  const liveTaInputContent = generateEpicTaInputIni(physicsConfig, keybindings);
  const liveLuaScript = generateLuaScript(physicsConfig, keybindings, macroTimings);
  const liveUnifiedArmJson = JSON.stringify(
    {
      schemaVersion: activeArm.schemaVersion,
      updatedAt: activeArm.updatedAt,
      activeProfile: activeArm.activeProfile,
      physicsConfig: activeArm.physicsConfig,
      macroTimings: activeArm.macroTimings,
      microsoftGameInput: activeArm.microsoftGameInput,
      hardware: activeArm.hardware,
      syncedArtifactSizes: {
        taInputIniBytes: activeArm.compiledArtifacts.taInputIni.length,
        ghubLuaBytes: activeArm.compiledArtifacts.ghubLuaScript.length,
        pythonQtBytes: activeArm.compiledArtifacts.pythonQtEngine.length,
        powershellBytes: activeArm.compiledArtifacts.powershellInstaller.length,
        buildPs1Bytes: activeArm.compiledArtifacts.buildWindowsExePs1.length,
      },
    },
    null,
    2
  );

  const handleApply1000Hz = async () => {
    const res = await dispatchHardwareCommand('APPLY_1000HZ_REGISTRY');
    setDispatchToast(isAr ? `✓ تم التطبيق: ${res.message}` : `✓ Applied: ${res.message}`);
    setTimeout(() => setDispatchToast(null), 3500);
  };

  const handleDeployLogitechLua = async () => {
    const res = await dispatchHardwareCommand('DEPLOY_GHUB_LUA', { script: liveLuaScript });
    setDispatchToast(
      isAr ? `✓ تم نشر سكريبت Logitech (LGHUB): ${res.message}` : `✓ Deployed Logitech (LGHUB) Lua: ${res.message}`
    );
    setTimeout(() => setDispatchToast(null), 3500);
  };

  const ledSdkBundle = React.useMemo(() => generateLogitechLedSdkBundle(), []);
  const liveLedSdkPreview = React.useMemo(
    () =>
      `// === 1) C# Wrapper (LogitechGSDK.cs) ===\n${ledSdkBundle.csharpWrapperCs}\n// === 2) Epic Games UDK DLLBind (TestDLLPlayerController.uc) ===\n${ledSdkBundle.udkPlayerControllerUc}`,
    [ledSdkBundle]
  );

  const handleCopyActiveCode = () => {
    const content =
      activeCodeTab === 'tainput'
        ? liveTaInputContent
        : activeCodeTab === 'lua'
        ? liveLuaScript
        : activeCodeTab === 'unified_arm'
        ? liveUnifiedArmJson
        : activeCodeTab === 'logitech_led'
        ? liveLedSdkPreview
        : packagingBundle.buildPs1;
    navigator.clipboard?.writeText(content).catch(() => {});
    setCopiedCodeTab(true);
    setTimeout(() => setCopiedCodeTab(false), 2000);
  };

  const handleCopyBuildCommand = () => {
    navigator.clipboard?.writeText(BUILD_WINDOWS_EXE_POWERSHELL_CMD).catch(() => {});
    setCopiedBuildCmd(true);
    setTimeout(() => setCopiedBuildCmd(false), 2000);
  };

  const handleToggleOnScreenInputs = (nextEnabled: boolean) => {
    setOnScreenInputsEnabled(nextEnabled);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('fnpro_cockpit_onscreen_inputs_enabled', String(nextEnabled));
      } catch {}
    }
    if (!nextEnabled) {
      globalTreeSynchronizer.cancelQuickMacro();
    }
    setDispatchToast(
      nextEnabled
        ? isAr
          ? 'تم تفعيل أزرار الإدخال على الشاشة في غرفة القيادة.'
          : 'On-screen macro inputs enabled.'
        : isAr
        ? 'تم تعطيل وقفل أزرار الإدخال على الشاشة.'
        : 'On-screen macro inputs disabled.'
    );
    setTimeout(() => setDispatchToast(null), 2500);
  };

  const handleTriggerQuickMacro = React.useCallback(
    (macroId: QuickActionMacroId) => {
      if (!onScreenInputsEnabled) return;
      const spec = getQuickActionMacroSpec(macroId, customMacros);
      const activeHotkey = macroShortcuts[macroId] || spec.hotkeyLabel;
      globalTreeSynchronizer.triggerQuickMacro(macroId);
      setLastTriggeredMacroId(macroId);
      setMacroTriggerCount((c) => c + 1);
      recordAuditEntry({
        section: 'macros',
        sectionNameAr: 'الإجراءات السريعة وحلقة اللعب',
        sectionNameEn: 'Quick Action Game-Loop Macros',
        paramKey: `quick_macro_${macroId}`,
        paramLabelAr: spec.nameAr,
        paramLabelEn: spec.nameEn,
        oldValue: 'Idle',
        newValue: `${activeHotkey} Dispatched`,
        changeType: 'macro_inject',
      });
      setDispatchToast(
        isAr
          ? `تم تشغيل ماكرو: ${spec.nameAr} (${activeHotkey})`
          : `Triggered macro: ${spec.nameEn} (${activeHotkey})`
      );
      setTimeout(() => setDispatchToast(null), 2800);
    },
    [customMacros, isAr, macroShortcuts, onScreenInputsEnabled]
  );

  // Trigger quick macros when user presses an assigned keyboard shortcut
  useEffect(() => {
    if (!onScreenInputsEnabled || isRecordingSequence) return;
    const handleShortcutKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.repeat) return;

      const candidateIds: string[] = [...macroOrder, ...customMacros.map((c) => c.id)];
      for (const macroId of candidateIds) {
        const assigned = macroShortcuts[macroId];
        if (assigned && doesShortcutMatchEvent(assigned, e)) {
          e.preventDefault();
          handleTriggerQuickMacro(macroId);
          return;
        }
      }
    };
    window.addEventListener('keydown', handleShortcutKeyDown);
    return () => window.removeEventListener('keydown', handleShortcutKeyDown);
  }, [
    customMacros,
    handleTriggerQuickMacro,
    isRecordingSequence,
    macroOrder,
    macroShortcuts,
    onScreenInputsEnabled,
  ]);

  const handleReorderMacros = (sourceId: BuiltInQuickMacroId, targetId: BuiltInQuickMacroId) => {
    setMacroOrder((prev) => {
      const next = reorderMacroList(prev, sourceId, targetId);
      saveQuickMacroOrder(next);
      return next;
    });
    setDispatchToast(
      isAr ? 'تم تحديث ترتيب أزرار الماكرو السريعة.' : 'Updated quick action macro order.'
    );
    setTimeout(() => setDispatchToast(null), 2400);
  };

  const handleReassignMacroShortcut = (
    targetMacroId: string,
    shortcut: string,
    sourceMacroId?: string
  ) => {
    const spec = getQuickActionMacroSpec(targetMacroId, customMacros);
    setMacroShortcuts((prev) => {
      const next = reassignMacroShortcut(prev, targetMacroId, shortcut, sourceMacroId);
      saveQuickMacroShortcuts(next);
      return next;
    });
    recordAuditEntry({
      section: 'macros',
      sectionNameAr: 'تخصيص اختصارات الماكرو',
      sectionNameEn: 'Macro Shortcut Reassignment',
      paramKey: `macro_shortcut_${targetMacroId}`,
      paramLabelAr: spec.nameAr,
      paramLabelEn: spec.nameEn,
      oldValue: macroShortcuts[targetMacroId] || spec.hotkeyLabel,
      newValue: shortcut.toUpperCase(),
      changeType: 'macro_inject',
    });
    setDispatchToast(
      isAr
        ? `تم تعيين الاختصار ${shortcut.toUpperCase()} لماكرو "${spec.nameAr}"`
        : `Assigned ${shortcut.toUpperCase()} to "${spec.nameEn}"`
    );
    setTimeout(() => setDispatchToast(null), 2600);
  };

  const handleResetMacroLayout = () => {
    const defOrder = getDefaultMacroOrder();
    const defShortcuts = getDefaultMacroShortcuts();
    setMacroOrder(defOrder);
    setMacroShortcuts(defShortcuts);
    saveQuickMacroOrder(defOrder);
    saveQuickMacroShortcuts(defShortcuts);
    setDispatchToast(
      isAr ? 'تمت استعادة الترتيب والاختصارات الافتراضية.' : 'Restored default macro order and shortcuts.'
    );
    setTimeout(() => setDispatchToast(null), 2500);
  };

  const handleSaveCustomMacro = (newMacro: CustomQuickMacroSpec) => {
    setCustomMacros((prev) => {
      const nextList = [newMacro, ...prev].slice(0, 24);
      saveCustomQuickMacros(nextList);
      globalTreeSynchronizer.setCustomQuickMacros(nextList);
      return nextList;
    });
    recordAuditEntry({
      section: 'macros',
      sectionNameAr: 'تسجيل تسلسل مخصص',
      sectionNameEn: 'Recorded Custom Macro',
      paramKey: `custom_macro_${newMacro.id}`,
      paramLabelAr: newMacro.nameAr,
      paramLabelEn: newMacro.nameEn,
      oldValue: 'None',
      newValue: newMacro.keySequenceString,
      changeType: 'macro_inject',
    });
    setDispatchToast(
      isAr
        ? `تم حفظ الماكرو المخصص "${newMacro.nameAr}": ${newMacro.keySequenceString}`
        : `Saved custom macro "${newMacro.nameEn}": ${newMacro.keySequenceString}`
    );
    setTimeout(() => setDispatchToast(null), 3200);
  };

  const handleDeleteCustomMacro = (macroId: string) => {
    setCustomMacros((prev) => {
      const nextList = prev.filter((m) => m.id !== macroId);
      saveCustomQuickMacros(nextList);
      globalTreeSynchronizer.setCustomQuickMacros(nextList);
      return nextList;
    });
    if (telemetry.activeMacro?.macroId === macroId) {
      globalTreeSynchronizer.cancelQuickMacro();
    }
    setDispatchToast(isAr ? 'تم حذف الماكرو المخصص.' : 'Custom macro deleted.');
    setTimeout(() => setDispatchToast(null), 2400);
  };

  const handleCancelQuickMacro = () => {
    globalTreeSynchronizer.cancelQuickMacro();
    setDispatchToast(isAr ? 'تم إيقاف الماكرو النشط.' : 'Active macro stopped.');
    setTimeout(() => setDispatchToast(null), 2200);
  };

  const handleSaveMacroTemplate = (params: {
    name: string;
    mechanicCategory: MacroMechanicCategory;
  }) => {
    const currentTimings = macroTimings || INITIAL_MACRO_TIMINGS;
    const newTemplate = createMacroTemplateFromState({
      name: params.name,
      mechanicCategory: params.mechanicCategory,
      macroTimings: currentTimings,
      macroOrder,
      macroShortcuts,
      physicsConfig,
    });
    const nextTemplates = upsertMacroTemplate(effectiveMacroTemplates, newTemplate);
    commitMacroTemplatesUpdate(nextTemplates, newTemplate.id, currentTimings, physicsConfig);
    setComparedTemplateIds((prev) => {
      if (prev.includes(newTemplate.id)) return prev;
      if (prev.length < 4) return [newTemplate.id, ...prev];
      return prev;
    });
    recordAuditEntry({
      section: 'macros',
      sectionNameAr: 'قوالب Microsoft GameInput',
      sectionNameEn: 'Microsoft GameInput Macro Templates',
      paramKey: `macro_template_${newTemplate.id}`,
      paramLabelAr: newTemplate.nameAr,
      paramLabelEn: newTemplate.name,
      oldValue: 'Snapshot',
      newValue: `${newTemplate.mechanicCategory} (${newTemplate.microsoftGameInputBinding.sequenceSummary})`,
      changeType: 'preset_apply',
    });
    setDispatchToast(
      isAr
        ? `تم حفظ قالب "${newTemplate.nameAr}" في Unified Profile (Microsoft GameInput).`
        : `Saved template "${newTemplate.name}" into Unified Profile (Microsoft GameInput).`
    );
    setTimeout(() => setDispatchToast(null), 3200);
  };

  const handleLoadMacroTemplate = (
    template: MacroTemplate,
    applyRecommendedPhysics: boolean
  ) => {
    let nextPhysics = physicsConfig;
    if (applyRecommendedPhysics && template.recommendedPhysics) {
      nextPhysics = {
        ...physicsConfig,
        ...template.recommendedPhysics,
      };
      onUpdateConfig(nextPhysics);
    }

    onUpdateMacroTimings?.(template.macroTimings);
    globalTreeSynchronizer.updateConfig(nextPhysics, template.macroTimings);

    if (Array.isArray(template.macroOrder) && template.macroOrder.length > 0) {
      const defaults = getDefaultMacroOrder();
      const validSet = new Set<BuiltInQuickMacroId>(defaults);
      const validOrder = template.macroOrder.filter((id): id is BuiltInQuickMacroId =>
        validSet.has(id as BuiltInQuickMacroId)
      );
      for (const defId of defaults) {
        if (!validOrder.includes(defId)) validOrder.push(defId);
      }
      setMacroOrder(validOrder);
      saveQuickMacroOrder(validOrder);
    }

    if (template.macroShortcuts && Object.keys(template.macroShortcuts).length > 0) {
      setMacroShortcuts((prev) => {
        const merged = { ...prev, ...template.macroShortcuts };
        saveQuickMacroShortcuts(merged);
        return merged;
      });
    }

    commitMacroTemplatesUpdate(
      effectiveMacroTemplates,
      template.id,
      template.macroTimings,
      nextPhysics
    );

    recordAuditEntry({
      section: 'macros',
      sectionNameAr: 'تحميل قالب Microsoft GameInput',
      sectionNameEn: 'Load Microsoft GameInput Template',
      paramKey: `macro_template_load_${template.id}`,
      paramLabelAr: template.nameAr,
      paramLabelEn: template.name,
      oldValue: effectiveActiveTemplateId || 'None',
      newValue: template.microsoftGameInputBinding.sequenceSummary,
      changeType: 'preset_apply',
    });

    setDispatchToast(
      isAr
        ? `تم تحميل قالب "${template.nameAr}" وتحديث توقيتات Microsoft GameInput.`
        : `Loaded template "${template.name}" into Microsoft GameInput.`
    );
    setTimeout(() => setDispatchToast(null), 3200);
  };

  const handleDeleteMacroTemplate = (templateId: string) => {
    const target = effectiveMacroTemplates.find((t) => t.id === templateId);
    const nextTemplates = deleteMacroTemplateById(effectiveMacroTemplates, templateId);
    const nextActiveId =
      effectiveActiveTemplateId === templateId
        ? nextTemplates[0]?.id ?? null
        : effectiveActiveTemplateId;

    commitMacroTemplatesUpdate(nextTemplates, nextActiveId);
    setComparedTemplateIds((prev) => prev.filter((id) => id !== templateId));
    if (target) {
      setDispatchToast(
        isAr
          ? `تم حذف القالب "${target.nameAr}".`
          : `Deleted macro template "${target.name}".`
      );
      setTimeout(() => setDispatchToast(null), 2600);
    }
  };

  const handleExportWindowsExeKit = async () => {
    if (isBuildingAllExe) return;
    setIsBuildingAllExe(true);
    try {
      const result = await buildAllInLine1WithWindowsExe({
        physicsConfig,
        keybindings,
        macroTimings: macroTimings || INITIAL_MACRO_TIMINGS,
        unifiedProfileArm: activeArm,
        sourceLine: 'line_1_dynamic_cockpit',
        launchAfterBuild: true,
      });
      setDispatchToast(isAr ? result.messageAr : result.messageEn);
      setTimeout(() => setDispatchToast(null), 5000);
    } finally {
      setIsBuildingAllExe(false);
    }
  };

  const handleDownloadBuildPs1 = () => {
    downloadBuildWindowsExeScript();
    setDispatchToast(
      isAr
        ? 'تم تحميل ClassicPro.ps1 المُصحح (يدعم MSVC + Tauri v2 + Logitech LED SDK)!'
        : 'Downloaded ClassicPro.ps1 (MSVC + Tauri v2 + Logitech LED SDK)!'
    );
    setTimeout(() => setDispatchToast(null), 3500);
  };

  const handleRunAllInOneLine = () => {
    const report = executeUnifiedOneLinePipeline({
      physicsConfig,
      keybindings,
      macroTimings: macroTimings || INITIAL_MACRO_TIMINGS,
      macroTemplates: effectiveMacroTemplates,
      activeMacroTemplateId: effectiveActiveTemplateId,
      source: 'line_1_dynamic_cockpit_one_line',
    });
    setDispatchToast(isAr ? report.messageAr : report.messageEn);
    setTimeout(() => setDispatchToast(null), 4200);
  };

  const handleExportUnifiedArmJson = () => {
    const blob = new Blob([JSON.stringify(activeArm, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `unified_master_profile_${activeArm.activeProfile.id}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDispatchToast(
      isAr ? '✓ تم تصدير حزمة ذراع البروفايل الرئيسي الموحد بالكامل!' : '✓ Unified Master Profile Arm exported!'
    );
    setTimeout(() => setDispatchToast(null), 3500);
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Direct Line Convergence to Classic Pro Engine */}
      {!hideLineConnector && (
        <ClassicProLineConnector
          currentLine="dynamic_cockpit"
          language={language}
          physicsConfig={physicsConfig}
          onNavigateTab={onNavigateTab}
        />
      )}

      {/* Top Banner: Master Tree Synchronous Status */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#070d1b] p-5 sm:p-6">
        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400 tabular-nums">
              <span className="text-emerald-400 font-semibold">
                {isAr ? 'متزامن مع Classic Pro Engine' : 'Synced with Classic Pro Engine'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {diagnostics.runtime === 'TAURI_DESKTOP_EXE'
                  ? 'Tauri Native Desktop IPC'
                  : isAr
                  ? 'ويندوز 11 محلي'
                  : 'Windows 11 Localhost'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-cyan-300">
                {telemetry.logitechSync.deviceName} ({telemetry.logitechSync.pollingRateHz}Hz)
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <Flame className="w-6 h-6 text-cyan-400 shrink-0" />
              <span>
                {isAr
                  ? 'غرفة القيادة الديناميكية ومصفوفة الإجراءات الحقيقية'
                  : 'Dynamic Cockpit & Real Hardware Action Matrix'}
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl leading-relaxed">
              {isAr
                ? 'واجهة قيادة فورية مرتبطة مباشرة بالمحرك الكلاسيكي (Classic Pro Engine): استقبال حقيقي للكيبورد وذراع التحكم بدون أي معطيات وهمية، تشغيل الماكرو السريع، ومزامنة Logitech (LGHUB) و TAInput.ini.'
                : 'Live cockpit directly lined into Classic Pro Engine: genuine keyboard, pointer, and USB gamepad I/O with zero mock telemetry, quick-action macros, Logitech (LGHUB) Lua, and live TAInput.ini.'}
            </p>
          </div>

          {/* Quick Action Buttons (Strict Single Line) */}
          <div className="flex items-center gap-2 flex-nowrap overflow-x-auto no-scrollbar shrink-0 max-w-full">
            <button
              type="button"
              data-testid="cockpit-run-one-line-btn"
              onClick={handleRunAllInOneLine}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-emerald-300 border border-emerald-500/40 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <GitBranch className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'تشغيل الكل في خط واحد' : 'Run All in One Line'}</span>
            </button>

            <button
              type="button"
              onClick={handleApply1000Hz}
              className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'تثبيت 1000Hz بالريجستري' : 'Lock 1000Hz Registry'}</span>
            </button>

            <button
              type="button"
              onClick={handleDeployLogitechLua}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/40 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileCode2 className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? 'نشر سكريبت Logitech Lua' : 'Deploy Logitech Lua'}</span>
            </button>

            <button
              type="button"
              data-testid="line1-build-all-exe-btn"
              onClick={handleExportWindowsExeKit}
              disabled={isBuildingAllExe}
              className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Package className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isBuildingAllExe
                  ? isAr
                    ? 'جاري بناء حزمة Classic Pro EXE...'
                    : 'Packaging Classic Pro EXE...'
                  : diagnostics.isTauriActive
                  ? isAr
                    ? 'بناء EXE (Classic Pro)'
                    : 'Build EXE (Classic Pro)'
                  : isAr
                  ? 'بناء Classic Pro → EXE (.zip)'
                  : 'Build Classic Pro → EXE'}
              </span>
            </button>
          </div>
        </div>

        {/* Line 1 Unified ClassicPro.ps1 Command Strip (Strict One Line · All 6 Lines + Logitech LED SDK) */}
        <div
          data-testid="line1-build-windows-exe-strip"
          className="mt-4 pt-3.5 border-t border-slate-800/80 flex items-center justify-between gap-2.5 flex-nowrap overflow-x-auto no-scrollbar text-xs"
        >
          <div className="flex items-center gap-2 min-w-0 flex-nowrap font-mono text-[11px] shrink-0">
            <span className="text-emerald-400 font-bold whitespace-nowrap shrink-0">
              {isAr ? 'أمر خط واحد (6/6 مسارات) ClassicPro.ps1:' : 'ONE-LINE BUILD (6/6) → ClassicPro.ps1:'}
            </span>
            <code
              dir="ltr"
              className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-cyan-300 whitespace-nowrap shrink-0"
            >
              {BUILD_WINDOWS_EXE_POWERSHELL_CMD}
            </code>
          </div>
          <div className="flex items-center gap-2 flex-nowrap shrink-0">
            <button
              type="button"
              onClick={handleCopyBuildCommand}
              className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedBuildCmd ? <Check className="w-3 h-3 text-emerald-400 shrink-0" /> : <Copy className="w-3 h-3 shrink-0" />}
              <span>{copiedBuildCmd ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ أمر PowerShell' : 'Copy Command'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadBuildPs1}
              className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-[11px] font-mono text-cyan-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3 h-3 shrink-0" />
              <span>ClassicPro.ps1</span>
            </button>
          </div>
        </div>

        {dispatchToast && (
          <div className="mt-4 p-3 bg-emerald-950/80 border border-emerald-500/50 rounded-xl text-xs font-mono font-semibold text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{dispatchToast}</span>
          </div>
        )}
      </div>

      {/* Workspace Row: Quick Action Sidebar + Live Controller HUD + Interconnected Tree Matrix */}
      <div className="flex flex-col xl:flex-row gap-6 items-start">
        <QuickActionSidebar
          language={language}
          macroTimings={macroTimings}
          activeMacro={telemetry.activeMacro}
          onScreenInputsEnabled={onScreenInputsEnabled}
          onToggleOnScreenInputs={handleToggleOnScreenInputs}
          onTriggerMacro={handleTriggerQuickMacro}
          onCancelMacro={handleCancelQuickMacro}
          macroOrder={macroOrder}
          macroShortcuts={macroShortcuts}
          onReorderMacros={handleReorderMacros}
          onReassignShortcut={handleReassignMacroShortcut}
          onResetMacroLayout={handleResetMacroLayout}
          onRecordingStateChange={setIsRecordingSequence}
          customMacros={customMacros}
          onSaveCustomMacro={handleSaveCustomMacro}
          onDeleteCustomMacro={handleDeleteCustomMacro}
          lastTriggeredId={lastTriggeredMacroId}
          triggerCount={macroTriggerCount}
        />

        {/* Grid: Real Hardware & Action Matrix (Left) + Synchronized 8-Leaf Tree Matrix (Right) */}
        <div className="flex-1 min-w-0 w-full grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Real-Time Hardware Controller & Interactive High-Speed Action Matrix (5 Cols) */}
          <div className="lg:col-span-5 bg-[#050914] border border-slate-800 rounded-2xl p-5 space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2 bg-cyan-950/60 border border-cyan-500/40 rounded-xl text-cyan-400 shrink-0">
                  <Gamepad2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white">
                    {isAr ? 'مصفوفة الإدخال والعتاد الحقيقي' : 'Real Hardware & Input Telemetry'}
                  </h3>
                  <p className="text-[11px] font-mono text-slate-400 truncate">
                    {controller.gamepadId}
                  </p>
                </div>
              </div>

              <span
                data-testid="real-input-source-badge"
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase shrink-0 border ${
                  controller.inputSource === 'idle'
                    ? 'bg-slate-900 text-slate-400 border-slate-700'
                    : controller.inputSource === 'gamepad'
                    ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40'
                    : controller.inputSource === 'quick_macro'
                    ? 'bg-amber-950/80 text-amber-300 border-amber-500/40'
                    : 'bg-cyan-950/80 text-cyan-300 border-cyan-500/40'
                }`}
              >
                {controller.inputSource === 'idle'
                  ? isAr
                    ? 'وضع الاستعداد (0)'
                    : 'REAL IDLE (0)'
                  : controller.inputSource === 'gamepad'
                  ? 'USB GAMEPAD'
                  : controller.inputSource === 'pointer_matrix'
                  ? isAr
                    ? 'ضغط مباشر'
                    : 'MATRIX LIVE'
                  : controller.inputSource === 'quick_macro'
                  ? 'MACRO LIVE'
                  : isAr
                  ? 'كيبورد حقيقي'
                  : 'KEYBOARD LIVE'}
              </span>
            </div>

            {/* Dual Analog Sticks Visualizer (Strictly Real Position — Rests at 0,0 when idle) */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 flex flex-col items-center space-y-2">
                <span className="text-[11px] font-semibold text-slate-300 text-center">
                  {isAr ? 'محور التوجيه (WASD / عصا L)' : 'Steer / Pitch Vector (L)'}
                </span>

                <div className="relative w-24 h-24 rounded-full border border-cyan-500/40 bg-[#030611] flex items-center justify-center overflow-hidden">
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-full h-px bg-cyan-500/20"></div>
                    <div className="absolute h-full w-px bg-cyan-500/20"></div>
                  </div>
                  <div
                    className="absolute rounded-full border border-dashed border-rose-500/40 pointer-events-none"
                    style={{
                      width: `${Math.max(8, physicsConfig.internalDeadzone * 100)}%`,
                      height: `${Math.max(8, physicsConfig.internalDeadzone * 100)}%`,
                    }}
                  ></div>
                  <div
                    className={`w-4 h-4 rounded-full border-2 border-white transition-transform duration-75 ${
                      controller.leftStick.magnitude > 0.01
                        ? 'bg-cyan-400 shadow-[0_0_10px_#06b6d4]'
                        : 'bg-slate-600'
                    }`}
                    style={{
                      transform: `translate(${controller.leftStick.curvedX * 36}px, ${controller.leftStick.curvedY * 36}px)`,
                    }}
                  ></div>
                </div>

                <div className="w-full flex justify-between text-[10px] font-mono tabular-nums text-slate-400 px-1">
                  <span>X: {controller.leftStick.curvedX.toFixed(2)}</span>
                  <span>Y: {controller.leftStick.curvedY.toFixed(2)}</span>
                  <span className="text-cyan-300 font-bold">R: {controller.leftStick.magnitude.toFixed(2)}</span>
                </div>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 flex flex-col items-center space-y-2">
                <span className="text-[11px] font-semibold text-slate-300 text-center">
                  {isAr ? 'محور الكاميرا (عصا R)' : 'Camera Swivel Vector (R)'}
                </span>

                <div className="relative w-24 h-24 rounded-full border border-indigo-500/40 bg-[#030611] flex items-center justify-center overflow-hidden">
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-full h-px bg-indigo-500/20"></div>
                    <div className="absolute h-full w-px bg-indigo-500/20"></div>
                  </div>
                  <div
                    className={`w-4 h-4 rounded-full border-2 border-white transition-transform duration-75 ${
                      controller.rightStick.magnitude > 0.01
                        ? 'bg-indigo-400 shadow-[0_0_10px_#6366f1]'
                        : 'bg-slate-600'
                    }`}
                    style={{
                      transform: `translate(${controller.rightStick.curvedX * 36}px, ${controller.rightStick.curvedY * 36}px)`,
                    }}
                  ></div>
                </div>

                <div className="w-full flex justify-between text-[10px] font-mono tabular-nums text-slate-400 px-1">
                  <span>X: {controller.rightStick.curvedX.toFixed(2)}</span>
                  <span>Y: {controller.rightStick.curvedY.toFixed(2)}</span>
                  <span className="text-indigo-300 font-bold">R: {controller.rightStick.magnitude.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Real Analog Triggers (L2 Brake / R2 Throttle) */}
            <div className="space-y-2 bg-slate-950/80 border border-slate-800 rounded-xl p-3">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
                <span>{isAr ? 'المشغلات الحقيقية (فرامل S/LT · تسارع W/RT)' : 'Real Triggers (Brake S/LT · Throttle W/RT)'}</span>
                <span className="text-cyan-400 tabular-nums">{telemetry.logitechSync.pollingRateHz}Hz</span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <div className="flex justify-between text-[10px] font-mono tabular-nums text-slate-400 mb-1">
                    <span>LT / Brake</span>
                    <span className="text-cyan-300">{(controller.leftTrigger * 100).toFixed(0)}%</span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800">
                    <div
                      className="bg-cyan-500 h-full rounded-full transition-all duration-75"
                      style={{ width: `${controller.leftTrigger * 100}%` }}
                    ></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[10px] font-mono tabular-nums text-slate-400 mb-1">
                    <span>RT / Throttle</span>
                    <span className="text-emerald-300">{(controller.rightTrigger * 100).toFixed(0)}%</span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800">
                    <div
                      className="bg-emerald-500 h-full rounded-full transition-all duration-75"
                      style={{ width: `${controller.rightTrigger * 100}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>

            {/* 100% REAL INTERACTIVE HIGH-SPEED ACTION MATRIX */}
            <div
              data-testid="high-speed-action-matrix"
              className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-white">
                    {isAr ? 'مصفوفة الإجراءات عالية السرعة (High-Speed Action Matrix)' : 'High-Speed Action Matrix (Real Live I/O)'}
                  </h4>
                  <p className="text-[10px] font-mono text-slate-400 tabular-nums mt-0.5">
                    {isAr
                      ? `اضغط بالكيبورد أو انقر مطولاً على أي زر · ${telemetry.activeKeysCount} نشط · ${telemetry.totalActuations} ضغطة مسجلة`
                      : `Press real keys or hold any button · ${telemetry.activeKeysCount} active · ${telemetry.totalActuations} actuations`}
                  </p>
                </div>
                {telemetry.totalActuations > 0 && (
                  <button
                    type="button"
                    onClick={() => globalTreeSynchronizer.resetRealCounters()}
                    className="px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-mono text-slate-300 cursor-pointer shrink-0"
                  >
                    {isAr ? 'تصفير العداد' : 'Reset'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {telemetry.actionMatrix.map((cell) => (
                  <button
                    key={cell.id}
                    type="button"
                    data-testid={`action-matrix-btn-${cell.id}`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      globalTreeSynchronizer.setInteractiveAction(cell.id, true);
                    }}
                    onPointerUp={() => globalTreeSynchronizer.setInteractiveAction(cell.id, false)}
                    onPointerLeave={() => globalTreeSynchronizer.setInteractiveAction(cell.id, false)}
                    onPointerCancel={() => globalTreeSynchronizer.setInteractiveAction(cell.id, false)}
                    className={`p-2.5 rounded-xl border text-start transition-colors select-none cursor-pointer ${
                      cell.isPressed
                        ? 'bg-cyan-500/20 border-cyan-400 text-white'
                        : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-bold truncate">
                        {isAr ? cell.labelAr : cell.labelEn}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ${
                          cell.isPressed
                            ? 'bg-cyan-400 text-slate-950'
                            : 'bg-slate-950 text-cyan-300 border border-slate-800'
                        }`}
                      >
                        {cell.boundKey}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mt-1.5 tabular-nums">
                      <span>{cell.isPressed ? `${cell.holdDurationMs}ms` : cell.scancode.split(' ')[0]}</span>
                      <span className={cell.actuationCount > 0 ? 'text-emerald-400 font-semibold' : ''}>
                        ×{cell.actuationCount}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Real Measured Physics & Pipeline Metrics */}
            <div className="grid grid-cols-3 gap-2 text-center font-mono tabular-nums">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                <span className="text-[10px] text-slate-400 block">{isAr ? 'السرعة الحقيقية' : 'Real Velocity'}</span>
                <span
                  data-testid="real-velocity-readout"
                  className={`text-sm font-bold ${telemetry.isSupersonic ? 'text-amber-300' : 'text-cyan-300'}`}
                >
                  {telemetry.currentVelocityUu} uu/s
                </span>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                <span className="text-[10px] text-slate-400 block">{isAr ? 'زاوية الانزلاق' : 'Real Slip'}</span>
                <span className="text-sm font-bold text-indigo-300">{telemetry.slipAngleDeg.toFixed(1)}°</span>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                <span className="text-[10px] text-slate-400 block">{isAr ? 'زمن الحوسبة' : 'Compute'}</span>
                <span className="text-sm font-bold text-emerald-300">{telemetry.measuredComputeUs.toFixed(0)} µs</span>
              </div>
            </div>
          </div>

          {/* Right Column: Synchronized 8-Leaf Hierarchical Tree Matrix (7 Cols) */}
          <div className="lg:col-span-7 bg-[#050914] border border-slate-800 rounded-2xl p-5 space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-cyan-950/60 border border-cyan-500/40 rounded-xl text-cyan-400">
                  <GitBranch className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {isAr ? 'مصفوفة العقد الثمانية في النظام الهرمي المتزامن' : 'Synchronized 8-Node Hierarchical Matrix'}
                  </h3>
                  <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                    Rev #{telemetry.hierarchy.syncRevision} · {telemetry.logitechSync.deviceName} · LOCAL_PC · SQLite WAL
                  </p>
                </div>
              </div>

              <span className="text-[11px] font-mono font-semibold text-emerald-400 tabular-nums shrink-0">
                REV #{telemetry.hierarchy.syncRevision}
              </span>
            </div>

            {/* 8-Leaf Real Synchronized Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {telemetry.leaves.map((leaf) => (
                <button
                  key={leaf.id}
                  type="button"
                  onClick={() => {
                    if (leaf.targetRoute === 'hardware') onNavigateTab('hardware_health');
                    else if (leaf.targetRoute === 'keyboard') onNavigateTab('layer0');
                    else if (leaf.targetRoute === 'classic_pro') onNavigateTab('classic_pro');
                    else if (leaf.targetRoute === 'symmetric') onNavigateTab('unreal_symmetric');
                    else if (leaf.targetRoute === 'profiles') onNavigateTab('profiles');
                    else if (leaf.targetRoute === 'cockpit') {
                      document
                        .querySelector('[data-testid="high-speed-action-matrix"]')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    } else if (leaf.targetRoute === 'logitech_settings') {
                      window.dispatchEvent(
                        new CustomEvent('fnpro_open_engine_settings', {
                          detail: { tab: 'logitech' },
                        })
                      );
                    }
                  }}
                  className="bg-slate-950/80 border border-slate-800 hover:border-cyan-500/50 rounded-xl p-3.5 space-y-2 text-start transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-slate-100 group-hover:text-cyan-300 transition-colors truncate">
                      {isAr ? leaf.nameAr : leaf.nameEn}
                    </h4>
                    <span
                      className={`text-[10px] font-mono font-semibold shrink-0 ${
                        leaf.status === 'ACTIVE'
                          ? 'text-emerald-400'
                          : leaf.status === 'SYNCED'
                          ? 'text-cyan-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {leaf.status}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-400 leading-snug">
                    {isAr ? leaf.detailAr : leaf.detailEn}
                  </p>

                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 border-t border-slate-800/80 pt-2 tabular-nums">
                    <span className="text-cyan-300 font-semibold truncate">{leaf.liveMetric}</span>
                    <span>{leaf.latencyUs.toFixed(1)} µs</span>
                  </div>
                </button>
              ))}
            </div>

          {/* Dynamic Code & Packaging Tabs */}
          <div className="border border-slate-800 rounded-xl bg-[#030611] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setActiveCodeTab('tainput')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
                    activeCodeTab === 'tainput'
                      ? 'bg-cyan-500 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  TAInput.ini
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCodeTab('lua')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
                    activeCodeTab === 'lua'
                      ? 'bg-cyan-500 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  Logitech LGHUB Lua
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCodeTab('unified_arm')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
                    activeCodeTab === 'unified_arm'
                      ? 'bg-emerald-500 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  {isAr ? 'ذراع البروفايل الموحد' : 'Unified Profile Arm'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCodeTab('packaging')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
                    activeCodeTab === 'packaging'
                      ? 'bg-emerald-500 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  ClassicPro.ps1
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCodeTab('logitech_led')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
                    activeCodeTab === 'logitech_led'
                      ? 'bg-cyan-500 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  {isAr ? 'Logitech LED SDK (UDK + C#)' : 'Logitech LED SDK'}
                </button>
              </div>

              <button
                type="button"
                onClick={handleCopyActiveCode}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono text-slate-300 cursor-pointer"
              >
                {copiedCodeTab ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCodeTab ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ' : 'Copy')}</span>
              </button>
            </div>

            {/* Code Output Viewer */}
            <div dir="ltr" className="max-h-48 overflow-y-auto rounded-lg bg-[#02040a] p-3 border border-slate-800 text-[11px] font-mono text-slate-300 text-left">
              {activeCodeTab === 'tainput' && (
                <pre className="whitespace-pre-wrap">{liveTaInputContent}</pre>
              )}
              {activeCodeTab === 'lua' && (
                <pre className="whitespace-pre-wrap">{liveLuaScript}</pre>
              )}
              {activeCodeTab === 'unified_arm' && (
                <div className="space-y-2">
                  <p className="text-emerald-300 font-bold" dir={isAr ? 'rtl' : 'ltr'}>
                    {isAr
                      ? `ذراع البروفايل الموحد الديناميكي: ${activeArm.activeProfile.name} (جميع المسارات الـ 6 متصلة)`
                      : `Unified Master Profile Arm: ${activeArm.activeProfile.name} (All 6 Lines Synced)`}
                  </p>
                  <pre className="whitespace-pre-wrap text-slate-300">{liveUnifiedArmJson}</pre>
                </div>
              )}
              {activeCodeTab === 'packaging' && (
                <div className="space-y-2">
                  <p className="text-emerald-300 font-bold" dir={isAr ? 'rtl' : 'ltr'}>
                    {isAr
                      ? 'ملف التجميع المُصحح لويندوز 11 (ClassicPro.ps1 — يدعم x86_64 MSVC و dist-exe و Logitech LED DLL):'
                      : 'Windows 11 Standalone EXE Builder (ClassicPro.ps1 — x86_64 MSVC + dist-exe + Logitech LED DLL):'}
                  </p>
                  <pre className="whitespace-pre-wrap text-slate-300">{packagingBundle.buildPs1}</pre>
                </div>
              )}
              {activeCodeTab === 'logitech_led' && (
                <div className="space-y-2">
                  <p className="text-cyan-300 font-bold" dir={isAr ? 'rtl' : 'ltr'}>
                    {isAr
                      ? 'حزمة Logitech Gaming LED SDK (C# LogitechGSDK.cs + Epic UDK DLLBind) مدمجة تلقائياً داخل حزمة EXE:'
                      : 'Logitech Gaming LED SDK (C# LogitechGSDK.cs + Epic UDK DLLBind) bundled into dist-exe\\logitech-led-sdk:'}
                  </p>
                  <pre className="whitespace-pre-wrap text-slate-300">{liveLedSdkPreview}</pre>
                </div>
              )}
            </div>

            {/* Bottom Actions for Active Tab */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
              <span className="text-slate-400 text-[11px] font-mono">
                {isAr ? `البروفايل المتصل: ${activeArm.activeProfile.name}` : `Bound Arm: ${activeArm.activeProfile.name}`}
              </span>

              <div className="flex items-center gap-2">
                {activeCodeTab === 'packaging' ? (
                  <button
                    type="button"
                    onClick={handleDownloadBuildPs1}
                    className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تحميل ClassicPro.ps1' : 'Download ClassicPro.ps1'}</span>
                  </button>
                ) : activeCodeTab === 'unified_arm' ? (
                  <button
                    type="button"
                    onClick={handleExportUnifiedArmJson}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-mono font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تصدير ذراع البروفايل (.json)' : 'Export Unified Arm (.json)'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('classic_pro')}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 font-mono font-semibold text-xs flex items-center gap-1.5 border border-slate-700 cursor-pointer"
                  >
                    <Rocket className="w-3.5 h-3.5" />
                    <span>{isAr ? 'معايرة في Classic Pro Engine' : 'Tune in Classic Pro Engine'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>

      {/* Macro Templates Repository (Persisted inside Unified Profile -> microsoftGameInput) */}
      <MacroTemplatesPanel
        language={language}
        templates={effectiveMacroTemplates}
        activeTemplateId={effectiveActiveTemplateId}
        comparedTemplateIds={validComparedTemplateIds}
        microsoftGameInput={activeArm.microsoftGameInput}
        onSaveTemplate={handleSaveMacroTemplate}
        onLoadTemplate={handleLoadMacroTemplate}
        onToggleCompareTemplate={handleToggleCompareTemplate}
        onDeleteTemplate={handleDeleteMacroTemplate}
      />

      {/* Side-by-Side Macro Template Timeline Comparison Preview */}
      <MacroTemplateTimelineComparison
        language={language}
        templates={effectiveMacroTemplates}
        selectedTemplateIds={validComparedTemplateIds}
        activeTemplateId={effectiveActiveTemplateId}
        onToggleSelectTemplate={handleToggleCompareTemplate}
        onLoadTemplate={(tpl) => handleLoadMacroTemplate(tpl, false)}
      />

      {/* Integrated 9-Module Dynamic Autonomous Dual-Pipeline Subsystem */}
      <AutonomousDualPipelinePanel
        language={language}
        telemetry={telemetry}
        physicsConfig={physicsConfig}
        macroTimings={macroTimings}
        onDispatchToast={(msg) => {
          setDispatchToast(msg);
          setTimeout(() => setDispatchToast(null), 3500);
        }}
      />
    </div>
  );
};
