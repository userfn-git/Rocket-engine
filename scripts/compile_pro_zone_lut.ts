import fs from 'node:fs';
import path from 'node:path';
import { CLASSIC_ESPORTS_PHYSICS_CONFIG } from '../src/data/initialData.ts';
import { compileDynamicZoneBundle, type ProZoneParams } from '../src/services/autonomousPipelineEngine.ts';
import type { PhysicsConfig } from '../src/types/engine.ts';

export interface CompileProZoneBuildResult {
  checksum: string;
  compileTimeMs: number;
  writtenFiles: string[];
}

/**
 * Universal build-time Pro Zone 256-LUT compiler.
 * Invoked automatically during `npm run build`, `npm run compile:lut`, `ClassicPro.ps1`,
 * and Tauri/Windows EXE packaging so every build target shares an identical 256-entry LUT.
 */
export function compileProZoneLutToDisk(
  rootDir: string = process.cwd(),
  physicsOverride?: PhysicsConfig,
  zoneOverrides?: Partial<ProZoneParams>
): CompileProZoneBuildResult {
  let activePhysics: PhysicsConfig = physicsOverride || { ...CLASSIC_ESPORTS_PHYSICS_CONFIG };
  let activeOverrides: Partial<ProZoneParams> = { ...(zoneOverrides || {}) };

  const unifiedPath = path.join(rootDir, 'unified_master_profile.json');
  if (!physicsOverride && fs.existsSync(unifiedPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(unifiedPath, 'utf8')) as {
        physicsConfig?: PhysicsConfig;
        proZoneOverrides?: Partial<ProZoneParams>;
      };
      if (parsed?.physicsConfig && typeof parsed.physicsConfig.internalDeadzone === 'number') {
        activePhysics = parsed.physicsConfig;
      }
      if (parsed?.proZoneOverrides && typeof parsed.proZoneOverrides === 'object') {
        activeOverrides = { ...parsed.proZoneOverrides, ...activeOverrides };
      }
    } catch {
      // Fall back to factory esports physics config
    }
  }

  const compiled = compileDynamicZoneBundle(activePhysics, activeOverrides);

  const outputs: Array<{ relPath: string; content: string }> = [
    { relPath: path.join('io', 'compiled', 'zone_momentum.hpp'), content: compiled.zoneMomentumHpp },
    { relPath: path.join('io', 'compiled', 'zone_momentum.lua'), content: compiled.zoneMomentumLua },
    { relPath: path.join('io', 'compiled', 'pro_zone_lut.rs'), content: compiled.zoneMomentumRs },
    { relPath: path.join('io', 'input', 'active_zone_input.json'), content: compiled.activeZoneInputJson },
    { relPath: path.join('public', 'compiled', 'active_zone_input.json'), content: compiled.activeZoneInputJson },
  ];

  const writtenFiles: string[] = [];
  for (const out of outputs) {
    const absPath = path.join(rootDir, out.relPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, out.content, 'utf8');
    writtenFiles.push(out.relPath.replace(/\\/g, '/'));
  }

  return {
    checksum: compiled.buildChecksum,
    compileTimeMs: compiled.compileTimeMs,
    writtenFiles,
  };
}

// Execute immediately when run directly via `tsx scripts/compile_pro_zone_lut.ts`
const isDirectExecution =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  path.basename(process.argv[1]).startsWith('compile_pro_zone_lut');

if (isDirectExecution) {
  const rootArgIdx = process.argv.indexOf('--root');
  const rootDir =
    rootArgIdx >= 0 && process.argv[rootArgIdx + 1]
      ? path.resolve(process.argv[rootArgIdx + 1])
      : process.cwd();
  const res = compileProZoneLutToDisk(rootDir);
  console.log(
    `[PRO-ZONE 256-LUT] Compiled ${res.checksum} in ${res.compileTimeMs}ms -> ${res.writtenFiles.join(', ')}`
  );
}
