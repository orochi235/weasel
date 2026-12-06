import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import { pref, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs';
import { renderWithIcons } from '../../testing/withIcons';
import { PrefsBar } from '../PrefsBar/PrefsBar';

afterEach(cleanup);

const schema: PrefGroup = pref.group('Text', {
  size: pref.number('Size', 12),
  bold: { ...pref.boolean('Bold', true), control: 'toggle' },
  kern: { ...pref.number('Kern', 0), enableIf: { path: 'bold' } },
}, { as: 'bar' });

const spin = (name: string) => screen.getByRole('spinbutton', { name }) as HTMLInputElement;
const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

describe('Bar defaults', () => {
  it('shows a leaf its values lack at its default, as a params surface does', () => {
    renderWithIcons(<PrefsBar schema={schema} values={{}} />);
    expect(spin('Size').value).toBe('12');
    expect(pressed('Bold')).toBe('true');
  });

  it('reads an unset path at its default for a condition', () => {
    renderWithIcons(<PrefsBar schema={schema} values={{}} />);
    expect(spin('Kern').disabled).toBe(false);
  });

  it('shows the default of a leaf keyed like an Object.prototype member', () => {
    const own: PrefGroup = pref.group('Own', { constructor: pref.number('Ctor', 7) }, { as: 'bar' });
    renderWithIcons(<PrefsBar schema={own} values={{}} />);
    expect(spin('Ctor').value).toBe('7');
  });

  it('hands a cell a source reading every leaf of the bar at its default, the cell\'s own and its siblings\'', () => {
    const seen: unknown[] = [];
    renderWithIcons(
      <PrefsBar
        schema={schema}
        values={{ size: 20 }}
        renderers={{ kern: (ctx) => { seen.push(ctx.source.valueAt('kern').value, ctx.source.valueAt('size').value, ctx.source.valueAt('bold').value); return null; } }}
      />,
    );
    expect(seen.slice(0, 3)).toEqual([0, 20, true]);
  });

  it('shows a held value over the default', () => {
    renderWithIcons(<PrefsBar schema={schema} values={{ size: 20, bold: false }} />);
    expect(spin('Size').value).toBe('20');
    expect(pressed('Bold')).toBe('false');
    expect(spin('Kern').disabled).toBe(true);
  });

  it('shows the value a condition reads where it sits inside an entry above the path', () => {
    const over: PrefGroup = pref.group('Shape', { pose: pref.group('Pose', { x: pref.number('X', 5) }) });
    const bar: PrefGroup = {
      name: 'Tools', as: 'bar',
      children: { x: { kind: 'alias', name: '', description: '', default: undefined, of: 'pose.x' } as PrefLeaf },
    };
    renderWithIcons(<PrefsBar schema={bar} over={over} values={{ pose: { x: 20 } }} />);
    expect(spin('X').value).toBe('20');
  });

  it('reads a null its leaf shows at the default at that default for a condition too', () => {
    renderWithIcons(<PrefsBar schema={schema} values={{ bold: null }} />);
    expect(pressed('Bold')).toBe('true');
    expect(spin('Kern').disabled).toBe(false);
  });
});
