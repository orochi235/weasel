import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { icons as coreIcons } from '@weasel-js/core/icons';
import { icons as shapeIcons } from '@weasel-js/icons/shapes';
import { icons as paintKindIcons } from '@weasel-js/paint-kinds/icons';
import { IconRegistryProvider } from '@weasel-js/icons/react';
import { Icon } from './Icon';
import { isFillable } from './Icon';
import { ICON_GROUPS, MARK_GROUP, icon, type UiIconName } from '../../icons.gen';
import { icons as uiIcons } from '../../icons.table';
import { renderWithIcons } from '../../testing/withIcons';

const NAMES = Object.keys(uiIcons.icons) as UiIconName[];
const body = (name: string) => uiIcons.icons[name]!.body;
/** `name`'s body as the DOM serializes it once parsed. */
const parsed = (name: string) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.innerHTML = body(name);
  return svg.innerHTML;
};
const MARKS = ICON_GROUPS.find((g) => g.label === 'Marks')!.names;
const draw = renderWithIcons;

describe('icon set', () => {
  it('renders every glyph with drawable content', () => {
    for (const name of NAMES) {
      const { container, unmount } = draw(<Icon name={icon(name)} />);
      const svg = container.querySelector('svg');
      expect(svg, name).not.toBeNull();
      expect(svg?.getAttribute('viewBox')).toBe('0 0 20 20');
      expect(svg?.innerHTML, name).toBe(parsed(name));
      expect(svg?.children.length, name).toBeGreaterThan(0);
      unmount();
    }
  });

  it('hides unlabeled glyphs from assistive tech and names labeled ones', () => {
    const { container: bare } = draw(<Icon name={icon('close')} />);
    expect(bare.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');

    const { container: named } = draw(<Icon name={icon('close')} aria-label="Close trial" />);
    const svg = named.querySelector('svg');
    expect(svg?.getAttribute('aria-hidden')).toBeNull();
    expect(svg?.getAttribute('aria-label')).toBe('Close trial');
  });

  it('draws the placeholder for a name no registry in scope holds, and says so', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(<Icon name={icon('close')} />);
    expect(container.querySelector('svg circle')).not.toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no icon "ui:close" is registered'));
    warn.mockRestore();
  });

  // Guards the emitter bug that fused `d="…"` to a following attribute.
  it('keeps every path element well formed', () => {
    for (const name of NAMES) {
      expect(body(name), name).not.toMatch(/"[a-z-]+=/);
    }
  });

  it('files every glyph under exactly one group', () => {
    const grouped = ICON_GROUPS.flatMap((g) => g.names);
    expect([...grouped].sort()).toEqual([...NAMES].sort());
  });

  it('calls a glyph fillable only when it encloses a region', () => {
    expect(isFillable(shapeIcons.icons.hexagon)).toBe(true);
    expect(isFillable(uiIcons.icons.curveTangent)).toBe(false);
    expect(isFillable(undefined)).toBe(false);
  });

  it('draws the shade behind the stroke, and only when asked', () => {
    const { container: plain, unmount } = draw(<Icon name={icon('shape:hexagon')} />);
    expect(plain.querySelectorAll('path')).toHaveLength(1);
    unmount();

    const { container } = draw(<Icon name={icon('shape:hexagon')} filled />);
    const paths = container.querySelectorAll('path');
    expect(paths).toHaveLength(2);
    expect(paths[0]?.getAttribute('fill')).toBe('currentColor');
    expect(paths[0]?.getAttribute('stroke')).toBe('none');
    expect(paths[0]?.parentElement?.getAttribute('fill-opacity')).toBe('0.16');
    expect(container.querySelector('svg')?.getAttribute('fill-opacity')).toBeNull();
  });

  it('keeps the tint off a solid part of the glyph\'s own body', () => {
    const table = {
      namespace: 'tinted',
      owner: 'test',
      icons: {
        ring: {
          group: 'test',
          tags: [],
          body: '<circle cx="10" cy="10" r="7"/><circle class="dot" cx="10" cy="10" r="2" fill="currentColor" stroke="none"/>',
          fill: '<circle class="shade" cx="10" cy="10" r="7" fill="currentColor" stroke="none"/>',
        },
      },
    };
    const { container } = render(
      <IconRegistryProvider icons={table}><Icon name={'tinted:ring' as never} filled fillOpacity={0} /></IconRegistryProvider>,
    );
    expect(container.querySelector('.shade')?.closest('[fill-opacity]')?.getAttribute('fill-opacity')).toBe('0');
    expect(container.querySelector('.dot')?.closest('[fill-opacity]')).toBeNull();
  });

  // A curve with poles or an unbounded branch encloses nothing, so `filled` has to
  // be a no-op on it rather than an error — a caller sets it across a whole set.
  it('ignores filled on a glyph with no enclosed region', () => {
    expect(isFillable(uiIcons.icons.curveTangent)).toBe(false);
    const { container } = draw(<Icon name={icon('curveTangent')} filled />);
    expect(container.querySelector('svg')?.getAttribute('fill-opacity')).toBeNull();
  });

  // A browser synthesizes `click` only if the node pointerdown hit is still in the
  // document at pointerup. Rebuilding the glyph on a re-render during the press
  // removes it, so the button the icon sits in never gets the click.
  it('keeps its drawn nodes across a re-render', () => {
    const { container, rerender } = draw(<Icon name={icon('export')} size={16} />);
    const first = container.querySelector('svg')?.firstElementChild;
    expect(first).not.toBeNull();
    rerender(<Icon name={icon('export')} size={16} className="pressed" />);
    expect(container.querySelector('svg')?.firstElementChild).toBe(first);
  });

  it('marks the glyphs whose corners must stay points', () => {
    expect(shapeIcons.icons.pentagram!.body).toContain('stroke-linejoin="miter"');
    expect(shapeIcons.icons.trapezoidSide!.body).toContain('stroke-linejoin="miter"');
    expect(shapeIcons.icons.circle!.body).not.toContain('stroke-linejoin');
    // A waveform's acute corners grow spikes under miter, so they stay round.
    expect(body('arcZigzag')).not.toContain('stroke-linejoin');
  });
});

describe('a marked glyph', () => {
  it('files the marks under MARK_GROUP', () => {
    expect(ICON_GROUPS.find((g) => g.label === MARK_GROUP)?.names).toContain('markAdd');
  });

  it('takes the mark from a spec, and a mark prop over it', () => {
    const markD = (el: HTMLElement) => el.querySelector('svg > g:last-child path')?.getAttribute('d');
    const spec = { name: icon('formPage'), mark: icon('markAdd') };
    expect(markD(draw(<Icon name={spec} />).container)).toBe(body('markAdd').match(/d="([^"]+)"/)?.[1]);
    expect(markD(draw(<Icon name={spec} mark={icon('markRemove')} />).container)).toBe(body('markRemove').match(/d="([^"]+)"/)?.[1]);
  });

  it('draws the mark after the glyph, scaled into the corner at the glyph\'s own stroke weight', () => {
    const { container } = draw(<Icon name={icon('formPage')} mark={icon('markAdd')} />);
    const [glyph, mark] = [...container.querySelectorAll('svg > g')];
    expect(glyph?.querySelector('rect')).not.toBeNull();
    expect(mark?.querySelector('path')?.getAttribute('d')).toBe(body('markAdd').match(/d="([^"]+)"/)?.[1]);
    expect(mark?.getAttribute('transform')).toBe('translate(10.5 10.5) scale(0.5)');
    // 1.5 on the frame, once the group's scale has been applied to it.
    expect(Number(mark?.getAttribute('stroke-width')) * 0.5).toBeCloseTo(1.5);
  });

  it('clears the glyph from around the mark with a mask of its own', () => {
    const { container } = draw(<><Icon name={icon('formPage')} mark={icon('markAdd')} /><Icon name={icon('formTab')} mark={icon('markAdd')} /></>);
    const ids = [...container.querySelectorAll('svg')].map((svg) => {
      const id = svg.querySelector('mask')?.id;
      expect(svg.querySelector(':scope > g')?.getAttribute('mask')).toBe(`url(#${id})`);
      return id;
    });
    expect(new Set(ids).size).toBe(2);
  });

  it('cuts the mask from the hull of the mark, filled and stroked by the band', () => {
    const { container } = draw(<Icon name={icon('formPage')} mark={icon('markReset')} />);
    const cut = container.querySelector('mask > g');
    expect(cut?.getAttribute('transform')).toBe('translate(10.5 10.5) scale(0.5)');
    expect(cut?.getAttribute('fill')).toBe('currentColor');
    expect(cut?.getAttribute('color')).toBe('#000');
    // The arc and its solid head are one hull, the head's tip on it and the arc's stroke grown into it.
    const paths = [...(cut?.querySelectorAll('path') ?? [])];
    expect(paths).toHaveLength(1);
    expect(paths[0]?.getAttribute('d')).toMatch(/^M[^Z]+Z$/);
    // The hull already holds the mark's stroke; its own stroke is the band, 1.5 on each side on the frame, and a
    // hair more for the chords its round joins are drawn in.
    expect(Number(paths[0]?.getAttribute('stroke-width')) * 0.5).toBeCloseTo(3, 1);
  });

  it('keeps the shade\'s tint off the mark and the mask', () => {
    const { container } = draw(<Icon name={icon('shape:hexagon')} filled mark={icon('markDot')} />);
    expect(container.querySelector('svg')?.getAttribute('fill-opacity')).toBeNull();
    expect(container.querySelector('mask')?.closest('[fill-opacity]')).toBeNull();
    expect(container.querySelector('svg > g[mask] > g')?.getAttribute('fill-opacity')).toBe('0.16');
  });

  it('keeps its drawn nodes across a re-render', () => {
    const { container, rerender } = draw(<Icon name={icon('formPage')} mark={icon('markAdd')} />);
    const first = container.querySelector('svg')?.firstElementChild;
    rerender(<Icon name={icon('formPage')} mark={icon('markAdd')} className="pressed" />);
    expect(container.querySelector('svg')?.firstElementChild).toBe(first);
  });

  it('takes the Marks family, none of which sets a stroke width the slot would scale down', () => {
    expect(MARKS.length).toBeGreaterThan(0);
    for (const name of MARKS) expect(body(name), name).not.toContain('stroke-width');
  });
});

describe('the check glyph', () => {
  it('draws as one open stroke, in the State family', () => {
    const { container } = draw(<Icon name={icon('check')} aria-label="Handled" />);
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('aria-label')).toBe('Handled');
    expect(svg?.querySelector('path')?.getAttribute('d')).toBe(body('check').match(/d="([^"]+)"/)?.[1]);
    expect(body('check')).toMatch(/^<path d="M[^"Zz]+"\/>$/);
    expect(ICON_GROUPS.find((g) => g.names.includes('check'))?.label).toBe('State');
  });
});

// Drawn in ui's definitions once, now core's to name on its actions, tools and leaves.
describe('core-owned glyphs', () => {
  it.each(['undo', 'redo', 'delete', 'bold', 'capButt', 'textAlignLeft'])('%s is core\'s, not ui\'s', (name) => {
    expect(coreIcons.icons[name]).toBeDefined();
    expect(uiIcons.icons[name]).toBeUndefined();
  });

  it("draws the solid paint glyph in paint-kinds, not ui", () => {
    expect(paintKindIcons.icons.solid).toBeDefined();
    expect(uiIcons.icons.paintSolid).toBeUndefined();
  });
});
