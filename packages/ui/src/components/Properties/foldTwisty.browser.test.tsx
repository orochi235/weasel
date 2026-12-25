import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { divider, notch, plaque, rule, sheet, stereo, tab, titlebar, well } from '@weasel-js/ui/components/MotifFrame';
import { PropertyGroup, PropertyPanel, Subpanel } from '@weasel-js/ui/components/Properties';

// `twisty="folded"` hides an open container's twisty until the keyboard reaches it. Whether the title
// stays where it was when the twisty shows is layout, which only a browser has.

afterEach(cleanup);

const CONTAINERS = [
  ['Subpanel', <Subpanel key="subpanel" title="Fill" twisty="folded" collapsible>rows</Subpanel>],
  ['PropertyGroup', <PropertyGroup key="group" title="Fill" twisty="folded" collapsible>rows</PropertyGroup>],
  ['PropertyGroup in the tab motif', <PropertyGroup key="tab" title="Fill" motif={tab()} twisty="folded" collapsible>rows</PropertyGroup>],
] as const;

it.each(CONTAINERS)('shows a hidden twisty under keyboard focus without moving the title of a %s', (_, container) => {
  render(container);
  const title = screen.getByText('Fill');
  const twisty = screen.getByRole('button', { name: /Fill/ });
  const before = title.getBoundingClientRect();
  expect(getComputedStyle(twisty).opacity).toBe('0');

  twisty.focus({ focusVisible: true } as FocusOptions);
  expect(twisty.matches(':focus-visible')).toBe(true);
  expect(getComputedStyle(twisty).opacity).toBe('1');
  const shown = twisty.getBoundingClientRect();
  expect(shown.width).toBeGreaterThanOrEqual(24);
  const after = title.getBoundingClientRect();
  expect(after.left).toBe(before.left);
  expect(after.top).toBe(before.top);
  expect(shown.right).toBeLessThanOrEqual(after.left);
});

// A panel's hidden twisty trails its header instead, and holds no room there.

function titleBox(panel: ReactElement) {
  const { container, unmount } = render(panel);
  const box = container.firstElementChild!.getBoundingClientRect();
  // The heading's line box: a panel that folds wraps its words in an inline span, whose own box is as
  // tall as whichever face drew them and sits higher or lower with it.
  const title = screen.getByText('Fill').closest('h2')!.getBoundingClientRect();
  unmount();
  return { left: title.left - box.left, top: title.top - box.top };
}

it('sets the title of a panel with a hidden twisty where a panel that does not fold has it', () => {
  const plain = titleBox(<PropertyPanel title="Fill" actions={<i />}>rows</PropertyPanel>);
  const open = titleBox(<PropertyPanel title="Fill" actions={<i />} twisty="folded" collapsible>rows</PropertyPanel>);
  const folded = titleBox(<PropertyPanel title="Fill" actions={<i />} twisty="folded" collapsed>rows</PropertyPanel>);
  expect(open).toEqual(plain);
  expect(folded).toEqual(plain);
});

it('shows a panel\'s hidden twisty at the end of its header under keyboard focus, moving nothing', () => {
  render(<PropertyPanel title="Fill" twisty="folded" collapsible>rows</PropertyPanel>);
  const title = screen.getByText('Fill');
  const twisty = screen.getByRole('button', { name: /Fill/ });
  const before = title.getBoundingClientRect();
  expect(getComputedStyle(twisty).opacity).toBe('0');

  twisty.focus({ focusVisible: true } as FocusOptions);
  expect(getComputedStyle(twisty).opacity).toBe('1');
  const shown = twisty.getBoundingClientRect();
  expect(shown.width).toBeGreaterThanOrEqual(24);
  const after = title.getBoundingClientRect();
  expect(after.left).toBe(before.left);
  expect(after.top).toBe(before.top);
  expect(shown.left).toBeGreaterThanOrEqual(after.right);
});

it.each([
  ['titlebar', titlebar()],
  ['stereo', stereo({ side: 'top' })],
  ['tab', tab()],
  ['well', well()],
  ['plaque', plaque()],
  ['notch', notch()],
  ['rule', rule()],
  ['divider', divider()],
  ['stereo left', stereo({ side: 'left' })],
  ['stereo right', stereo({ side: 'right' })],
] as const)('shows a panel\'s hidden twisty inside its own %s header under keyboard focus', (_, motif) => {
  // A tall positioned ancestor: a twisty anchored to it rather than to its header shows far below the panel.
  render(
    <div style={{ position: 'relative', height: 800 }}>
      <PropertyPanel title="Fill" motif={motif} twisty="folded" collapsible>
        rows
      </PropertyPanel>
    </div>,
  );
  const twisty = screen.getByRole('button', { name: /Fill/ });
  twisty.focus({ focusVisible: true } as FocusOptions);
  const shown = twisty.getBoundingClientRect();
  const panel = screen.getByText('rows').closest('[data-motif]')!.getBoundingClientRect();
  expect(shown.top).toBeGreaterThanOrEqual(panel.top - 1);
  expect(shown.bottom).toBeLessThanOrEqual(panel.bottom + 1);
  expect(shown.right).toBeLessThanOrEqual(panel.right + 1);
});

it.each([
  ['PropertyPanel', <PropertyPanel key="panel" twisty="folded" collapsible>rows</PropertyPanel>],
  ['Subpanel', <Subpanel key="subpanel" title="" twisty="folded" collapsible>rows</Subpanel>],
  ['PropertyGroup', <PropertyGroup key="group" title={null} twisty="folded" collapsible>rows</PropertyGroup>],
] as const)('keeps the twisty of an open untitled %s shown, with no title to fold it from', (_, container) => {
  render(container);
  const twisty = getComputedStyle(screen.getByRole('button'));
  expect(twisty.opacity).toBe('1');
  expect(twisty.pointerEvents).not.toBe('none');
});

it.each(['left', 'right'] as const)('shows a panel\'s hidden twisty at the inline end of a %s stereo bar, across the bar', (side) => {
  render(
    <PropertyPanel title="Fill" motif={stereo({ side })} twisty="folded" collapsible>
      <div style={{ height: 200 }} />
    </PropertyPanel>,
  );
  const twisty = screen.getByRole('button', { name: /Fill/ });
  twisty.focus({ focusVisible: true } as FocusOptions);
  const shown = twisty.getBoundingClientRect();
  const bar = screen.getByText('Fill').closest('[data-motif] > *')!.getBoundingClientRect();
  // A left bar reads bottom to top, so its inline end is its top; a right bar's is its bottom.
  if (side === 'left') expect(shown.top - bar.top).toBeLessThan(2);
  else expect(bar.bottom - shown.bottom).toBeLessThan(2);
  // Across the bar it stands on the bar, not beside it.
  expect(shown.left).toBeLessThan(bar.right);
  expect(shown.right).toBeGreaterThan(bar.left);
});

const overlaps = (a: DOMRect, b: DOMRect) =>
  a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

it.each([
  ['sheet', sheet()],
  ['titlebar', titlebar()],
  ['stereo', stereo({ side: 'top' })],
  ['tab', tab()],
  ['well', well()],
  ['plaque', plaque()],
  ['notch', notch()],
  ['rule', rule()],
  ['divider', divider()],
  ['stereo left', stereo({ side: 'left' })],
  ['stereo right', stereo({ side: 'right' })],
] as const)('shows a panel\'s hidden twisty beside its actions in a %s header, covering and moving none of them', (_, motif) => {
  render(
    <div style={{ width: 320 }}>
      <PropertyPanel title="Fill" motif={motif} twisty="folded" collapsible actions={<button type="button">Clear</button>}>
        <div style={{ height: 200 }} />
      </PropertyPanel>
    </div>,
  );
  const action = screen.getByRole('button', { name: 'Clear' });
  const twisty = screen.getByRole('button', { name: /Fill/ });
  const before = action.getBoundingClientRect();
  twisty.focus({ focusVisible: true } as FocusOptions);
  expect(getComputedStyle(twisty).opacity).toBe('1');
  const shown = twisty.getBoundingClientRect();
  const after = action.getBoundingClientRect();
  expect(overlaps(shown, after)).toBe(false);
  // A press on the action blurs the twisty at pointerdown; the action has to be where it was for the press to land.
  expect(after.toJSON()).toEqual(before.toJSON());
});

it('lands a pointer press on an action while the panel\'s hidden twisty holds focus', async () => {
  const onPress = vi.fn();
  render(
    <PropertyPanel title="Fill" twisty="folded" collapsible actions={<button type="button" onClick={onPress}>Clear</button>}>
      rows
    </PropertyPanel>,
  );
  screen.getByRole('button', { name: /Fill/ }).focus({ focusVisible: true } as FocusOptions);
  await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(onPress).toHaveBeenCalledTimes(1);
});
