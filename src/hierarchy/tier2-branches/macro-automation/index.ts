// Tier 2 Branch: Macro Timing & GameInput Automation
export {
  DEFAULT_MACRO_TEMPLATES,
  mergeWithBuiltInMacroTemplates,
  validateLuaScript,
} from '../../tier1-trunks/services';

export const MACRO_AUTOMATION_BRANCH = {
  id: 'branch_macro_automation',
  tier: 2,
  parentTrunk: 'services',
  labelEn: 'Macro Timing & LGHUB Lua',
  labelAr: 'توقيتات الماكرو وسكريبتات LGHUB',
  tauriCommands: ['validate_lua_script', 'generate_ghub_bipolar_lua_template', 'launch_logitech_ghub'],
  routes: ['macro_visualizer'],
} as const;
