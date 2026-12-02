import React, { useState, useEffect } from 'react';
import { Language } from '../types/engine';
import {
  Settings2,
  FolderLock,
  CheckCircle2,
  AlertCircle,
  Download,
  RotateCcw,
  Terminal,
  Save,
  MousePointer2,
  Info,
} from 'lucide-react';
import {
  GHUB_DIRECTORY_PRESETS,
  LOGITECH_DEVICE_PRESETS,
  LogitechPollingRateHz,
  LogitechSyncConfig,
  getLogitechSyncConfig,
  setLogitechSyncConfig,
  resetLogitechSyncConfig,
  validateGHubDirectoryPath,
  generateRobustGHubBatchScript,
} from '../utils/ghubDirectoryConfig';
import { globalTreeSynchronizer } from '../services/treeSynchronizerEngine';

interface EngineSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  initialTab?: 'logitech';
  onDispatchToast?: (msg: string) => void;
}

const POLLING_RATE_OPTIONS: LogitechPollingRateHz[] = [1000, 2000, 4000, 8000];

export const EngineSettingsModal: React.FC<EngineSettingsModalProps> = ({
  isOpen,
  onClose,
  language,
  onDispatchToast,
}) => {
  const isAr = language === 'ar';

  // Logitech Hardware Sync State
  const [logitechConfig, setLogitechConfig] = useState<LogitechSyncConfig>(() =>
    getLogitechSyncConfig()
  );
  const [selectedPresetId, setSelectedPresetId] = useState<string>('default_localappdata');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const activeLogitech = getLogitechSyncConfig();
      setLogitechConfig(activeLogitech);
      const matched = GHUB_DIRECTORY_PRESETS.find(
        (p) => p.path.toLowerCase() === activeLogitech.scriptsDirectory.toLowerCase()
      );
      setSelectedPresetId(matched ? matched.id : 'custom');
      setValidationError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const notify = (msg: string) => {
    setSaveToast(msg);
    onDispatchToast?.(msg);
    setTimeout(() => setSaveToast(null), 3200);
  };

  const handleSelectDirectoryPreset = (preset: (typeof GHUB_DIRECTORY_PRESETS)[0]) => {
    setSelectedPresetId(preset.id);
    setLogitechConfig((prev) => ({ ...prev, scriptsDirectory: preset.path }));
    setValidationError(null);
  };

  const handleDirectoryInputChange = (val: string) => {
    setLogitechConfig((prev) => ({ ...prev, scriptsDirectory: val }));
    setSelectedPresetId('custom');
    const validation = validateGHubDirectoryPath(val);
    setValidationError(
      validation.isValid
        ? null
        : isAr
        ? validation.errorAr || 'مسار غير صحيح'
        : validation.errorEn || 'Invalid path'
    );
  };

  const handleSelectDevice = (deviceId: string) => {
    const preset = LOGITECH_DEVICE_PRESETS.find((d) => d.id === deviceId);
    if (!preset) return;
    setLogitechConfig((prev) => ({
      ...prev,
      deviceId: preset.id,
      deviceName: preset.name,
      gameProfileName: preset.defaultLuaProfileName,
      pollingRateHz:
        prev.pollingRateHz > preset.maxPollingHz ? preset.maxPollingHz : prev.pollingRateHz,
    }));
  };

  const handleSaveLogitechSync = () => {
    const validation = validateGHubDirectoryPath(logitechConfig.scriptsDirectory);
    if (!validation.isValid) {
      setValidationError(
        isAr
          ? validation.errorAr || 'مسار غير صحيح'
          : validation.errorEn || 'Invalid directory path'
      );
      return;
    }

    const res = setLogitechSyncConfig({
      scriptsDirectory: logitechConfig.scriptsDirectory,
      deviceId: logitechConfig.deviceId,
      deviceName: logitechConfig.deviceName,
      pollingRateHz: logitechConfig.pollingRateHz,
      luaHookEnabled: logitechConfig.luaHookEnabled,
      autoSyncOnChange: logitechConfig.autoSyncOnChange,
      onboardMemoryMode: logitechConfig.onboardMemoryMode,
      gameProfileName: logitechConfig.gameProfileName,
    });

    if (res.success && res.config) {
      setLogitechConfig(res.config);
      globalTreeSynchronizer.syncLogitechSettings(res.config);
      notify(
        isAr
          ? `تمت مزامنة إعدادات Logitech (${res.config.deviceName} · ${res.config.pollingRateHz}Hz) وتحديث النظام الهرمي.`
          : `Synchronized Logitech settings (${res.config.deviceName} · ${res.config.pollingRateHz}Hz) across the hierarchy.`
      );
    } else {
      setValidationError(isAr ? res.errorAr || res.error || 'فشل الحفظ' : res.error || 'Failed to save');
    }
  };

  const handleResetLogitech = () => {
    const restored = resetLogitechSyncConfig();
    setLogitechConfig(restored);
    setSelectedPresetId('default_localappdata');
    setValidationError(null);
    globalTreeSynchronizer.syncLogitechSettings(restored);
    notify(
      isAr
        ? 'تمت استعادة الإعدادات القياسية لـ Logitech (LGHUB).'
        : 'Restored default Logitech (LGHUB) hardware settings.'
    );
  };

  const handleDownloadDiagnosticBatch = () => {
    const batContent = generateRobustGHubBatchScript(
      `-- FNPro Master Engine Verified Logitech Lua Hook\n-- Hardware: ${logitechConfig.deviceName} (${logitechConfig.pollingRateHz}Hz)\n-- Profile: ${logitechConfig.gameProfileName}\n-- Locked Logitech Directory: ${logitechConfig.scriptsDirectory}\nfunction OnEvent(event, arg)\n  -- Logitech LGHUB direct macro hook\nend\n`,
      logitechConfig.scriptsDirectory
    );
    const blob = new Blob([batContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'verify_logitech_lghub_path.bat';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    notify(
      isAr
        ? 'تم تحميل ملف فحص مسار Logitech (verify_logitech_lghub_path.bat).'
        : 'Downloaded Logitech path verifier (verify_logitech_lghub_path.bat).'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'إعدادات Logitech (عتاد LGHUB)' : 'Logitech Settings (LGHUB Hardware)'}
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="bg-[#060b16] border border-slate-700/80 rounded-2xl max-w-3xl w-full p-5 sm:p-6 space-y-5 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-cyan-950/60 border border-cyan-500/40 rounded-xl text-cyan-400">
              <Settings2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                <MousePointer2 className="w-4 h-4 text-cyan-400" />
                <span>
                  {isAr
                    ? 'إعدادات Logitech (مزامنة عتاد LGHUB المحلية)'
                    : 'Logitech Settings (Local LGHUB Hardware Sync)'}
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {isAr
                  ? 'ضبط المزامنة المحلية المباشرة مع عتاد Logitech وملفات Lua ضمن النظام الهرمي (بدون أي API خارجي)'
                  : 'Direct local peripheral synchronization for Logitech LGHUB & Lua scripts inside the hierarchy (zero external APIs)'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="text-slate-400 hover:text-white px-2.5 py-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer text-sm font-bold"
          >
            ✕
          </button>
        </div>

        {/* Toast */}
        {saveToast && (
          <div className="p-3 bg-emerald-950/70 border border-emerald-500/40 rounded-xl text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{saveToast}</span>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="space-y-4 overflow-y-auto pr-1 flex-1">
              {/* Clarification Banner: Logitech vs Google's GHub */}
              <div className="p-3.5 bg-cyan-950/30 border border-cyan-500/35 rounded-xl flex items-start gap-3">
                <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed text-slate-200 space-y-1">
                  <div className="font-bold text-cyan-300">
                    {isAr
                      ? 'توضيح مهم: هذا القسم مخصص لبرنامج عتاد Logitech (LGHUB) وليس منصة Google GHub'
                      : 'Important Clarification: Logitech Peripheral Software (LGHUB) — Not Google GHub'}
                  </div>
                  <p className="text-slate-300">
                    {isAr
                      ? 'تمت إعادة تسمية هذا القسم إلى «إعدادات Logitech» لإزالة أي التباس: هذه الإعدادات تتزامن حصرياً مع أجهزة وبرمجيات شركة Logitech (مثل G PRO X و G502 X وسكريبتات Lua في مجلد LGHUB على ويندوز)، وهي مختلفة جذرياً عن منصة GHub الطرفية التابعة لشركة Google.'
                      : 'Renamed to Logitech Settings to remove ambiguity: these controls synchronize strictly with Logitech gaming peripherals and Logitech G HUB Lua drivers (%LOCALAPPDATA%\\LGHUB\\scripts), completely separate from Google’s terminal platform ("GHub").'}
                  </p>
                </div>
              </div>

              {/* Logitech Device & Polling Sync Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 bg-slate-900/70 border border-slate-800 rounded-xl space-y-2">
                  <label className="text-xs font-bold text-slate-200 flex items-center justify-between">
                    <span>{isAr ? 'جهاز Logitech المستهدف للمزامنة' : 'Target Logitech Peripheral'}</span>
                    <span className="text-[11px] font-mono text-cyan-400">Logitech</span>
                  </label>
                  <select
                    value={logitechConfig.deviceId}
                    onChange={(e) => handleSelectDevice(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                  >
                    {LOGITECH_DEVICE_PRESETS.map((dev) => (
                      <option key={dev.id} value={dev.id}>
                        {dev.name} ({isAr ? dev.categoryAr : dev.categoryEn})
                      </option>
                    ))}
                  </select>
                  <div className="text-[11px] font-mono text-slate-400">
                    {isAr ? 'ملف البروفايل في Logitech:' : 'Logitech Profile Name:'}{' '}
                    <span className="text-cyan-300">{logitechConfig.gameProfileName}</span>
                  </div>
                </div>

                <div className="p-3.5 bg-slate-900/70 border border-slate-800 rounded-xl space-y-2">
                  <div className="text-xs font-bold text-slate-200 flex items-center justify-between">
                    <span>{isAr ? 'معدل بث Logitech (Polling Rate)' : 'Logitech Polling Rate'}</span>
                    <span className="text-[11px] font-mono text-emerald-400 tabular-nums">
                      {logitechConfig.pollingRateHz} Hz ({(1000 / logitechConfig.pollingRateHz).toFixed(2)}ms)
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {POLLING_RATE_OPTIONS.map((rate) => {
                      const active = logitechConfig.pollingRateHz === rate;
                      return (
                        <button
                          key={rate}
                          type="button"
                          onClick={() =>
                            setLogitechConfig((prev) => ({ ...prev, pollingRateHz: rate }))
                          }
                          className={`py-2 rounded-lg text-xs font-mono font-bold tabular-nums transition-colors cursor-pointer ${
                            active
                              ? 'bg-cyan-500 text-slate-950'
                              : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-cyan-500/40'
                          }`}
                        >
                          {rate}Hz
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={logitechConfig.luaHookEnabled}
                        onChange={(e) =>
                          setLogitechConfig((prev) => ({
                            ...prev,
                            luaHookEnabled: e.target.checked,
                          }))
                        }
                        className="accent-cyan-500"
                      />
                      <span>{isAr ? 'تفعيل محرك Logitech Lua' : 'Enable Logitech Lua Hook'}</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={logitechConfig.autoSyncOnChange}
                        onChange={(e) =>
                          setLogitechConfig((prev) => ({
                            ...prev,
                            autoSyncOnChange: e.target.checked,
                          }))
                        }
                        className="accent-cyan-500"
                      />
                      <span>{isAr ? 'مزامنة تلقائية' : 'Auto-Sync'}</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Active Locked Logitech Directory */}
              <div className="p-3.5 bg-slate-900/70 border border-slate-800 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                    <FolderLock className="w-4 h-4 text-cyan-400" />
                    <span>
                      {isAr
                        ? 'مسار مجلد سكريبتات Logitech (LGHUB) النشط:'
                        : 'Active Logitech (LGHUB) Scripts Directory:'}
                    </span>
                  </span>
                  <span className="text-[11px] font-mono text-emerald-400">
                    {isAr ? 'متزامن مع الهرم الرئيسي' : 'Synced to Hierarchy'}
                  </span>
                </div>
                <input
                  type="text"
                  value={logitechConfig.scriptsDirectory}
                  onChange={(e) => handleDirectoryInputChange(e.target.value)}
                  placeholder="%LOCALAPPDATA%\LGHUB\scripts"
                  dir="ltr"
                  className={`w-full bg-slate-950 border rounded-lg px-3 py-2 text-xs font-mono text-cyan-200 outline-none ${
                    validationError
                      ? 'border-rose-500'
                      : 'border-slate-700 focus:border-cyan-400'
                  }`}
                />
                {validationError && (
                  <p className="text-xs text-rose-400 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{validationError}</span>
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {GHUB_DIRECTORY_PRESETS.map((preset) => {
                    const isSelected = selectedPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectDirectoryPreset(preset)}
                        className={`p-2.5 rounded-lg border text-start transition-colors cursor-pointer space-y-0.5 ${
                          isSelected
                            ? 'bg-cyan-950/50 border-cyan-400 text-white'
                            : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="text-xs font-bold truncate">
                          {isAr ? preset.labelAr : preset.labelEn}
                        </div>
                        <div className="text-[11px] font-mono text-cyan-300 truncate" dir="ltr">
                          {preset.path}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Backend .BAT Preview */}
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-1.5 font-mono">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="text-cyan-400 flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5" />
                    <span>
                      {isAr
                        ? 'معاينة ربط Logitech داخل ملفات .bat الخلفية:'
                        : 'Logitech LGHUB .bat Sync Target Preview:'}
                    </span>
                  </span>
                  <span>{logitechConfig.deviceName}</span>
                </div>
                <pre
                  dir="ltr"
                  className="text-[11px] text-slate-300 p-2 bg-[#02050c] rounded border border-slate-800/80 overflow-x-auto"
                >{`:: Logitech Hardware (LGHUB) Target — ${logitechConfig.deviceName} (${logitechConfig.pollingRateHz}Hz)
set "LOGITECH_SCRIPTS_DIR=${logitechConfig.scriptsDirectory}"
if not exist "%LOGITECH_SCRIPTS_DIR%" mkdir "%LOGITECH_SCRIPTS_DIR%" 2>nul`}</pre>
              </div>
        </div>

        {/* Footer Actions */}
        <div className="border-t border-slate-800 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetLogitech}
              className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 rounded-xl font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
              <span>{isAr ? 'استعادة افتراضي Logitech' : 'Reset Logitech Default'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadDiagnosticBatch}
              className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-500/40 rounded-xl font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isAr ? 'فحص مسار Logitech (.bat)' : 'Verify Logitech (.bat)'}</span>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-xl cursor-pointer"
            >
              {isAr ? 'إغلاق' : 'Close'}
            </button>
            <button
              type="button"
              onClick={handleSaveLogitechSync}
              className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{isAr ? 'حفظ ومزامنة Logitech' : 'Save & Sync Logitech'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
