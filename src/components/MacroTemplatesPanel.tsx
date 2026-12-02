import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Code2,
  FolderOpen,
  GitCompare,
  Layers,
  Trash2,
} from 'lucide-react';
import {
  Language,
  MacroMechanicCategory,
  MacroTemplate,
  MicrosoftGameInputProfileBlock,
} from '../types/engine';
import { MACRO_MECHANIC_CATEGORIES } from '../services/macroTemplates';

export interface MacroTemplatesPanelProps {
  language: Language;
  templates: MacroTemplate[];
  activeTemplateId: string | null;
  comparedTemplateIds?: string[];
  microsoftGameInput: MicrosoftGameInputProfileBlock;
  onSaveTemplate: (params: {
    name: string;
    mechanicCategory: MacroMechanicCategory;
    applyPhysicsToo?: boolean;
  }) => void;
  onLoadTemplate: (template: MacroTemplate, applyRecommendedPhysics: boolean) => void;
  onToggleCompareTemplate?: (templateId: string) => void;
  onDeleteTemplate: (templateId: string) => void;
}

const CATEGORY_LABELS_AR: Record<MacroMechanicCategory | 'All', string> = {
  All: 'الكل',
  Speedflip: 'سبيد فليب',
  'Fast Aerial': 'طيران سريع',
  'Half-Flip': 'نصف شقلبة',
  'Wave-Dash': 'Wave-Dash',
  'Flip Reset': 'Flip Reset',
  Custom: 'مخصص',
};

export const MacroTemplatesPanel: React.FC<MacroTemplatesPanelProps> = ({
  language,
  templates,
  activeTemplateId,
  comparedTemplateIds = [],
  microsoftGameInput,
  onSaveTemplate,
  onLoadTemplate,
  onToggleCompareTemplate,
  onDeleteTemplate,
}) => {
  const isAr = language === 'ar';

  const [templateName, setTemplateName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<MacroMechanicCategory>('Speedflip');
  const [filterCategory, setFilterCategory] = useState<MacroMechanicCategory | 'All'>('All');
  const [applyRecommendedPhysics, setApplyRecommendedPhysics] = useState<boolean>(false);
  const [showGameInputJson, setShowGameInputJson] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === activeTemplateId) || null,
    [templates, activeTemplateId]
  );

  const filteredTemplates = useMemo(() => {
    if (filterCategory === 'All') return templates;
    return templates.filter((t) => t.mechanicCategory === filterCategory);
  }, [templates, filterCategory]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = templateName.trim();
    if (!trimmed) {
      setValidationError(
        isAr
          ? 'يرجى إدخال اسم للقالب قبل الحفظ.'
          : 'Please enter a template name before saving.'
      );
      return;
    }
    setValidationError(null);
    onSaveTemplate({
      name: trimmed,
      mechanicCategory: selectedCategory,
    });
    setTemplateName('');
  };

  return (
    <section
      aria-label={isAr ? 'قوالب الماكرو في Microsoft GameInput' : 'Macro Templates in Microsoft GameInput'}
      data-testid="macro-templates-panel"
      className="bg-[#040714] border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/90 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <Layers className="w-5 h-5 text-cyan-400 shrink-0" aria-hidden="true" />
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              {isAr
                ? 'قوالب التسلسلات الميكانيكية (Macro Templates)'
                : 'Mechanical Sequence Macro Templates'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span dir="ltr" className="font-mono text-cyan-300">
              unifiedProfileArm.microsoftGameInput
            </span>
            <span aria-hidden="true">·</span>
            <span dir="ltr" className="font-mono tabular-nums">
              {microsoftGameInput.apiVersion} ({microsoftGameInput.pollingIntervalUs}µs)
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums" data-testid="macro-templates-count">
              {isAr ? `${templates.length} قوالب محفوظة` : `${templates.length} saved templates`}
            </span>
            {activeTemplate && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-400 font-medium" data-testid="active-macro-template-label">
                  {isAr ? 'النشط:' : 'Active:'}{' '}
                  {isAr ? activeTemplate.nameAr : activeTemplate.name}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none min-h-[40px]">
            <input
              type="checkbox"
              checked={applyRecommendedPhysics}
              onChange={(e) => setApplyRecommendedPhysics(e.target.checked)}
              className="w-4 h-4 rounded border-slate-600 bg-slate-900 text-cyan-500 focus:ring-cyan-400"
            />
            <span>
              {isAr ? 'تطبيق Deadzone والمنحنى الموصى به عند التحميل' : 'Apply template deadzone & curve on load'}
            </span>
          </label>

          <button
            type="button"
            onClick={() => setShowGameInputJson((v) => !v)}
            data-testid="toggle-gameinput-json-btn"
            className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-700 bg-[#070d1d] hover:border-cyan-500/60 text-xs font-semibold text-slate-200 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <Code2 className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
            <span>
              {showGameInputJson
                ? isAr
                  ? 'إخفاء كائن GameInput'
                  : 'Hide GameInput JSON'
                : isAr
                ? 'معاينة Microsoft GameInput JSON'
                : 'Inspect Microsoft GameInput JSON'}
            </span>
          </button>
        </div>
      </div>

      {/* Save Current State as Macro Template Form */}
      <form
        onSubmit={handleCreateSubmit}
        className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-[#070d1d] border border-slate-800 rounded-xl p-4"
      >
        <div className="md:col-span-5 space-y-1.5">
          <label
            htmlFor="macro-template-name-input"
            className="block text-xs font-semibold text-slate-300"
          >
            {isAr ? 'اسم القالب الجديد' : 'New Template Name'}
          </label>
          <input
            id="macro-template-name-input"
            type="text"
            value={templateName}
            onChange={(e) => {
              setTemplateName(e.target.value);
              if (validationError) setValidationError(null);
            }}
            maxLength={64}
            placeholder={
              isAr
                ? 'مثال: RLCS Kickoff 28° المعدل'
                : 'e.g., RLCS Kickoff 28° Tuned'
            }
            data-testid="macro-template-name-input"
            className="w-full min-h-[42px] rounded-xl bg-[#030611] border border-slate-700 px-3.5 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div className="md:col-span-4 space-y-1.5">
          <label
            htmlFor="macro-template-category-select"
            className="block text-xs font-semibold text-slate-300"
          >
            {isAr ? 'التصنيف الميكانيكي' : 'Mechanical Sequence'}
          </label>
          <select
            id="macro-template-category-select"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value as MacroMechanicCategory)}
            data-testid="macro-template-category-select"
            className="w-full min-h-[42px] rounded-xl bg-[#030611] border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
          >
            {MACRO_MECHANIC_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {isAr ? `${CATEGORY_LABELS_AR[cat]} (${cat})` : cat}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <button
            type="submit"
            data-testid="save-macro-template-btn"
            className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <BookmarkPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isAr ? 'حفظ القالب في البروفايل' : 'Save Template'}
            </span>
          </button>
        </div>

        {validationError && (
          <p className="md:col-span-12 text-xs text-rose-400 font-medium" role="alert">
            {validationError}
          </p>
        )}
      </form>

      {/* Interactive Category Filter Segmented Control */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#070d1d] border border-slate-800 rounded-xl w-fit">
        {(['All', ...MACRO_MECHANIC_CATEGORIES] as const).map((cat) => {
          const active = filterCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              data-testid={`macro-template-filter-${cat.toLowerCase().replace(/\s+/g, '-')}`}
              className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
              }`}
            >
              {isAr ? CATEGORY_LABELS_AR[cat] : cat}
            </button>
          );
        })}
      </div>

      {/* Templates Grid */}
      {filteredTemplates.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#070d1d] p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-200">
            {isAr
              ? 'لا توجد قوالب مطابقة لهذا التصنيف بعد.'
              : 'No templates found in this category yet.'}
          </p>
          <p className="text-xs text-slate-400">
            {isAr
              ? 'احفظ إعداداتك الحالية باستخدام النموذج أعلاه لتخزينها في Microsoft GameInput.'
              : 'Save your current macro timings above to store a custom preset in Microsoft GameInput.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredTemplates.map((tpl) => {
            const isActive = tpl.id === activeTemplateId;
            return (
              <article
                key={tpl.id}
                data-testid={`macro-template-card-${tpl.id}`}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                  isActive
                    ? 'bg-[#081326] border-cyan-500/70'
                    : 'bg-[#070d1d] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="space-y-2">
                  {/* Clean unboxed metadata row */}
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <div className="flex items-center gap-1.5 min-w-0 truncate">
                      <span className="text-cyan-300 font-semibold">
                        {isAr ? CATEGORY_LABELS_AR[tpl.mechanicCategory] : tpl.mechanicCategory}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {tpl.isBuiltIn
                          ? isAr
                            ? 'قالب افتراضي'
                            : 'Preset'
                          : isAr
                          ? 'قالب محفوظ'
                          : 'Saved'}
                      </span>
                    </div>
                    {isActive && (
                      <span className="text-emerald-400 font-semibold inline-flex items-center gap-1 shrink-0">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isAr ? 'مُحمّل' : 'Active'}</span>
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-bold text-white leading-snug">
                    {isAr ? tpl.nameAr : tpl.name}
                  </h3>

                  <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                    {isAr ? tpl.descriptionAr : tpl.description}
                  </p>

                  {/* Tabular-nums GameInput Timing Summary */}
                  <div
                    dir="ltr"
                    className="pt-1 border-t border-slate-800/80 text-[11px] font-mono tabular-nums text-slate-300 space-y-0.5"
                  >
                    <div className="truncate text-cyan-200">
                      {tpl.microsoftGameInputBinding.sequenceSummary}
                    </div>
                    <div className="text-slate-400">
                      {tpl.microsoftGameInputBinding.apiTarget} ·{' '}
                      {tpl.microsoftGameInputBinding.pollingIntervalUs}µs · FastAerial{' '}
                      {tpl.macroTimings.fastAerial.firstJumpSleep}ms
                    </div>
                  </div>
                </div>

                {/* Action Row */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onLoadTemplate(tpl, applyRecommendedPhysics)}
                    data-testid={`load-macro-template-${tpl.id}`}
                    className={`flex-1 min-h-[40px] px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-emerald-600/90 hover:bg-emerald-500 text-white'
                        : 'bg-slate-800 hover:bg-cyan-600 text-slate-100 hover:text-white'
                    }`}
                  >
                    <FolderOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isAr ? 'تحميل القالب' : 'Load Template'}</span>
                  </button>

                  {onToggleCompareTemplate && (
                    <button
                      type="button"
                      aria-pressed={comparedTemplateIds.includes(tpl.id)}
                      disabled={
                        !comparedTemplateIds.includes(tpl.id) &&
                        comparedTemplateIds.length >= 4
                      }
                      onClick={() => onToggleCompareTemplate(tpl.id)}
                      data-testid={`compare-macro-template-${tpl.id}`}
                      className={`min-h-[40px] px-3 py-2 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        comparedTemplateIds.includes(tpl.id)
                          ? 'border-cyan-400/80 bg-cyan-950/60 text-cyan-200 cursor-pointer'
                          : comparedTemplateIds.length >= 4
                          ? 'border-slate-800 bg-slate-900/50 text-slate-500 opacity-50 cursor-not-allowed'
                          : 'border-slate-700 bg-slate-900 hover:border-cyan-500/60 text-slate-300 hover:text-white cursor-pointer'
                      }`}
                    >
                      <GitCompare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {comparedTemplateIds.includes(tpl.id)
                          ? isAr
                            ? 'في المقارنة'
                            : 'Comparing'
                          : isAr
                          ? 'مقارنة'
                          : 'Compare'}
                      </span>
                    </button>
                  )}

                  {!tpl.isBuiltIn && (
                    <button
                      type="button"
                      onClick={() => onDeleteTemplate(tpl.id)}
                      data-testid={`delete-macro-template-${tpl.id}`}
                      aria-label={isAr ? `حذف قالب ${tpl.nameAr}` : `Delete template ${tpl.name}`}
                      className="min-h-[40px] min-w-[40px] px-2.5 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:border-rose-500/60 hover:bg-rose-950/40 text-slate-400 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Optional Unified Profile Microsoft GameInput JSON Inspector */}
      {showGameInputJson && (
        <div
          dir="ltr"
          className="rounded-xl border border-slate-800 bg-[#02040a] p-4 space-y-2 text-left"
        >
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span className="text-cyan-300 font-semibold">
              UnifiedMasterProfileArm.microsoftGameInput
            </span>
            <span className="tabular-nums">
              activeTemplateId: {microsoftGameInput.activeTemplateId || 'null'}
            </span>
          </div>
          <pre
            data-testid="gameinput-json-preview"
            className="max-h-60 overflow-y-auto text-[11px] font-mono text-slate-300 whitespace-pre-wrap"
          >
            {JSON.stringify(microsoftGameInput, null, 2)}
          </pre>
        </div>
      )}
    </section>
  );
};
