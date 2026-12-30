import { cssColorLiteral } from '@weasel-js/paint';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useDisabled } from '../Disabled';
import { DefaultMotif, MotifFrame } from './MotifFrame';
import { divider, notch, plaque, rule, sheet, stereo, tab, titlebar, well } from './motifs';
import type { Motif } from './types';

/** Says whether a kit control drawn where it is would be disabled. */
function HeldProbe({ name }: { name: string }) {
  return <span>{`${name}: ${useDisabled().disabled ? 'held' : 'live'}`}</span>;
}

const MOTIFS: readonly [string, () => Motif][] = [
  ['rule', rule],
  ['stereo', () => stereo({ side: 'right' })],
  ['notch', notch],
  ['tab', tab],
  ['plaque', plaque],
  ['titlebar', titlebar],
  ['divider', divider],
];

describe('MotifFrame', () => {
  it.each(MOTIFS)('%s: the root is a group named by its title alone', (id, make) => {
    render(
      <MotifFrame title="Audio" motif={make()} leading={<span>handle</span>} actions={<button type="button">Remove</button>}>
        <p>body</p>
      </MotifFrame>,
    );
    const group = screen.getByRole('group', { name: 'Audio' });
    expect(group).toHaveAttribute('data-motif', id);
    expect(group).toContainElement(screen.getByText('body'));
    expect(group).toContainElement(screen.getByText('handle'));
    expect(group).toContainElement(screen.getByRole('button', { name: 'Remove' }));
  });

  it.each([...MOTIFS, ['sheet', sheet], ['well', () => well()]] as [string, () => Motif][])('%s: an empty title draws as no title', (_, make) => {
    const { container } = render(
      <MotifFrame title="" motif={make()}>
        <p>body</p>
      </MotifFrame>,
    );
    expect(screen.queryByRole('group')).toBeNull();
    expect(container.querySelector('h1, h2, h3, h4, h5, h6, legend')).toBeNull();
  });

  it.each([...MOTIFS, ['sheet', sheet], ['well', () => well()]] as [string, () => Motif][])('%s: a twisty at the end follows the title, and one at the start leads it', (_, make) => {
    const order = (twistyAt: 'start' | 'end') => {
      const { unmount } = render(
        <MotifFrame title="Audio" motif={make()} twisty={<button type="button">Fold</button>} twistyAt={twistyAt} actions={<span>act</span>}>
          <p>body</p>
        </MotifFrame>,
      );
      const twisty = screen.getByRole('button', { name: 'Fold' });
      const follows = (el: Element) => Boolean(el.compareDocumentPosition(twisty) & Node.DOCUMENT_POSITION_FOLLOWING);
      const out = [follows(screen.getByText('Audio')), follows(screen.getByText('act'))];
      unmount();
      return out;
    };
    expect(order('start')).toEqual([false, false]);
    expect(order('end')).toEqual([true, true]);
  });

  it('puts a bottom stereo bar after the body in the DOM, as it shows, and moves the body intact between sides', () => {
    const frame = (side: 'top' | 'right' | 'bottom' | 'left') => (
      <MotifFrame title="Jacks" motif={stereo({ side })} actions={<input aria-label="Help" />}>
        <input aria-label="Gain" />
      </MotifFrame>
    );
    const { rerender } = render(frame('bottom'));
    const gain = screen.getByRole('textbox', { name: 'Gain' });
    const help = screen.getByRole('textbox', { name: 'Help' });
    (help as HTMLInputElement).value = 'Preserved';
    expect(gain.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    rerender(frame('top'));
    expect(screen.getByRole('textbox', { name: 'Gain' })).toBe(gain);
    expect(help.compareDocumentPosition(gain) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const side of ['left', 'right', 'bottom', 'top'] as const) {
      rerender(frame(side));
      expect(screen.getByRole('textbox', { name: 'Help' })).toBe(help);
      expect(help).toHaveValue('Preserved');
    }
  });

  it.each([...MOTIFS, ['sheet', sheet], ['well', () => well()], ['stereo top', () => stereo({ side: 'top' })]] as [string, () => Motif][])(
    '%s: a focused twisty moved to the other end of the heading keeps focus',
    (_, make) => {
      const frame = (twistyAt: 'start' | 'end') => (
        <MotifFrame title="Audio" motif={make()} twisty={<button type="button">Fold</button>} twistyAt={twistyAt} actions={<span>act</span>}>
          <input aria-label="Gain" />
        </MotifFrame>
      );
      const { rerender } = render(frame('start'));
      screen.getByRole('button', { name: 'Fold' }).focus();
      rerender(frame('end'));
      expect(screen.getByRole('button', { name: 'Fold' })).toHaveFocus();
      rerender(frame('start'));
      expect(screen.getByRole('button', { name: 'Fold' })).toHaveFocus();
    },
  );

  it('carries no focus to a twisty drawn again after the frame went without one', () => {
    const frame = (twisty: boolean) => (
      <MotifFrame title="Audio" motif={sheet()} twisty={twisty ? <button type="button">Fold</button> : undefined}>
        <input aria-label="Gain" />
      </MotifFrame>
    );
    const { rerender } = render(frame(true));
    screen.getByRole('button', { name: 'Fold' }).focus();
    rerender(frame(false));
    screen.getByRole('textbox', { name: 'Gain' }).focus();
    rerender(frame(true));
    expect(screen.getByRole('textbox', { name: 'Gain' })).toHaveFocus();
  });

  it('draws the rule motif when given none', () => {
    render(<MotifFrame title="Bevel">x</MotifFrame>);
    expect(screen.getByRole('group', { name: 'Bevel' })).toHaveAttribute('data-motif', 'rule');
  });

  it('draws the motif a DefaultMotif above it names, and its own over that', () => {
    render(
      <DefaultMotif group={titlebar()}>
        <MotifFrame title="Bevel">x</MotifFrame>
        <MotifFrame title="Glow" motif={tab()}>
          x
        </MotifFrame>
      </DefaultMotif>,
    );
    expect(screen.getByRole('group', { name: 'Bevel' })).toHaveAttribute('data-motif', 'titlebar');
    expect(screen.getByRole('group', { name: 'Glow' })).toHaveAttribute('data-motif', 'tab');
  });

  it('draws a motif asked for by name from what a DefaultMotif above names, and a name nothing defines as if unset', () => {
    render(
      <DefaultMotif named={{ hero: stereo(), wall: notch() }}>
        <DefaultMotif group={titlebar()} named={{ hero: tab() }}>
          <MotifFrame title="Inner" motif="hero">x</MotifFrame>
          <MotifFrame title="Outer" motif="wall">x</MotifFrame>
          <MotifFrame title="Nobody" motif="nobody">x</MotifFrame>
        </DefaultMotif>
      </DefaultMotif>,
    );
    const motif = (name: string) => screen.getByRole('group', { name }).getAttribute('data-motif');
    expect(motif('Inner')).toBe('tab');
    expect(motif('Outer')).toBe('notch');
    expect(motif('Nobody')).toBe('titlebar');
  });

  it('keeps a default per kind: a group default leaves subpanels in their divider', () => {
    render(
      <DefaultMotif group={titlebar()}>
        <MotifFrame title="Bevel">x</MotifFrame>
        <MotifFrame title="Edge" kind="subpanel">
          x
        </MotifFrame>
        <DefaultMotif subpanel={tab()}>
          <MotifFrame title="Glow">x</MotifFrame>
          <MotifFrame title="Rim" kind="subpanel">
            x
          </MotifFrame>
        </DefaultMotif>
      </DefaultMotif>,
    );
    const motif = (name: string) => screen.getByRole('group', { name }).getAttribute('data-motif');
    expect(motif('Bevel')).toBe('titlebar');
    expect(motif('Edge')).toBe('divider');
    // An inner DefaultMotif that names one kind keeps the outer one's other kind.
    expect(motif('Glow')).toBe('titlebar');
    expect(motif('Rim')).toBe('tab');
  });

  it('cuts the notch title into a fieldset legend', () => {
    render(<MotifFrame title="Wall" motif={notch()}>x</MotifFrame>);
    const group = screen.getByRole('group', { name: 'Wall' });
    expect(group.tagName).toBe('FIELDSET');
    expect(group.querySelector(':scope > legend')).toHaveTextContent('Wall');
  });

  it('carries stance, grade, emphasis, and tint on the root, as every stanced surface does', () => {
    render(
      <MotifFrame title="Zone" motif={stereo()} stance="clarify" tint={cssColorLiteral('#2b6cb0')}>
        x
      </MotifFrame>,
    );
    const group = screen.getByRole('group', { name: 'Zone' });
    expect(group).toHaveAttribute('data-stance', 'clarify');
    expect(group.style.getPropertyValue('--wzl-tint')).toBe('#2b6cb0');
  });

  it("writes a plaque's mix on its root, beside the tint", () => {
    render(
      <MotifFrame title="View" motif={plaque({ mix: 40 })} tint={cssColorLiteral('#c53030')}>
        x
      </MotifFrame>,
    );
    const group = screen.getByRole('group', { name: 'View' });
    expect(group.style.getPropertyValue('--wzl-plaque-mix')).toBe('40%');
    expect(group.style.getPropertyValue('--wzl-tint')).toBe('#c53030');
  });

  it('renders nothing when hidden', () => {
    const { container } = render(
      <MotifFrame title="Gone" hidden>
        x
      </MotifFrame>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe('an inverted stereo frame', () => {
  it('marks itself inverted only when asked', () => {
    const { container, rerender } = render(<MotifFrame title="Fade" motif={stereo({ invert: true })} />);
    expect(container.querySelector('[data-motif="stereo"]')?.hasAttribute('data-invert')).toBe(true);
    rerender(<MotifFrame title="Fade" motif={stereo()} />);
    expect(container.querySelector('[data-motif="stereo"]')?.hasAttribute('data-invert')).toBe(false);
  });

  it.each(MOTIFS)('%s: disabled dims the title and marks the root, and leaves what sits beside the title alone', (_id, make) => {
    render(<MotifFrame title="Glow" motif={make()} disabled inline={<input type="checkbox" aria-label="on" />} />);
    const group = screen.getByRole('group', { name: 'Glow' });
    expect(group).toHaveAttribute('data-disabled');
    // A proxy: the CSS-module proxy answers any key, so this shows only that the title asked to dim.
    expect(screen.getByText('Glow').className).toMatch(/_titleDisabled_/);
    expect(screen.getByRole('checkbox', { name: 'on' }).closest('[class*="_titleDisabled_"]')).toBeNull();
  });

  it.each([...MOTIFS, ['sheet', sheet], ['well', () => well()]] as [string, () => Motif][])(
    '%s: disabled disables the controls it holds and none beside its title',
    (_, make) => {
      render(
        <MotifFrame title="Glow" motif={make()} disabled inline={<HeldProbe name="inline" />} actions={<HeldProbe name="actions" />}>
          <HeldProbe name="body" />
        </MotifFrame>,
      );
      expect(screen.getByText('body: held')).toBeInTheDocument();
      expect(screen.getByText('inline: live')).toBeInTheDocument();
      expect(screen.getByText('actions: live')).toBeInTheDocument();
      expect(screen.getByRole('group')).not.toHaveAttribute('inert');
    },
  );

  it.each([
    ['plaque', plaque, 'content'],
    ['titlebar', titlebar, 'strip'],
    ['stereo', stereo, 'bar'],
    ['tab', tab, 'label'],
  ] as [string, () => Motif, string][])('%s: controls on its redrawn part take the frame’s emphasis in that part’s colors', (id, make, part) => {
    render(
      <MotifFrame title="Audio" motif={make()} emphasis="high" actions={<button type="button">Clear</button>}>
        <p>body</p>
      </MotifFrame>,
    );
    const group = screen.getByRole('group', { name: 'Audio' });
    const redrawn = screen.getByRole('button', { name: 'Clear' }).closest('[style]');
    expect(redrawn).not.toBe(group);
    expect((redrawn as HTMLElement).style.getPropertyValue('--wzl-emphasis-fg')).toBe('var(--wzl-accent-fg)');
    // A part that composes the shared ink rule takes these from it.
    const own = readFileSync(resolve(__dirname, `motifs/${id}.module.css`), 'utf8');
    const inked = new RegExp(`\\.${part}\\s*\\{\\s*composes:\\s*inked from`).test(own);
    const css = inked ? readFileSync(resolve(__dirname, 'motifs/ink.module.css'), 'utf8') : own;
    const block = inked ? 'inked' : part;
    expect(css).toMatch(new RegExp(`\\.${block}\\s*\\{[^}]*--wzl-emphasis-fg:\\s*initial`));
    expect(css).toMatch(new RegExp(`\\.${block}\\s*\\{[^}]*--wzl-accent-fg:`));
    expect(css).toMatch(new RegExp(`\\.${block}\\s*\\{[^}]*--wzl-fg:`));
  });

  it('keeps a frame inside a panel from inheriting the slots only a panel sets', () => {
    const css = readFileSync(resolve(__dirname, 'MotifFrame.module.css'), 'utf8');
    const base = /:where\(\.frame\)\s*\{[^}]*\}/.exec(css)?.[0] ?? '';
    expect(base).toMatch(/--_s-blur:\s*initial/);
    expect(base).toMatch(/--_s-title-inset:\s*initial/);
  });

  it('drops the tab row’s inset on the side where a tab squares the box’s corner', () => {
    const css = readFileSync(resolve(__dirname, 'motifs/tab.module.css'), 'utf8');
    expect(css).toMatch(/\.tabRow\[data-align='start'\]\s*\{[^}]*padding-inline-start:\s*0/);
    expect(css).toMatch(/\.tabRow\[data-align='end'\]\s*\{[^}]*padding-inline-end:\s*0/);
  });
});
