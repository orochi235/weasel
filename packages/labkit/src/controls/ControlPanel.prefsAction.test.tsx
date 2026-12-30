import { fireEvent, render, screen } from '@testing-library/react';
import type { PrefActionContext, PrefLeaf } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { sectionTree } from '../config/sectionTree';
import { ControlPanel } from './ControlPanel';

const num = (name: string, extra: Record<string, unknown> = {}): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 5, ...extra }) as PrefLeaf;

/** A prefs schema whose action reads three settings through the prefs contract: one auto with a resolver, one auto
 *  with only the instrument's report, and one holding nothing. */
function imported(seen: unknown[][]) {
  return resolveConfigSchema(
    f.prefs({
      name: '',
      members: {
        resolved: num('Resolved', { auto: {}, autoResolve: () => 7 }),
        reported: num('Reported', { auto: {} }),
        unset: num('Unset'),
        probe: {
          kind: 'action',
          name: 'Probe',
          description: '',
          default: undefined,
          run: (ctx: PrefActionContext) => {
            if (ctx.read === undefined) throw new Error('expected panel values');
            seen.push([ctx.read('resolved'), ctx.read('reported'), ctx.read('unset')]);
          },
        } as PrefLeaf,
      },
    }),
    [],
  );
}

describe('an action imported from a prefs schema', () => {
  it('reads each setting as the panel shows it', () => {
    const seen: unknown[][] = [];
    render(
      <ControlPanel
        schema={imported(seen)}
        config={{ resolved: 1, reported: 1 }}
        auto={new Set(['resolved', 'reported'])}
        reported={new Map([['reported', 9]])}
        setConfig={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Probe' }));
    expect(seen).toEqual([[7, 9, 5]]);
  });

  it('reads a setting holding nothing at its default from a section tree', () => {
    const seen: unknown[][] = [];
    const tree = sectionTree(imported(seen), { resolved: 1, reported: 1 });
    // No section claims it, so it stays loose under its own key.
    const probe = tree.group.children.probe as unknown as {
      run: (ctx: { path: string; read: () => unknown; write: () => void }) => void;
    };
    probe.run({ path: 'probe', read: () => undefined, write: () => {} });
    expect(seen[0]?.[2]).toBe(5);
  });
});
