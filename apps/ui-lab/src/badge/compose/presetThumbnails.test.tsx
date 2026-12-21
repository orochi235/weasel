import { cleanup, render } from '@testing-library/react';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { composeConfig, composedBadgeProps, composedShapeProps } from './composeConfig';
import { LAB_PRESETS, presetShape } from './presets';
import { PresetsPanel } from './PresetsPanel';

const drawn = vi.hoisted(() => [] as Record<string, unknown>[]);

vi.mock('@weasel-js/ui/components/Badge', async (importOriginal) => {
  const real = await importOriginal<typeof import('@weasel-js/ui/components/Badge')>();
  return {
    ...real,
    Badge: (props: Record<string, unknown>) => {
      drawn.push(props);
      return null;
    },
  };
});

afterEach(() => {
  cleanup();
  drawn.length = 0;
});

describe("the presets panel's thumbnails", () => {
  it('draw the shape a press loads, at the lab defaults the preset leaves out', () => {
    render(<PresetsPanel config={composeConfig.defaults()} setConfig={() => {}} />, { wrapper: withIcons });
    expect(drawn).toHaveLength(LAB_PRESETS.length);
    LAB_PRESETS.forEach((preset, i) => {
      const loaded = composedShapeProps(presetShape(preset));
      expect(drawn[i], preset.name).toMatchObject({ base: loaded.base, baseParams: loaded.baseParams, effects: loaded.effects });
    });
    const pill = drawn[LAB_PRESETS.findIndex((p) => p.name === 'pill')]!;
    expect(pill.baseParams).toMatchObject({ erosion: 1, eccentricity: 1, pinch: 0 });
  });

  it("draw the stage's padding and label type, as loading the preset shows them", () => {
    const defaults = composeConfig.defaults();
    const config = {
      ...defaults,
      type: { ...defaults.type, italic: true },
      padding: { ...defaults.padding, linkX: false, left: 40 },
    };
    render(<PresetsPanel config={config} setConfig={() => {}} />, { wrapper: withIcons });
    LAB_PRESETS.forEach((preset, i) => {
      const { children, ...props } = composedBadgeProps({ ...config, shape: presetShape(preset) });
      expect(drawn[i], preset.name).toMatchObject(props);
      expect((drawn[i]!.children as typeof children).props).toEqual(children.props);
    });
    expect(drawn[0]!.padding).toBe('1px 6px 1px 40px');
  });
});
