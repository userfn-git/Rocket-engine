// Tier 2 Branch: Physics, Pro Zone 256-LUT & Esports Calibration
export {
  compileDynamicZoneBundle,
  computeProZoneCurve,
  runPhysicsBenchmarkSuite,
  AUTONOMOUS_PIPELINE_MODULES,
} from '../../tier1-trunks/services';

export const PHYSICS_ESPORTS_BRANCH = {
  id: 'branch_physics_esports',
  tier: 2,
  parentTrunk: 'services',
  labelEn: 'Physics & Pro Zone 256-LUT',
  labelAr: 'الفيزياء ومترجم Pro Zone 256-LUT',
  tauriCommands: ['get_pro_zone_lut_info'],
  routes: ['classic_pro', 'unreal_symmetric'],
} as const;
