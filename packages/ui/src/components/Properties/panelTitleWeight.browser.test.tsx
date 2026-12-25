import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import type { CSSProperties } from 'react';
import { afterEach, expect, it } from 'vitest';
import { DefaultMotif, type Motif, sheet, stereo, titlebar, well } from '@weasel-js/ui/components/MotifFrame';
import { PropertyGroup, PropertyPanel } from '@weasel-js/ui/components/Properties';

// A panel keeps its title type in whatever motif it draws in. A weight is resolved through custom properties a browser computes.

afterEach(cleanup);

const MOTIFS: readonly (readonly [string, Motif])[] = [
  ['sheet', sheet()],
  ['stereo', stereo()],
  ['titlebar', titlebar()],
  ['well', well()],
];

const weightOf = (text: string) => getComputedStyle(screen.getByText(text)).fontWeight;

it('sets a panel’s title in the theme’s panel weight under every motif', () => {
  const weights = MOTIFS.map(([, motif]) => {
    const { unmount } = render(
      <div style={{ '--wzl-panel-title-weight': '300' } as CSSProperties}>
        <DefaultMotif panel={motif}>
          <PropertyPanel title="Fill">rows</PropertyPanel>
        </DefaultMotif>
      </div>,
    );
    const weight = weightOf('Fill');
    unmount();
    return weight;
  });
  expect(weights).toEqual(MOTIFS.map(() => '300'));
});

it.each(MOTIFS.slice(1))('keeps a group’s title bold in %s, inside such a panel too', (_, motif) => {
  render(
    <div style={{ '--wzl-panel-title-weight': '300' } as CSSProperties}>
      <PropertyGroup title="Alone" motif={motif}>rows</PropertyGroup>
      <PropertyPanel title="Panel" motif={motif}>
        <PropertyGroup title="Nested" motif={motif}>rows</PropertyGroup>
      </PropertyPanel>
    </div>,
  );
  expect(Number(weightOf('Alone'))).toBeGreaterThanOrEqual(600);
  expect(Number(weightOf('Nested'))).toBeGreaterThanOrEqual(600);
});
