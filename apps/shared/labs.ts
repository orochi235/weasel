import type { LabPage } from '@weasel-js/labkit';
import ports from '../../scripts/dev-ports.json' with { type: 'json' };

// The dev servers each run on their own port, so a dev link names its host; built, the labs share one site.
const dev = import.meta.env.DEV;

/** The dev server on `port` of the machine serving this page, so a lab browsed from another machine on the LAN links
 *  to its own server's labs rather than the browsing machine's. */
export function devOrigin(port: number, at: Pick<Location, 'protocol' | 'hostname'> | undefined = globalThis.location): string {
  return `${at?.protocol ?? 'http:'}//${at?.hostname || 'localhost'}:${port}`;
}

export const FORGE_LAB: LabPage = {
  label: 'weaselforge',
  href: dev ? devOrigin(ports.forge) : '/weasel/docs/ui/forge/',
};

export const PALETTE_LAB: LabPage = {
  label: 'Palette lab',
  href: dev ? `${devOrigin(ports.themeEditor)}/weasel/theme-editor/` : '/weasel/theme-editor/',
};

export const THEME_EDITOR_LAB: LabPage = {
  label: 'Theme editor',
  href: `${PALETTE_LAB.href}#/theme`,
};

export const THEME_PREFS_LAB: LabPage = {
  label: 'Theme prefs',
  href: `${PALETTE_LAB.href}#/prefs`,
};

export const BADGE_LAB: LabPage = {
  label: 'Badge lab',
  href: dev ? `${devOrigin(ports.uiLab)}/weasel/ui-lab/` : '/weasel/ui-lab/',
};

export const BADGE_SHAPES_LAB: LabPage = {
  label: 'Badge shapes',
  href: `${BADGE_LAB.href}#/badge-shapes`,
};

export const BADGE_OCTANTS_LAB: LabPage = {
  label: 'Quatrefoil octants',
  href: `${BADGE_LAB.href}#/badge-octants`,
};

/** The labs `.github/workflows/pages.yml` puts on the site. */
export const DEPLOYED_LABS: readonly LabPage[] = [FORGE_LAB];

/** The labs each one's title menu lists, in order: every one in dev, and in a build those on the site. */
export const LABS: readonly LabPage[] = dev
  ? [FORGE_LAB, PALETTE_LAB, THEME_EDITOR_LAB, THEME_PREFS_LAB, BADGE_LAB, BADGE_SHAPES_LAB, BADGE_OCTANTS_LAB]
  : DEPLOYED_LABS;
