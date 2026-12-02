// Tier 1 Trunk: Tauri Mirror Bridge
// Reads the exact mirrored src/src-tauri/tauri.conf.json so local src matches src-tauri 1:1.

import mirroredTauriConfig from '../../../src-tauri/tauri.conf.json';

export interface TauriWindowSpec {
  title: string;
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
  resizable: boolean;
  fullscreen: boolean;
  decorations: boolean;
  transparent: boolean;
  theme: string;
}

export interface TauriMirrorManifest {
  productName: string;
  version: string;
  identifier: string;
  devUrl: string;
  frontendDist: string;
  window: TauriWindowSpec;
  bundleTargets: string[];
  mirroredPaths: readonly string[];
}

export const MIRRORED_SRC_TAURI_FILES = [
  'Cargo.toml',
  'build.rs',
  'tauri.conf.json',
  'capabilities/default.json',
  'gen/schemas/acl-manifests.json',
  'gen/schemas/capabilities.json',
  'gen/schemas/desktop-schema.json',
  'gen/schemas/windows-schema.json',
  'icons/32x32.png',
  'icons/128x128.png',
  'icons/128x128@2x.png',
  'icons/icon.icns',
  'icons/icon.ico',
  'src/main.rs',
  'src/lib.rs',
  'src/commands/mod.rs',
] as const;

const primaryWindow = mirroredTauriConfig.app.windows[0];

export const TAURI_MIRROR_MANIFEST: TauriMirrorManifest = {
  productName: mirroredTauriConfig.productName,
  version: mirroredTauriConfig.version,
  identifier: mirroredTauriConfig.identifier,
  devUrl: mirroredTauriConfig.build.devUrl,
  frontendDist: mirroredTauriConfig.build.frontendDist,
  window: {
    title: primaryWindow.title,
    width: primaryWindow.width,
    height: primaryWindow.height,
    minWidth: primaryWindow.minWidth,
    minHeight: primaryWindow.minHeight,
    resizable: primaryWindow.resizable,
    fullscreen: primaryWindow.fullscreen,
    decorations: primaryWindow.decorations,
    transparent: primaryWindow.transparent,
    theme: primaryWindow.theme,
  },
  bundleTargets: mirroredTauriConfig.bundle.targets,
  mirroredPaths: MIRRORED_SRC_TAURI_FILES,
};
