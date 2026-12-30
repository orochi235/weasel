import { resolve } from 'node:path';
import { readModuleCss } from '../../testing/readModuleCss';
import { render } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { KeyCap } from './Keycap';
import { KeySequence } from './Keycaps';
import { keyLegendsFromChord } from './keyLegendsFromChord';
import { keyLegendFromKey, keyLegendsFromMods, type Platform } from '@weasel-js/gestures';

describe('KeyCap', () => {
  it('renders the label as a <kbd>', () => {
    const { container } = renderWithIcons(<KeyCap label="K" />);
    const kbd = container.querySelector('kbd');
    expect(kbd?.textContent).toBe('K');
  });

  it('tags modifier glyphs with data-kind="modifier"', () => {
    const { container } = renderWithIcons(<KeyCap label="⌘" />);
    expect(container.querySelector('kbd')?.getAttribute('data-kind')).toBe('modifier');
  });

  it('tags wide glyphs (tab/enter/space) with data-kind="wide"', () => {
    for (const label of ['⇥', '↵', '⏎', '␣']) {
      const { container, unmount } = renderWithIcons(<KeyCap label={label} />);
      expect([label, container.querySelector('kbd')?.getAttribute('data-kind')]).toEqual([label, 'wide']);
      unmount();
    }
  });

  it('tags ordinary glyphs with data-kind="square"', () => {
    const { container } = renderWithIcons(<KeyCap label="K" />);
    expect(container.querySelector('kbd')?.getAttribute('data-kind')).toBe('square');
  });

  it('gives one character a square chip however many code units it takes', () => {
    for (const label of ['😀', '\u{1D465}', 'E\u0301']) {
      const { container, unmount } = renderWithIcons(<KeyCap label={label} />);
      expect(container.querySelector('kbd')?.getAttribute('data-kind')).toBe('square');
      unmount();
    }
  });

  it('writes a legend named like an Object.prototype member as text', () => {
    const kbd = renderWithIcons(<KeyCap label="constructor" />).container.querySelector('kbd')!;
    expect(kbd.querySelector('svg')).toBeNull();
    expect(kbd.textContent).toBe('constructor');
  });

  it('lets a width in its style override a wide key\'s minimum width', () => {
    const kbd = renderWithIcons(<KeyCap label="Enter" style={{ width: 28 }} />).container.querySelector('kbd')!;
    expect(kbd.getAttribute('data-kind')).toBe('wide');
    expect(kbd.hasAttribute('data-sized')).toBe(true);
    const sheet = readModuleCss(resolve(__dirname, 'Keycaps.module.css')).replace(/\/\*[\s\S]*?\*\//g, '');
    expect(/\.key\[data-sized\]\s*\{([^}]*)\}/.exec(sheet)?.[1]).toMatch(/min-width:\s*0;/);
  });

  it('prints a symbol legend as its character where no icon table can draw it', () => {
    const kbd = render(<KeyCap label="→" />).container.querySelector('kbd')!;
    expect(kbd.querySelector('svg')).toBeNull();
    expect(kbd.textContent).toBe('→');
    expect(kbd.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Right Arrow');
  });

  it('names a symbol legend for a screen reader and hides its character from one', () => {
    const kbd = renderWithIcons(<KeyCap label="⇧" />).container.querySelector('kbd')!;
    expect(kbd.querySelector('svg')?.getAttribute('aria-label')).toBe('Shift');
    expect(kbd.querySelector('[aria-hidden="true"]')?.textContent).toBe('⇧');
    expect(kbd.textContent).toBe('⇧');
  });

  it('takes a name over the built-in one, and for a legend it has none for', () => {
    const own = renderWithIcons(<KeyCap label="↵" name="Enter" />).container.querySelector('kbd svg')!;
    expect(own.getAttribute('aria-label')).toBe('Enter');
    const unknown = renderWithIcons(<KeyCap label="⌁" name="Lightning" />).container.querySelector('kbd')!;
    expect(unknown.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Lightning');
  });

  it('leaves a lettered legend as plain text', () => {
    const kbd = renderWithIcons(<KeyCap label="Esc" />).container.querySelector('kbd')!;
    expect(kbd.textContent).toBe('Esc');
    expect(kbd.querySelector('svg, [role], [aria-label]')).toBeNull();
  });

  it('has a spoken name for every symbol it draws as an icon', async () => {
    const { LEGEND_ICONS, LEGEND_NAMES } = await import('./legendIcons');
    expect(Object.keys(LEGEND_ICONS).filter((s) => !LEGEND_NAMES[s])).toEqual([]);
  });

  it('draws a symbol legend as an icon, keeping its character as hidden text', () => {
    const kbd = renderWithIcons(<KeyCap label="⌘" />).container.querySelector('kbd')!;
    expect(kbd.querySelector('svg')).not.toBeNull();
    expect(kbd.textContent).toBe('⌘');
  });

  it('draws every symbol the legend tables produce as an icon', () => {
    const labels = new Set<string>();
    for (const platform of ['macos', 'windows', 'linux'] as const) {
      for (const legend of ['auto', 'symbol', 'text'] as const) {
        for (const name of ['mod', 'shift', 'alt', 'ctrl', 'meta'] as const) labels.add(keyLegendsFromMods([{ name }], { platform, legend })[0]!.label);
        for (const key of ['Escape', 'Enter', 'Tab', 'Space', 'Backspace', 'Delete', 'ContextMenu', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', 'PrintScreen', 'Insert', 'ScrollLock', 'Pause']) {
          labels.add(keyLegendFromKey(key, { platform, legend }).label);
        }
      }
    }
    const symbols = [...labels].filter((l) => /[^\x20-\x7e]/.test(l));
    const unDrawn = symbols.filter((l) => !renderWithIcons(<KeyCap label={l} />).container.querySelector('kbd svg'));
    expect(unDrawn).toEqual([]);
  });

  it('leaves a plain-text legend as text', () => {
    const kbd = renderWithIcons(<KeyCap label="Ctrl" />).container.querySelector('kbd')!;
    expect(kbd.querySelector('svg')).toBeNull();
    expect(kbd.textContent).toBe('Ctrl');
  });

  it('marks function keys F1 to F24 with data-fn, and nothing else', () => {
    const fn = (label: string) => renderWithIcons(<KeyCap label={label} />).container.querySelector('kbd')!.hasAttribute('data-fn');
    expect(['F1', 'F9', 'F12', 'F24'].map(fn)).toEqual([true, true, true, true]);
    expect(['F', 'F0', 'F25', 'fn', 'FN', 'F1a'].map(fn)).toEqual([false, false, false, false, false, false]);
  });

  it('applies data-inverted when inverted prop is true', () => {
    const { container } = renderWithIcons(<KeyCap label="K" inverted />);
    expect(container.querySelector('kbd')?.hasAttribute('data-inverted')).toBe(true);
  });

  it('omits data-inverted by default', () => {
    const { container } = renderWithIcons(<KeyCap label="K" />);
    expect(container.querySelector('kbd')?.hasAttribute('data-inverted')).toBe(false);
  });

  it('omits data-variant for the default variant', () => {
    const { container } = renderWithIcons(<KeyCap label="K" />);
    expect(container.querySelector('kbd')?.hasAttribute('data-variant')).toBe(false);
  });

  it('tags data-variant="inverse" when variant="inverse"', () => {
    const { container } = renderWithIcons(<KeyCap label="K" variant="inverse" />);
    expect(container.querySelector('kbd')?.getAttribute('data-variant')).toBe('inverse');
  });

  it('omits inline font-family by default (inherits CSS-var token)', () => {
    const { container } = renderWithIcons(<KeyCap label="K" />);
    const kbd = container.querySelector('kbd') as HTMLElement;
    expect(kbd.style.fontFamily).toBe('');
  });

  it('applies font as inline font-family when the prop is set', () => {
    const { container } = renderWithIcons(<KeyCap label="K" font="Roboto Mono" />);
    const kbd = container.querySelector('kbd') as HTMLElement;
    expect(kbd.style.fontFamily).toMatch(/Roboto Mono/);
  });

  it('still surfaces data-inverted under variant="inverse"', () => {
    const { container } = renderWithIcons(<KeyCap label="K" variant="inverse" inverted />);
    const kbd = container.querySelector('kbd');
    expect(kbd?.hasAttribute('data-inverted')).toBe(true);
    expect(kbd?.getAttribute('data-variant')).toBe('inverse');
  });
});

describe('KeySequence', () => {
  it("passes a legend's name to its keycap", () => {
    const { container } = renderWithIcons(<KeySequence keys={[{ label: '⇧', name: 'Shift key' }, { label: 'K' }]} />);
    expect(container.querySelector('kbd svg')?.getAttribute('aria-label')).toBe('Shift key');
  });

  function chips(container: HTMLElement): HTMLElement[] {
    return Array.from(container.querySelectorAll('kbd'));
  }

  it('renders an em-dash when keys is undefined', () => {
    const { container } = renderWithIcons(<KeySequence keys={undefined} />);
    expect(container.textContent).toBe('—');
    expect(chips(container)).toHaveLength(0);
  });

  it('renders an em-dash when keys is empty', () => {
    const { container } = renderWithIcons(<KeySequence keys={[]} />);
    expect(container.textContent).toBe('—');
  });

  it('renders one KeyCap per entry, in order, when all are non-modifiers', () => {
    const { container } = renderWithIcons(<KeySequence keys={[{ label: 'A' }, { label: 'B' }]} />);
    expect(chips(container).map((c) => c.textContent)).toEqual(['A', 'B']);
  });

  it('inverts only entries marked optional', () => {
    const { container } = renderWithIcons(
      <KeySequence keys={[{ label: '⌘', optional: true }, { label: 'K' }]} />,
    );
    const cs = chips(container);
    expect(cs[0]?.hasAttribute('data-inverted')).toBe(true);
    expect(cs[1]?.hasAttribute('data-inverted')).toBe(false);
  });

  it('always renders modifiers first even when given out of order', () => {
    const { container } = renderWithIcons(
      <KeySequence keys={[{ label: 'K' }, { label: '⌘' }, { label: '⇧' }]} joins="none" />,
    );
    expect(chips(container).map((c) => c.textContent)).toEqual(['⌘', '⇧', 'K']);
  });

  it('preserves relative order within modifiers and within non-modifiers', () => {
    const { container } = renderWithIcons(
      <KeySequence
        keys={[{ label: 'B' }, { label: '⌥' }, { label: 'A' }, { label: '⌘' }]}
        joins="none"
      />,
    );
    expect(chips(container).map((c) => c.textContent)).toEqual(['⌥', '⌘', 'B', 'A']);
  });

  it('draws a relabeled modifier as a modifier: first, and joined to the next modifier by no separator', () => {
    const keys = keyLegendsFromChord('Mod+Shift+Z', { platform: 'windows', labels: { shift: 'Maj' } });
    const { container } = renderWithIcons(<KeySequence keys={keys} />);
    expect(container.textContent).toBe('CtrlMaj+Z');
    expect(chips(container).map((c) => c.getAttribute('data-kind'))).toEqual(['modifier', 'modifier', 'square']);
    const relabeled = renderWithIcons(<KeySequence keys={keyLegendsFromChord('Shift+Mod+Z', { platform: 'windows', labels: { mod: 'Strg' } })} />);
    expect(chips(relabeled.container).map((c) => c.textContent)).toEqual(['Strg', '⇧', 'Z']);
  });

  it('defaults the separator to "+"', () => {
    const { container } = renderWithIcons(<KeySequence keys={[{ label: '⌘' }, { label: 'K' }]} />);
    expect(container.textContent).toBe('⌘+K');
  });

  it('honors a custom separator string', () => {
    const { container } = renderWithIcons(
      <KeySequence keys={[{ label: '⌘' }, { label: 'K' }]} separator=" then " />,
    );
    expect(container.textContent).toBe('⌘ then K');
  });

  it('suppresses the separator with joins="none"', () => {
    const { container } = renderWithIcons(
      <KeySequence keys={[{ label: '⌘' }, { label: 'K' }]} joins="none" />,
    );
    expect(container.textContent).toBe('⌘K');
    expect(container.querySelector('kbd + span, span + kbd')).toBeNull();
  });

  it('joins="key" (the default) separates the modifiers from the key', () => {
    const keys = [{ label: '⌘' }, { label: '⇧' }, { label: 'K' }];
    const a = renderWithIcons(<KeySequence keys={keys} />);
    expect(a.container.textContent).toBe('⌘⇧+K');
    a.unmount();
    const b = renderWithIcons(<KeySequence keys={keys} joins="key" />);
    expect(b.container.textContent).toBe('⌘⇧+K');
  });

  it('joins="key" puts a separator before every non-modifier', () => {
    const { container } = renderWithIcons(
      <KeySequence keys={[{ label: '⌘' }, { label: 'K' }, { label: 'L' }]} joins="key" />,
    );
    expect(container.textContent).toBe('⌘+K+L');
  });

  it('joins="key" joins a sequence of plain keys but not one of modifiers', () => {
    const plain = renderWithIcons(<KeySequence keys={[{ label: 'A' }, { label: 'B' }]} joins="key" />);
    expect(plain.container.textContent).toBe('A+B');
    plain.unmount();
    const mods = renderWithIcons(<KeySequence keys={[{ label: '⌘' }, { label: '⇧' }]} joins="key" />);
    expect(mods.container.textContent).toBe('⌘⇧');
  });

  it('joins="all" separates every adjacent pair of chips', () => {
    const { container } = renderWithIcons(
      <KeySequence keys={[{ label: 'K' }, { label: '⌘' }, { label: '⇧' }]} joins="all" />,
    );
    expect(container.textContent).toBe('⌘+⇧+K');
    expect(container.querySelectorAll('kbd')).toHaveLength(3);
  });

  it('joins="all" separates modifier-only and key-only sequences too', () => {
    const mods = renderWithIcons(<KeySequence keys={[{ label: '⌘' }, { label: '⇧' }]} joins="all" />);
    expect(mods.container.textContent).toBe('⌘+⇧');
    mods.unmount();
    const plain = renderWithIcons(<KeySequence keys={[{ label: 'A' }, { label: 'B' }]} joins="all" separator=" then " />);
    expect(plain.container.textContent).toBe('A then B');
  });

  it('joins="all" renders no separator around a single chip', () => {
    const { container } = renderWithIcons(<KeySequence keys={[{ label: 'K' }]} joins="all" />);
    expect(container.textContent).toBe('K');
  });

  it('omits the separator when there are no non-modifiers', () => {
    const { container } = renderWithIcons(<KeySequence keys={[{ label: '⌘' }, { label: '⇧' }]} />);
    expect(container.textContent).toBe('⌘⇧');
  });

  it('places the separator at the modifier/non-modifier boundary even when input is unordered', () => {
    const { container } = renderWithIcons(
      <KeySequence keys={[{ label: 'K' }, { label: '⌘' }]} separator="+" />,
    );
    expect(container.textContent).toBe('⌘+K');
  });

  it.each<Platform>(['macos', 'windows', 'linux'])(
    'sorts and separates %s modifier labels, in every legend',
    (platform) => {
      for (const legend of ['auto', 'symbol', 'text'] as const) {
        const [alt, mod, meta] = keyLegendsFromMods([{ name: 'alt' }, { name: 'mod' }, { name: 'meta' }], { platform, legend });
        const b = keyLegendFromKey('b', { platform, legend });
        const { container, unmount } = renderWithIcons(<KeySequence keys={[{ label: 'A' }, alt, b, mod, meta]} separator="+" />);
        expect(container.textContent).toBe(`${alt.label}${mod.label}${meta.label}+A+B`);
        unmount();
      }
    },
  );

  it('forwards `font` to every KeyCap', () => {
    const { container } = renderWithIcons(
      <KeySequence keys={[{ label: '⌘' }, { label: 'K' }]} font="Courier" />,
    );
    for (const chip of chips(container)) {
      expect(chip.style.fontFamily).toMatch(/Courier/);
    }
  });

  it('forwards variant="inverse" to every KeyCap', () => {
    const { container } = renderWithIcons(
      <KeySequence keys={[{ label: '⌘' }, { label: 'K' }]} variant="inverse" />,
    );
    for (const chip of chips(container)) {
      expect(chip.getAttribute('data-variant')).toBe('inverse');
    }
  });
});

it.each([['⇧', 'Shift'], ['→', 'Right Arrow'], ['K', 'K']])('announces an optional %s key', (label, name) => {
  const { container, getByRole } = renderWithIcons(<KeyCap label={label} inverted />);
  expect(getByRole('img', { name: `${name}, optional` })).toBeTruthy();
  expect(container.querySelector('kbd')?.textContent).toBe(label);
});

it('keeps a key with a modifier-shaped label in its original position', () => {
  const keys = keyLegendsFromChord('A+B', { labels: { B: 'Alt' } });
  const { container } = render(<KeySequence keys={keys} />);
  const caps = [...container.querySelectorAll('kbd')];
  expect(caps.map((cap) => cap.textContent)).toEqual(['A', 'Alt']);
  expect(caps[1]?.dataset.kind).toBe('wide');
});
