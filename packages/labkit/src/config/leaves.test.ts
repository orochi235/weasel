import type { PrefGroup, PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { f } from './builder';
import { configLeafAt } from './leaves';
import { resolveConfigSchema } from './resolve';

const num = (name: string): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 0 }) as PrefLeaf;
const style = (): PrefLeaf =>
  ({
    kind: 'object',
    name: 'Style',
    description: '',
    default: { width: 0 },
    children: { width: num('Width') },
  }) as unknown as PrefLeaf;

describe('configLeafAt', () => {
  it('answers no setting for a label, a button, or a separator', () => {
    const { group } = resolveConfigSchema(
      f.schema({
        note: f.label('Note'),
        go: f.action(() => {}),
        rule: f.separator(),
        on: f.boolean(true),
      }),
      [],
    );
    expect(configLeafAt({ group }, 'note')).toBeUndefined();
    expect(configLeafAt({ group }, 'go')).toBeUndefined();
    expect(configLeafAt({ group }, 'rule')).toBeUndefined();
    expect(configLeafAt({ group }, 'on')?.kind).toBe('boolean');
  });

  it("finds an object leaf's field in the schema drawn over, as a group or a section with dotted keys", () => {
    const { group } = resolveConfigSchema(f.schema({ on: f.boolean(true) }), []);
    const asGroup: PrefGroup = { name: '', children: { style: style() } };
    const asSection: PrefSection = {
      name: '',
      members: {
        'look.style': style(),
        inner: { name: 'Inner', members: { 'look.gap': num('Gap') } },
      },
    };
    expect(configLeafAt({ group, over: asGroup }, 'style.width')?.name).toBe('Width');
    expect(configLeafAt({ group, over: asSection }, 'look.style.width')?.name).toBe('Width');
    expect(configLeafAt({ group, over: asSection }, 'look.gap')?.name).toBe('Gap');
    expect(configLeafAt({ group, over: asSection }, 'look')).toBeUndefined();
  });

  it("finds an object leaf's field in the schema itself, and an alias's target in the one drawn over", () => {
    const over: PrefGroup = { name: '', children: { snap: num('Snap') } };
    const { group } = resolveConfigSchema(
      f.schema({ box: f.object({ w: f.number(1) }), shortcut: f.alias('snap') }, { over }),
      [],
    );
    expect(configLeafAt({ group, over }, 'box.w')?.kind).toBe('number');
    expect(configLeafAt({ group, over }, 'snap')?.name).toBe('Snap');
  });
});
