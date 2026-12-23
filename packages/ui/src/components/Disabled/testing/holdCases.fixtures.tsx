import { describe, expect, it, type Mock } from 'vitest';
import { act, cleanup, screen } from '@testing-library/react';
import { renderWithIcons } from '../../../testing/withIcons';
import type { ReactElement, ReactNode } from 'react';
import { Disabled, ReadOnly, type HoldProps } from '..';

/** One mounted control, as the shared hold cases drive it. */
export interface HeldMount {
  /** Every element that takes focus. */
  targets(): HTMLElement[];
  /** Those that say the reason; default `targets()`. */
  described?(): HTMLElement[];
  /** Every input path that would change the value, by name: drags, key steps, presses, context-menu edits. Unheld,
   *  each one alone changes it. */
  paths: Record<string, () => void>;
  /** Every callback the control was given that reports a change. Unheld, the paths between them reach each one; held,
   *  none is called, whatever path led there. */
  calls: Record<string, Mock>;
  /** What else a change writes, such as a store. */
  wrote?(): boolean;
}

/** A control under test: it hands `mount` the control with `own`, its own hold props, spread on. */
export type HoldSubject = (mount: (node: ReactElement) => void, own: HoldProps) => HeldMount;

/** Whether focus can reach `el`: not natively disabled, not out of the tab order, not inside an inert subtree. */
function reachable(el: HTMLElement): boolean {
  if ((el as HTMLButtonElement).disabled) return false;
  if (el.getAttribute('tabindex') === '-1') return false;
  return el.closest('[inert]') === null;
}

function run(subject: HoldSubject, wrap: Scope, own: HoldProps = {}): HeldMount {
  return subject((node) => { renderWithIcons(<>{wrap(node)}</>); }, own);
}

const bare = (n: ReactNode) => n;

const called = (m: HeldMount): string[] => Object.keys(m.calls).filter((name) => m.calls[name]!.mock.calls.length > 0);

type Scope = (node: ReactNode) => ReactNode;

const describedOf = (m: HeldMount): HTMLElement[] => m.described?.() ?? m.targets();

/** What a held control is measured against: the same one, unheld. */
interface Baseline {
  /** Whether focus reaches each target, by its place in `targets()`. */
  reachable: boolean[];
  described: number;
  paths: string[];
}

function baselineOf(subject: HoldSubject): Baseline {
  const m = run(subject, bare);
  const baseline = { reachable: m.targets().map(reachable), described: describedOf(m).length, paths: Object.keys(m.paths) };
  cleanup();
  expect(baseline.reachable, 'no target takes focus').toContain(true);
  expect(baseline.described, 'no target says the reason').toBeGreaterThan(0);
  expect(baseline.paths.length, 'no path changes it').toBeGreaterThan(0);
  return baseline;
}

/** Expects the control, held by `wrap` and `own`, to refuse each path tried alone, and hands back a fresh mount of it
 *  with every target its unheld self has, each reachable as it was there, or none where `inReach` is false. */
function heldMount(subject: HoldSubject, wrap: Scope, own: HoldProps, { inReach }: { inReach: boolean }): HeldMount {
  const unheld = baselineOf(subject);
  for (const path of unheld.paths) {
    const m = run(subject, wrap, own);
    m.paths[path]!();
    expect(called(m), `the ${path} path reported a change`).toEqual([]);
    expect(m.wrote?.() ?? false, `the ${path} path wrote a change`).toBe(false);
    cleanup();
  }
  const m = run(subject, wrap, own);
  expect(m.targets().map(reachable), 'which targets focus reaches').toEqual(unheld.reachable.map((was) => was && inReach));
  expect(describedOf(m), 'the targets that say the reason').toHaveLength(unheld.described);
  return m;
}

/**
 * The cases every held control answers alike: an unheld one takes every input; disabled with no reason refuses them
 * and leaves the tab order; disabled for a reason, or read-only, refuses them, stays reachable, and says why; and
 * nested scopes hold it with the nearest reason.
 */
export function describeHold(
  name: string,
  subject: HoldSubject,
  /** Whether each target carries `aria-disabled` or `aria-readonly` itself; a React Aria field says so its own way.
   *  `readonlyRole: false` is a target whose role takes no `aria-readonly`, such as a button, which must not carry it. */
  { ariaHeld = true, readonlyRole = true }: { ariaHeld?: boolean; readonlyRole?: boolean } = {},
): void {
  describe(`${name} held`, () => {
    it('unheld, is reachable and takes its input by each path alone', () => {
      const first = run(subject, bare);
      for (const t of first.targets()) expect(t.hasAttribute('aria-disabled')).toBe(false);
      cleanup();
      const reached = new Set<string>();
      for (const name of baselineOf(subject).paths) {
        const m = run(subject, bare);
        m.paths[name]!();
        const heard = called(m);
        expect(heard.length > 0 || m.wrote?.() === true, `the ${name} path changed nothing`).toBe(true);
        for (const callback of heard) reached.add(callback);
        cleanup();
      }
      expect([...reached].sort(), 'a callback no path reaches').toEqual(Object.keys(first.calls).sort());
    });

    it('disabled with no reason refuses its input and leaves the tab order', () => {
      heldMount(subject, bare, { disabled: true }, { inReach: false });
    });

    it('disabled for a reason refuses its input, stays reachable, and says why', () => {
      const m = heldMount(subject, bare, { disabled: true, disabledReason: 'Nothing selected' }, { inReach: true });
      if (ariaHeld) for (const t of m.targets()) expect(t.getAttribute('aria-disabled')).toBe('true');
      const described = describedOf(m);
      for (const t of described) expect(t).toHaveAccessibleDescription('Nothing selected');
      act(() => described[0]!.focus());
      expect(screen.getByRole('tooltip').textContent).toBe('Nothing selected');
    });

    it('read-only refuses its input, stays reachable, and says why', () => {
      const m = heldMount(subject, (n) => <ReadOnly reason="Shared">{n}</ReadOnly>, {}, { inReach: true });
      if (!readonlyRole) for (const t of m.targets()) expect(t.hasAttribute('aria-readonly')).toBe(false);
      else if (ariaHeld) for (const t of m.targets()) expect(t.getAttribute('aria-readonly')).toBe('true');
      for (const t of describedOf(m)) expect(t).toHaveAccessibleDescription('Shared');
    });

    it('nested scopes hold it, the nearest reason wins, and disabled={false} adds nothing', () => {
      const nested: Scope = (n) => <Disabled reason="Locked"><Disabled reason="Busy">{n}</Disabled></Disabled>;
      const m = heldMount(subject, nested, { disabled: false }, { inReach: true });
      for (const t of describedOf(m)) expect(t).toHaveAccessibleDescription('Busy');
    });
  });
}

/** Fires `fire` at `el` unless it is natively disabled: what a test cannot trust jsdom to refuse the way a browser does. */
export function unlessDisabled(el: HTMLElement, fire: (el: HTMLElement) => void): void {
  if (!(el as HTMLButtonElement).disabled) fire(el);
}
