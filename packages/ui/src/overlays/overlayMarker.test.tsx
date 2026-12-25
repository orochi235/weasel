import { describe, expect, it } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { Callout } from '../components/Callout';
import { ComboBox } from '../components/ComboBox';
import { Dialog } from '../components/Dialog';
import { Select } from '../components/Select';
import { Tooltip, TooltipTrigger } from '../components/Tooltip';
import { renderWithIcons } from '../testing/withIcons';
import { isOwnedOverlay, OverlayOwner } from './overlayOwner';

/**
 * Every overlay this package renders into a portal carries
 * `data-weasel-overlay`. Consumers answer "did focus leave my component?"
 * with `closest('[data-weasel-overlay]')`; an unmarked overlay reads as
 * outside the control it belongs to.
 */
const OPTIONS = [
  { value: 'r', label: 'Red' },
  { value: 'g', label: 'Green' },
];

function marked(): boolean {
  return document.querySelector('[data-weasel-overlay]') !== null;
}

describe('portal overlays carry data-weasel-overlay', () => {
  it('Select popover', () => {
    renderWithIcons(<Select label="Color" options={OPTIONS} />);
    act(() => { fireEvent.click(screen.getByRole('button', { name: /Color/ })); });
    expect(marked()).toBe(true);
  });

  it('ComboBox popover', () => {
    renderWithIcons(<ComboBox label="Color" options={OPTIONS} />);
    act(() => { fireEvent.click(screen.getByRole('button', { name: /Show options/ })); });
    expect(marked()).toBe(true);
  });

  it('Dialog overlay', () => {
    renderWithIcons(<Dialog open title="Hi" onOpenChange={() => {}}>body</Dialog>);
    expect(marked()).toBe(true);
  });

  it('Callout popover', () => {
    renderWithIcons(<Callout open anchorRect={{ x: 0, y: 0, width: 10, height: 10 }} aria-label="c">body</Callout>);
    expect(marked()).toBe(true);
  });

  it('Tooltip bubble', () => {
    renderWithIcons(
      <TooltipTrigger open delay={0}>
        <button type="button">trigger</button>
        <Tooltip>hint</Tooltip>
      </TooltipTrigger>,
    );
    expect(marked()).toBe(true);
  });
});

describe('portal overlays carry the owners in scope', () => {
  it('marks a Select popover with every enclosing owner, through the portal', () => {
    renderWithIcons(
      <OverlayOwner owner="outer">
        <OverlayOwner owner="inner"><Select label="Color" options={OPTIONS} /></OverlayOwner>
      </OverlayOwner>,
    );
    act(() => { fireEvent.click(screen.getByRole('button', { name: /Color/ })); });
    const popover = document.querySelector('[data-weasel-overlay]')!;
    expect(popover.getAttribute('data-weasel-overlay-owner')).toBe('outer inner');
    expect(isOwnedOverlay(popover, 'outer') && isOwnedOverlay(popover, 'inner')).toBe(true);
    expect(isOwnedOverlay(popover, 'out')).toBe(false);
  });

  it('marks no owner on an overlay opened outside every OverlayOwner', () => {
    renderWithIcons(<Dialog open title="Hi" onOpenChange={() => {}}>body</Dialog>);
    expect(document.querySelector('[data-weasel-overlay]')!.hasAttribute('data-weasel-overlay-owner')).toBe(false);
  });
});
