import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it } from 'vitest';
import { MotifFrame, type Motif, plaque, rule, sheet, stereo, tab, titlebar } from '@weasel-js/ui/components/MotifFrame';
import { PropertyGroup, PropertyPanel } from '@weasel-js/ui/components/Properties';

// A folded frame is its heading alone. Whether anything is drawn below the heading is layout, which only a browser has.

afterEach(cleanup);

/** The frame's border box, and its heading's: the element holding the title text, up to the frame's child. */
function boxes(frame: ReactNode) {
  const { container } = render(frame);
  const root = container.firstElementChild!;
  let head: Element = screen.getByText('Fill');
  while (head.parentElement !== root && head.parentElement) head = head.parentElement;
  return { root: root.getBoundingClientRect(), head: head.getBoundingClientRect() };
}

const MOTIFS: readonly (readonly [string, Motif])[] = [
  ['sheet', sheet()],
  ['rule', rule()],
  ['stereo top', stereo({ side: 'top' })],
  ['stereo bottom', stereo({ side: 'bottom' })],
  ['tab', tab()],
  ['titlebar', titlebar()],
];

it.each(MOTIFS)('draws a folded panel in %s as its heading alone', (_, motif) => {
  const { root, head } = boxes(<PropertyPanel title="Fill" motif={motif} collapsed>rows</PropertyPanel>);
  const pad = getComputedStyle(screen.getByText('Fill').closest('[data-motif]')!);
  const edges = parseFloat(pad.paddingBottom) + parseFloat(pad.borderBottomWidth) + parseFloat(pad.paddingTop) + parseFloat(pad.borderTopWidth);
  expect(root.height - head.height).toBeLessThanOrEqual(edges + 0.5);
});

it.each(MOTIFS)('draws a folded group in %s as its heading alone', (_, motif) => {
  const { root, head } = boxes(<PropertyGroup title="Fill" motif={motif} collapsed>rows</PropertyGroup>);
  const pad = getComputedStyle(screen.getByText('Fill').closest('[data-motif]')!);
  const edges = parseFloat(pad.paddingBottom) + parseFloat(pad.borderBottomWidth) + parseFloat(pad.paddingTop) + parseFloat(pad.borderTopWidth);
  expect(root.height - head.height).toBeLessThanOrEqual(edges + 0.5);
});

it.each([['sheet', sheet()], ['rule', rule()], ['plaque', plaque()]] as const)(
  'keeps the gap under a folded %s heading when a note stays drawn under it',
  (_, motif) => {
    render(<PropertyGroup title="Fill" motif={motif} description="Paints the inside" collapsed>rows</PropertyGroup>);
    const noteEl = screen.getByText('Paints the inside');
    const note = noteEl.getBoundingClientRect();
    const head = noteEl.previousElementSibling!;
    expect(note.top - head.getBoundingClientRect().bottom).toBeGreaterThan(1);
  },
);

it.each([...MOTIFS, ['plaque', plaque()], ['stereo left', stereo({ side: 'left' })], ['stereo right', stereo({ side: 'right' })]] as const)(
  'draws the plain-text note in a folded %s with a hidden body',
  (_, motif) => {
    render(
      <MotifFrame title="Fill" note="Paints the inside" motif={motif} attrs={{ 'data-collapsed': '' }}>
        <div hidden>Rows</div>
      </MotifFrame>,
    );
    const note = screen.getByText('Paints the inside').getBoundingClientRect();
    expect(note.width).toBeGreaterThan(0);
    expect(note.height).toBeGreaterThan(0);
    if (motif.id === 'sheet' || motif.id === 'rule' || motif.id === 'plaque') {
      const heading = screen.getByText('Paints the inside').previousElementSibling!;
      expect(note.top - heading.getBoundingClientRect().bottom).toBeGreaterThan(1);
    }
  },
);
