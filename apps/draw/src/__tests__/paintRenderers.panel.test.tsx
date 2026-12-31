import { describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { INHERIT, solid } from '@weasel-js/paint';
import { asNodeId, createScene, inferredNodeProperties, inferredNodeRouting } from '@weasel-js/core';
import { ActionsProvider } from '@weasel-js/routing/react';
import { rectPath } from '@weasel-js/geom';
import { SelectionPanel } from '@weasel-js/ui-canvas/components/inspector/SelectionPanel';
import { WD_RENDERERS } from '../paintRenderers';
import { renderWithIcons } from '../testIcons';

/** Draw's panel as the sidebar mounts it: the kit's schema, draw's paint
 *  renderers, and every value read from the node rather than stubbed. */
function fillKindBar(fill: unknown) {
  const scene = createScene<Record<string, unknown>, 'default', { x: number; y: number; width: number; height: number }>({
    systemLayers: [{ id: 'default' }],
  });
  scene.add({
    id: asNodeId('n'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 10, height: 10 },
    data: { path: rectPath(0, 0, 10, 10), ...(fill === undefined ? {} : { fill }) },
  });
  const selection = { current: ['n'] };
  renderWithIcons(
    <ActionsProvider>
      <SelectionPanel
        scene={scene as never}
        selection={selection as never}
        properties={inferredNodeProperties}
        routing={inferredNodeRouting}
        renderers={WD_RENDERERS}
      />
    </ActionsProvider>,
  );
  return screen.getAllByRole('radiogroup', { name: 'Paint kind' })[0]!;
}

describe("WeaselDraw's fill row", () => {
  it.each([
    ['absent', undefined],
    ['null', null],
    ['a record with no paint', {}],
  ])('shows None for a fill that is %s', (_label, fill) => {
    const bar = fillKindBar(fill);
    expect(within(bar).getByRole('radio', { name: 'None' })).toBeChecked();
    expect(within(bar).getByRole('radio', { name: 'Solid' })).not.toBeChecked();
  });

  it('shows the paint a fill holds', () => {
    const bar = fillKindBar({ paint: solid('#ff0000') });
    expect(within(bar).getByRole('radio', { name: 'Solid' })).toBeChecked();
  });
});

describe("WeaselDraw's paint rows over inheriting nodes", () => {
  type Data = Record<string, unknown>;
  const RED = { paint: solid('#ff0000') };
  const RED_STROKE = { paint: solid('#ff0000'), width: 2 };
  const pose = { x: 0, y: 0, width: 10, height: 10 };

  function panel(group: Data, ...children: Data[]) {
    const scene = createScene<Data, 'default', typeof pose>({ systemLayers: [{ id: 'default' }] });
    scene.add({ id: asNodeId('g'), kind: 'group', layer: 'default', pose, data: group });
    children.forEach((data, i) => scene.add({
      id: asNodeId(`n${i}`), parent: asNodeId('g'), kind: 'mark', layer: 'default', pose,
      data: { path: rectPath(0, 0, 10, 10), ...data },
    }));
    return (ids: string[]) => {
      renderWithIcons(
        <ActionsProvider>
          <SelectionPanel
            scene={scene as never}
            selection={{ current: ids } as never}
            properties={inferredNodeProperties}
            routing={inferredNodeRouting}
            renderers={WD_RENDERERS}
          />
        </ActionsProvider>,
      );
      return scene;
    };
  }

  const bars = () => screen.getAllByRole('radiogroup', { name: 'Paint kind' });

  it.each([['fill', 0, RED], ['stroke', 1, RED_STROKE]] as const)(
    'lights Inherit for a %s inheriting from a group that holds one',
    (field, bar, held) => {
      panel({ fill: RED, stroke: held }, { [field]: INHERIT })(['n0']);
      expect(within(bars()[bar]!).getByRole('radio', { name: 'Inherit' })).toBeChecked();
    },
  );

  it.each([['fill', 0, RED], ['stroke', 1, RED_STROKE]] as const)(
    'reads Mixed, not None, for a %s inheriting beside one with no paint',
    (field, bar, held) => {
      panel({ fill: RED, stroke: held }, { [field]: INHERIT }, {})(['n0', 'n1']);
      for (const radio of within(bars()[bar]!).getAllByRole('radio')) expect(radio).not.toBeChecked();
    },
  );

  it.each([['fill', 0, RED], ['stroke', 1, RED_STROKE]] as const)(
    'writes inherit as the whole %s when Inherit is chosen',
    (field, bar, held) => {
      const scene = panel({ fill: RED, stroke: held }, { fill: { paint: solid('#0000ff') }, stroke: { paint: solid('#0000ff'), width: 1 } })(['n0']);
      fireEvent.click(within(bars()[bar]!).getByRole('radio', { name: 'Inherit' }));
      expect(scene.get(asNodeId('n0'))?.data[field]).toBe(INHERIT);
    },
  );
});
