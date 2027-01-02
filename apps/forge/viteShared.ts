import { type ViteAlias, weaselAliases } from '../../scripts/vite-aliases.ts';

/** Story globs, relative to the repo root. Shared by the workshop and the `forge-stories` vitest project. */
export const stories = [
  'packages/ui/src/**/*.stories.{ts,tsx}',
  'apps/ui-lab/src/**/*.stories.{ts,tsx}',
  'packages/ui-canvas/src/**/*.stories.{ts,tsx}',
  'packages/prefs/prefs-editor/src/**/*.stories.{ts,tsx}',
  'apps/draw/src/**/*.stories.{ts,tsx}',
  'packages/labkit/src/**/*.stories.{ts,tsx}',
  'packages/forge/src/**/*.stories.{ts,tsx}',
  'packages/diagram/diagram/src/**/*.stories.{ts,tsx}',
  'packages/devtools/src/**/*.stories.{ts,tsx}',
  'packages/hud/src/**/*.stories.{ts,tsx}',
  'packages/measure/src/**/*.stories.{ts,tsx}',
  'packages/editor/src/**/*.stories.{ts,tsx}',
  'apps/guide-stoat/src/steps/35-forge/**/*.stories.{ts,tsx}',
];

export const frameConfig = 'apps/forge/forge.frame.tsx';
export const shellConfig = 'apps/forge/forge.shell.tsx';
export const frameStyles = ['apps/forge/frame.css'];

/** The repo's package aliases. */
export function forgeAliases(repoRoot: string): ViteAlias[] {
  return weaselAliases(repoRoot);
}

/** A forge capture page, which wake leaves alone: its badge would sit over the story in every capture. */
export const skipWake = (path: string): boolean => path.split('?')[0]!.includes('/__forge/');
