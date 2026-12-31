import { act, render } from '@testing-library/react';
import type { ActionsRegistry, MenuHost } from '@weasel-js/routing';
import { ActionsProvider, useActionsRegistry, useMenuHost } from '@weasel-js/routing/react';
import { f } from '@weasel-js/labkit/config';
import { createLensScene, type LensSource, settingsOf } from '@weasel-js/labkit/loupe';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { FOLLOW_APP, type GlobalDeclarations, GLOBALS_KEY } from '../globals';
import {
  COMPARE_DPR_ID,
  COMPARE_WITH_ID,
  CompareMenu,
  compareActions,
  compareChoices,
  compareMenuDef,
  type CompareMenuRequest,
  OPTION_DISABLED,
  PIXELS_ONLY,
  showsPixels,
} from './CompareMenu';
import type { ForgeComparison } from './conditions';
import { createLensApi } from '@weasel-js/labkit/loupe';

/** The workshop's lens API over a fresh scene, with one lens up. */
function createSettledLensApi() {
  const scene = createLensScene<ForgeComparison>();
  const api = createLensApi(scene, {
    body: { current: document.createElement('div') },
    pointer: { current: null },
    focus: { current: null },
    sources: { current: {} },
  });
  return { api, lensId: api.add() as string };
}

const requestFor = (lensId: string, pixels: boolean, choices = compareChoices(DECLARATIONS, null)): CompareMenuRequest => ({
  seq: 1,
  client: { x: 0, y: 0 },
  lensId,
  pixels,
  choices,
});

const DECLARATIONS: GlobalDeclarations = {
  theme: {
    label: 'Theme',
    default: 'paper',
    options: [
      { value: 'paper', label: 'Paper' },
      { value: 'ocean', label: 'Ocean' },
    ],
  },
};

const schema = f.schema({
  label: f.string('Go'),
  size: f.enum('m', ['s', 'm', 'l']),
  grid: f.group({ on: f.boolean(false), step: f.number(4) }),
  [GLOBALS_KEY]: f.group({ theme: f.enum(FOLLOW_APP, [FOLLOW_APP, 'paper']) }),
});

describe('compareChoices', () => {
  it('offers each declared global’s options, DPR 1×, 2× and 3×, and every boolean or optioned arg', () => {
    const choices = compareChoices(DECLARATIONS, schema);
    expect(choices.map((c) => `${c.group} / ${c.label}`)).toEqual([
      'Theme / Paper',
      'Theme / Ocean',
      'DPR / 1×',
      'DPR / 2×',
      'DPR / 3×',
      'Arg size / s',
      'Arg size / m',
      'Arg size / l',
      'Arg grid.on / On',
      'Arg grid.on / Off',
    ]);
    expect(choices.find((c) => c.key === 'global.theme.1')?.compare).toEqual({ kind: 'custom', globals: { theme: 'ocean' } });
    expect(choices.find((c) => c.key === 'dpr.2')?.compare).toEqual({ kind: 'custom', dpr: 2 });
    expect(choices.find((c) => c.key === 'arg.grid.on.0')?.compare).toEqual({ kind: 'custom', args: { 'grid.on': true } });
  });

  it('keys every row apart where a path’s dots meet a value’s', () => {
    const declarations: GlobalDeclarations = {
      a: { label: 'A', default: 'b.c', options: [{ value: 'b.c', label: 'B.C' }] },
      'a.b': { label: 'A.B', default: 'c', options: [{ value: 'c', label: 'C' }] },
    };
    const dotted = f.schema({ a: f.enum('b.c', ['b.c']), 'a.b': f.enum('c', ['c']) });
    const keys = compareChoices(declarations, dotted).map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('offers no args without a story under the lens', () => {
    expect(compareChoices(DECLARATIONS, null).some((c) => c.group.startsWith('Arg'))).toBe(false);
  });
});

describe('the compare menu', () => {
  it('puts each group in a submenu whose rows name a variant of the compare action', () => {
    const def = compareMenuDef(compareChoices(DECLARATIONS, null));
    const groups = Object.values(def.menu.children) as { name: string; children: Record<string, { action?: string }> }[];
    expect(groups.map((g) => g.name)).toEqual(['Theme', 'DPR']);
    expect(Object.values(groups[0]!.children).map((r) => r.action)).toEqual([
      `${COMPARE_WITH_ID}:global.theme.0`,
      `${COMPARE_WITH_ID}:global.theme.1`,
    ]);
    expect(Object.values(groups[1]!.children).map((r) => r.action)).toEqual([
      `${COMPARE_DPR_ID}:dpr.1`,
      `${COMPARE_DPR_ID}:dpr.2`,
      `${COMPARE_DPR_ID}:dpr.3`,
    ]);
  });

  it('gives two globals that share a label a submenu each, and keeps a global labeled DPR apart from DPR', () => {
    const declarations: GlobalDeclarations = {
      ...DECLARATIONS,
      tone: { label: 'Theme', default: 'warm', options: [{ value: 'warm', label: 'Warm' }] },
      density: { label: 'DPR', default: 'lo', options: [{ value: 'lo', label: 'Low' }] },
    };
    const groups = Object.values(compareMenuDef(compareChoices(declarations, null)).menu.children) as {
      name: string;
      children: Record<string, unknown>;
    }[];
    expect(groups.map((g) => [g.name, Object.keys(g.children).length])).toEqual([
      ['Theme', 2],
      ['Theme', 1],
      ['DPR', 1],
      ['DPR', 3],
    ]);
  });

  it('keeps the DPR rows on a lens showing no Pixels, disabled because a DPR changes only Pixels', () => {
    const { api, lensId } = createSettledLensApi();
    const [, onLive] = compareActions(api, requestFor(lensId, false));
    const [, onPixels] = compareActions(api, requestFor(lensId, true));
    expect(onLive?.id).toBe(COMPARE_DPR_ID);
    expect(onLive?.variants?.map((v) => v.key)).toEqual(['dpr.1', 'dpr.2', 'dpr.3']);
    expect(onLive?.enabled?.({})).toBe(PIXELS_ONLY);
    expect(onPixels?.enabled?.({})).toBe(true);
  });

  it('counts a lens as showing Pixels where its comparison would, by what its source can answer', () => {
    const { api, lensId } = createSettledLensApi();
    const own = settingsOf(api.scene, lensId)!;
    const source = (kind: 'live' | 'pixels', status: true | string) =>
      ({ kind, status: () => status, capture: async () => ({ reason: 'none' }) }) as unknown as LensSource<ForgeComparison>;
    const live = source('live', true);
    const pixels = source('pixels', true);
    const down = source('pixels', 'install playwright');

    const difference = { ...own, view: 'difference' as const, compare: null };
    expect(showsPixels(difference, { live })).toBe(false);
    expect(showsPixels(difference, { live, pixels })).toBe(true);
    expect(showsPixels(difference, { live, pixels: down })).toBe(false);

    const swap = { ...own, view: 'swap' as const };
    expect(showsPixels({ ...swap, source: 'live' }, { live, pixels })).toBe(false);
    expect(showsPixels({ ...swap, source: 'pixels' }, { live, pixels })).toBe(true);
    expect(showsPixels({ ...swap, source: 'pixels' }, { live, pixels: down })).toBe(false);
    expect(showsPixels(null, { live, pixels })).toBe(false);
  });

  it('disables a row whose global or arg option is disabled, with its reason, and never applies it', () => {
    const { api, lensId } = createSettledLensApi();
    const declarations: GlobalDeclarations = {
      light: {
        label: 'Light',
        default: 'soft',
        options: [
          { value: 'soft', label: 'Soft' },
          { value: 'glare', label: 'Glare', disabled: true, disabledReason: 'Needs dark mode' },
        ],
      },
    };
    const args = f.schema({ size: f.enum('m', ['m', 'xl']).labels([{ value: 'm', label: 'M' }, { value: 'xl', label: 'XL', disabled: true }]) });
    const [withAction] = compareActions(api, requestFor(lensId, true, compareChoices(declarations, args)));
    const enabledOf = (key: string) => withAction?.enabled?.({}, undefined, undefined, withAction.variants?.find((v) => v.key === key)?.params);
    expect(enabledOf('global.light.0')).toBe(true);
    expect(enabledOf('global.light.1')).toBe('Needs dark mode');
    expect(enabledOf('arg.size.1')).toBe(OPTION_DISABLED);
    const glare = withAction?.variants?.find((v) => v.key === 'global.light.1');
    if (withAction?.invoker?.timing !== 'immediate' || !glare) throw new Error('an immediate action with a glare row');
    withAction.invoker.run({}, glare.params);
    expect(settingsOf(api.scene, lensId)?.compare).toBeNull();
  });

  it('disables every row of a global the story declares, naming the story’s value, and leaves the rest', () => {
    const { api, lensId } = createSettledLensApi();
    const declarations: GlobalDeclarations = {
      ...DECLARATIONS,
      mode: { label: 'Mode', default: 'light', options: [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark', disabled: true }] },
    };
    const choices = compareChoices(declarations, null, { mode: 'dark' });
    const [withAction] = compareActions(api, requestFor(lensId, true, choices));
    const enabledOf = (key: string) => withAction?.enabled?.({}, undefined, undefined, withAction.variants?.find((v) => v.key === key)?.params);
    expect(enabledOf('global.mode.0')).toBe('The story declares mode=dark');
    expect(enabledOf('global.mode.1')).toBe('The story declares mode=dark');
    expect(enabledOf('global.theme.1')).toBe(true);
    const light = withAction?.variants?.find((v) => v.key === 'global.mode.0');
    if (withAction?.invoker?.timing !== 'immediate' || !light) throw new Error('an immediate action with a light row');
    withAction.invoker.run({}, light.params);
    expect(settingsOf(api.scene, lensId)?.compare).toBeNull();
  });

  it('sets the comparison on the lens the menu opened on, even after another lens takes the focus', () => {
    const { api, lensId } = createSettledLensApi();
    const other = api.add() as string;
    expect(api.current()).toBe(other);
    const [withAction] = compareActions(api, requestFor(lensId, true));
    const variant = withAction?.variants?.find((v) => v.key === 'global.theme.1');
    if (withAction?.invoker?.timing !== 'immediate' || !variant) throw new Error('an immediate action with an ocean row');
    withAction.invoker.run({}, variant.params);
    expect(settingsOf(api.scene, lensId)?.compare).toEqual({ kind: 'custom', globals: { theme: 'ocean' } });
    expect(settingsOf(api.scene, other)?.compare).toBeNull();
  });

  it('sets the current lens’s comparison from the row picked', () => {
    const { api, lensId } = createSettledLensApi();
    const [, action] = compareActions(api, requestFor(lensId, true));
    const variant = action?.variants?.find((v) => v.key === 'dpr.3');
    if (action?.invoker?.timing !== 'immediate' || !variant) throw new Error('an immediate action with a dpr.3 row');
    action.invoker.run({}, variant.params);
    expect(settingsOf(api.scene, lensId)?.compare).toEqual({ kind: 'custom', dpr: 3 });
  });
});

/** Hands its render the actions registry and menu host in scope, before any effect below it in the tree runs. */
function Probe({ onRender }: { onRender: (registry: ActionsRegistry | null, host: MenuHost | null) => void }) {
  onRender(useActionsRegistry(), useMenuHost());
  return null;
}

describe('CompareMenu', () => {
  it('registers its actions while its menu is open, and drops them once the menu closes', async () => {
    const { api, lensId } = createSettledLensApi();
    const got: { registry: ActionsRegistry | null; host: MenuHost | null } = { registry: null, host: null };
    const onRender = (registry: ActionsRegistry | null, host: MenuHost | null) => Object.assign(got, { registry, host });
    render(
      createElement(
        ActionsProvider,
        null,
        createElement(CompareMenu, { api, request: requestFor(lensId, true) }),
        createElement(Probe, { onRender }),
      ),
    );
    const ids = () => (got.registry?.list() ?? []).map((a) => a.id).filter((id) => id.startsWith('loupe.compare'));
    expect(ids()).toEqual([COMPARE_WITH_ID, COMPARE_DPR_ID]);
    expect(got.host?.current()).not.toBeNull();
    await act(async () => got.host?.close());
    expect(ids()).toEqual([]);
  });

  it('stops listening to the menu host once its menu closes', async () => {
    const { api, lensId } = createSettledLensApi();
    let listening = 0;
    const seen: { host: MenuHost | null } = { host: null };
    // Rendered before CompareMenu's effect runs, so every subscription it makes is counted.
    const onRender = (_registry: ActionsRegistry | null, host: MenuHost | null) => {
      if (!host || host === seen.host) return;
      seen.host = host;
      const subscribe = host.subscribe.bind(host);
      host.subscribe = (fn) => {
        listening += 1;
        const off = subscribe(fn);
        return () => {
          listening -= 1;
          off();
        };
      };
    };
    render(
      createElement(
        ActionsProvider,
        null,
        createElement(Probe, { onRender }),
        createElement(CompareMenu, { api, request: requestFor(lensId, true) }),
      ),
    );
    expect(listening).toBe(1);
    await act(async () => seen.host?.close());
    expect(listening).toBe(0);
  });
});
