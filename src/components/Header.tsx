import React, { useState, useEffect } from 'react';
import { ActiveTab, Language } from '../types/engine';
import {
  Rocket,
  Settings2,
  Languages,
  Terminal,
  Download,
  Copy,
  Check,
  ExternalLink,
  X,
  GitBranch,
  MousePointer2,
  Menu,
  Palette,
} from 'lucide-react';
import { isTauriDesktop } from '../services/tauriRuntime';
import { GitHubSyncModal } from './GitHubSyncModal';
import { EngineSettingsModal } from './EngineSettingsModal';
import { UNIFIED_DESKTOP_NAV_ITEMS } from './LocalDesktopSidebar';
import { ResolvedLocalTheme } from '../services/localThemeEngine';

interface HeaderProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  onOpenDeveloperHub?: () => void;
  onOpenMobileNav?: () => void;
  onOpenThemeStudio?: () => void;
  resolvedTheme?: ResolvedLocalTheme;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  language,
  setLanguage,
  onOpenDeveloperHub,
  onOpenMobileNav,
  onOpenThemeStudio,
  resolvedTheme,
}) => {
  const isAr = language === 'ar';
  const [dispatchToast, setDispatchToast] = useState<string | null>(null);
  const [showRLLaunchModal, setShowRLLaunchModal] = useState<boolean>(false);
  const [showGitHubModal, setShowGitHubModal] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [copiedCmd, setCopiedCmd] = useState<boolean>(false);

  useEffect(() => {
    const onOpenEngineSettings = () => {
      setShowSettingsModal(true);
    };
    window.addEventListener('fnpro_open_engine_settings', onOpenEngineSettings);
    return () => window.removeEventListener('fnpro_open_engine_settings', onOpenEngineSettings);
  }, []);

  const openLogitechSettings = () => {
    setShowSettingsModal(true);
  };

  const activeNav =
    UNIFIED_DESKTOP_NAV_ITEMS.find((item) => item.isActive(activeTab)) ??
    UNIFIED_DESKTOP_NAV_ITEMS[0];
  const ActiveIcon = activeNav.icon;

  const epicLaunchUri = 'com.epicgames.launcher://apps/Sugar?action=launch&silent=true';
  const windowsRunCmd = 'start com.epicgames.launcher://apps/Sugar?action=launch';

  const handleCopyCmd = () => {
    navigator.clipboard.writeText(windowsRunCmd);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  const handleDownloadBat = () => {
    const batContent = `@echo off\r\nsetlocal EnableDelayedExpansion\r\ncall :Log INFO "Launching Rocket League via Epic Games Launcher"\r\nstart com.epicgames.launcher://apps/Sugar?action=launch\r\nexit /b 0\r\n\r\n:Log\r\nset "LOG_TS=%TIME:~0,8%"\r\nset "LOG_TS=!LOG_TS: =0!"\r\necho [!LOG_TS!][FNPro][%~1] %~2\r\ngoto :eof\r\n`;
    const blob = new Blob([batContent], { type: 'application/x-bat' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'launch_rocket_league.bat';
    link.click();
    URL.revokeObjectURL(url);
  };

  // 1-Click Native Logitech LGHUB Execution
  const handleLaunchLogitech = async () => {
    if (isTauriDesktop()) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('launch_logitech_ghub');
        setDispatchToast(isAr ? '✓ تم تشغيل برنامج Logitech (LGHUB) بنجاح!' : '✓ Logitech (LGHUB) dispatched!');
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        setDispatchToast(`Notice: ${msg}`);
      }
    } else {
      try {
        const a = document.createElement('a');
        a.href = 'lghub://';
        a.click();
      } catch {}
      setDispatchToast(isAr ? 'تم إرسال أمر تشغيل Logitech (lghub://)' : 'Dispatched Logitech (lghub://)');
    }
    setTimeout(() => setDispatchToast(null), 3000);
  };

  // 1-Click Native Rocket League Launch
  const handleLaunchRocketLeague = async () => {
    if (isTauriDesktop()) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('launch_rocket_league');
        setDispatchToast(isAr ? '✓ تم إطلاق روكيت ليج عبر المحرك!' : '✓ Rocket League dispatched!');
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        setDispatchToast(`Notice: ${msg}`);
      }
    } else {
      try {
        const a = document.createElement('a');
        a.href = epicLaunchUri;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } catch {
        // ignore
      }
      setShowRLLaunchModal(true);
      setDispatchToast(isAr ? 'تشغيل روكيت ليج...' : 'Dispatched Rocket League');
    }
    setTimeout(() => setDispatchToast(null), 3000);
  };

  return (
    <header
      className="sticky top-[38px] z-30 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'var(--re-chrome)',
        borderColor: 'var(--re-border)',
      }}
    >
      {/* Strict Single-Row Contextual Desktop Workspace Toolbar */}
      <div className="px-4 sm:px-6 h-13 flex items-center justify-between gap-3 flex-nowrap">
        {/* Start: Mobile Menu + Single-Line Active Local View Breadcrumb */}
        <div className="flex items-center gap-2.5 min-w-0 flex-nowrap">
          {onOpenMobileNav && (
            <button
              type="button"
              onClick={onOpenMobileNav}
              aria-label={isAr ? 'فتح القائمة الجانبية' : 'Open navigation drawer'}
              className="lg:hidden p-2 rounded-lg border cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--re-surface)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text-primary)',
              }}
            >
              <Menu className="w-4 h-4" />
            </button>
          )}

          <div
            className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--re-accent-soft)',
              borderColor: 'var(--re-accent-border)',
            }}
          >
            <ActiveIcon className="w-3.5 h-3.5" style={{ color: 'var(--re-accent)' }} />
          </div>

          <div className="flex items-center gap-2 min-w-0 flex-nowrap">
            <h1
              className="text-sm font-bold whitespace-nowrap shrink-0 leading-none"
              style={{ color: 'var(--re-text-primary)' }}
            >
              {isAr ? activeNav.labelAr : activeNav.labelEn}
            </h1>
            <span className="opacity-40 hidden xl:inline shrink-0" aria-hidden="true">·</span>
            <p
              className="text-[11px] font-mono truncate hidden xl:block"
              style={{ color: 'var(--re-text-muted)' }}
            >
              {isAr ? activeNav.descAr : activeNav.descEn}
            </p>
          </div>
        </div>

        {/* End: Focused Local Desktop Controls (Strict One Line) */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap overflow-x-auto no-scrollbar shrink-0">
          {dispatchToast && (
            <span className="hidden xl:inline-block text-[11px] font-mono font-bold text-emerald-400 bg-emerald-950/80 px-2.5 py-1 rounded border border-emerald-500/40 whitespace-nowrap shrink-0">
              {dispatchToast}
            </span>
          )}

          <button
            type="button"
            onClick={handleLaunchRocketLeague}
            title={isAr ? 'تشغيل روكيت ليج المباشر (1-Click)' : 'Launch Rocket League (1-Click)'}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--re-accent)',
              color: 'var(--re-accent-fg)',
            }}
          >
            <Rocket className="w-3.5 h-3.5" />
            <span>{isAr ? 'تشغيل RL' : 'Launch RL'}</span>
          </button>

          <button
            type="button"
            onClick={handleLaunchLogitech}
            title={isAr ? 'تشغيل برنامج عتاد Logitech (LGHUB) — منفصل عن Google GHub' : 'Launch Logitech peripheral driver (LGHUB)'}
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--re-surface)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text-primary)',
            }}
          >
            <MousePointer2 className="w-3.5 h-3.5" style={{ color: 'var(--re-accent)' }} />
            <span className="font-mono">LGHUB</span>
          </button>

          {/* Logitech Settings Button */}
          <button
            type="button"
            onClick={openLogitechSettings}
            data-testid="open-logitech-settings-btn"
            title={isAr ? 'إعدادات Logitech (مزامنة العتاد ومسار LGHUB — منفصل عن Google GHub)' : 'Logitech Settings (Peripheral Sync & LGHUB Path)'}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--re-surface)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text-primary)',
            }}
          >
            <Settings2 className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">{isAr ? 'إعدادات Logitech' : 'Logitech Settings'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGitHubModal(true)}
            title={isAr ? 'مزامنة مستودع GitHub المحلي' : 'Local GitHub Sync Scripts'}
            className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--re-surface)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text-secondary)',
            }}
          >
            <GitBranch className="w-3.5 h-3.5 text-emerald-400" />
            <span>{isAr ? 'مزامنة GitHub' : 'GitHub Sync'}</span>
          </button>

          {/* Developer & Admin Hub Modal Trigger */}
          <button
            type="button"
            onClick={onOpenDeveloperHub}
            data-testid="open-admin-dev-hub-btn"
            title={isAr ? 'إدارة المحرك والمطورين (الوضع المحلي)' : 'Engine Admin & Local Developer Suite'}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--re-surface)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text-primary)',
            }}
          >
            <Terminal className="w-3.5 h-3.5" style={{ color: 'var(--re-accent)' }} />
            <span className="hidden md:inline">{isAr ? 'إدارة المحرك' : 'Admin & Dev'}</span>
          </button>

          {onOpenThemeStudio && (
            <button
              type="button"
              onClick={onOpenThemeStudio}
              title={isAr ? 'واجهة الألوان والمظهر' : 'Color & Theme Studio'}
              className="flex items-center gap-1.5 px-2 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--re-surface)',
                borderColor: 'var(--re-border)',
                color: 'var(--re-text-primary)',
              }}
            >
              <Palette className="w-3.5 h-3.5" style={{ color: resolvedTheme?.activeAccent ?? 'var(--re-accent)' }} />
            </button>
          )}

          {/* Language Switcher */}
          <button
            type="button"
            onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--re-surface)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text-primary)',
            }}
          >
            <Languages className="w-3.5 h-3.5" style={{ color: 'var(--re-text-muted)' }} />
            <span>{language === 'ar' ? 'EN' : 'عربي'}</span>
          </button>
        </div>
      </div>

      {/* Local Logitech LGHUB Settings Modal */}
      <EngineSettingsModal
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        language={language}
        onDispatchToast={setDispatchToast}
      />

      {/* Local Rocket League Launcher Helper Modal */}
      {showRLLaunchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div
            className="border rounded-xl w-full max-w-lg p-5 shadow-2xl space-y-4"
            style={{
              backgroundColor: 'var(--re-surface)',
              borderColor: 'var(--re-border)',
              color: 'var(--re-text-primary)',
            }}
            dir={isAr ? 'rtl' : 'ltr'}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--re-border)' }}>
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-lg border flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--re-accent-soft)',
                    borderColor: 'var(--re-accent-border)',
                    color: 'var(--re-accent)',
                  }}
                >
                  <Rocket className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold" style={{ color: 'var(--re-text-primary)' }}>
                    {isAr ? 'مشغّل روكيت ليج المباشر لويندوز 11' : 'Rocket League Local Windows Launcher'}
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--re-text-muted)' }}>
                    {isAr ? 'بروتوكول Epic Games الرسمي ومثبت التشغيل السريع' : 'Official Epic Games protocol & quick launch scripts'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRLLaunchModal(false)}
                className="p-1.5 rounded-lg transition cursor-pointer"
                style={{ color: 'var(--re-text-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--re-text-secondary)' }}>
              {isAr
                ? 'تم إرسال أمر التشغيل تلقائياً. إذا منع المتصفح تشغيل التطبيق المباشر بسبب قيود الأمان، يمكنك استخدام الخيارات التالية فوراً:'
                : 'The launch protocol was dispatched. If your browser restricts direct application execution, use one of the verified local options below:'}
            </p>

            <div className="space-y-2.5">
              {/* Option 1: Direct Link */}
              <div
                className="p-3 rounded-lg border flex items-center justify-between gap-2"
                style={{ backgroundColor: 'var(--re-canvas)', borderColor: 'var(--re-border)' }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--re-text-primary)' }}>
                    <ExternalLink className="w-3.5 h-3.5" style={{ color: 'var(--re-accent)' }} />
                    <span>{isAr ? 'الرابط المباشر للبروتوكول' : 'Direct Protocol Link'}</span>
                  </div>
                  <div className="text-[10px] font-mono truncate mt-0.5" style={{ color: 'var(--re-text-muted)' }}>
                    {epicLaunchUri}
                  </div>
                </div>
                <a
                  href={epicLaunchUri}
                  className="px-3 py-1.5 font-bold text-xs rounded-lg transition shrink-0 whitespace-nowrap"
                  style={{ backgroundColor: 'var(--re-accent)', color: 'var(--re-accent-fg)' }}
                >
                  {isAr ? 'فتح اللعبة الآن' : 'Launch Game'}
                </a>
              </div>

              {/* Option 2: Copy Windows Run Command */}
              <div
                className="p-3 rounded-lg border space-y-1.5"
                style={{ backgroundColor: 'var(--re-canvas)', borderColor: 'var(--re-border)' }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5" />
                    <span>{isAr ? 'أمر نافذة تشغيل ويندوز (Win + R)' : 'Windows Run Dialog Command (Win + R)'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCmd}
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono rounded border transition cursor-pointer"
                    style={{
                      backgroundColor: 'var(--re-surface)',
                      borderColor: 'var(--re-border)',
                      color: 'var(--re-text-primary)',
                    }}
                  >
                    {copiedCmd ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedCmd ? (isAr ? 'تم النسخ!' : 'Copied!') : isAr ? 'نسخ الأمر' : 'Copy'}</span>
                  </button>
                </div>
                <pre
                  dir="ltr"
                  className="p-2 border rounded font-mono text-[11px] overflow-x-auto text-left"
                  style={{
                    backgroundColor: 'var(--re-chrome)',
                    borderColor: 'var(--re-border)',
                    color: 'var(--re-text-secondary)',
                  }}
                >
                  {windowsRunCmd}
                </pre>
                <div className="text-[10px]" style={{ color: 'var(--re-text-muted)' }}>
                  {isAr ? 'اضغط Win + R على الكيبورد، الصق الأمر واضغط Enter.' : 'Press Win+R on your keyboard, paste this command, and hit Enter.'}
                </div>
              </div>

              {/* Option 3: Download .BAT Launcher */}
              <div
                className="p-3 rounded-lg border flex items-center justify-between gap-2"
                style={{ backgroundColor: 'var(--re-canvas)', borderColor: 'var(--re-border)' }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                    <Download className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تحميل ملف التشغيل السريع (.bat)' : 'Download 1-Click Batch File (.bat)'}</span>
                  </div>
                  <div className="text-[10px] mt-0.5" style={{ color: 'var(--re-text-muted)' }}>
                    {isAr ? 'ملف آمن لتشغيل روكيت ليج بنقرة واحدة دائماً' : 'Safe local batch script for launching Rocket League instantly'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadBat}
                  className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-lg transition shrink-0 cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'تحميل .bat' : 'Download .bat'}
                </button>
              </div>
            </div>

            <div
              className="flex items-center justify-between pt-2 border-t text-[11px] font-mono"
              style={{ borderColor: 'var(--re-border)', color: 'var(--re-text-muted)' }}
            >
              <span className="truncate max-w-[320px]">Binaries: ...\Binaries\Win64\RocketLeague.exe</span>
              <button
                type="button"
                onClick={() => setShowRLLaunchModal(false)}
                className="px-3 py-1 rounded-lg border cursor-pointer"
                style={{
                  backgroundColor: 'var(--re-surface-elevated)',
                  borderColor: 'var(--re-border)',
                  color: 'var(--re-text-primary)',
                }}
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GitHub Sync Modal */}
      <GitHubSyncModal
        isOpen={showGitHubModal}
        onClose={() => setShowGitHubModal(false)}
        language={language}
      />
    </header>
  );
};
