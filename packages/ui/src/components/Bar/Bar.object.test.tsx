import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { renderWithIcons } from '../../testing/withIcons';
import { PrefsBar } from '../PrefsBar/PrefsBar';

afterEach(cleanup);

const num = (name: string): PrefLeaf => ({ kind: 'number', name, description: '', default: 0 }) as PrefLeaf;

const schema: PrefGroup = {
  name: 'Shape',
  as: 'bar',
  children: {
    on: { kind: 'boolean', name: 'On', description: '', default: false, control: 'toggle' } as PrefLeaf,
    pose: {
      kind: 'object', name: 'Pose', description: '', default: { x: 0, y: 0 },
      children: {
        x: num('X'),
        y: num('Y'),
        go: { kind: 'action', name: 'Go', description: '', default: undefined, run: () => {}, activeIf: { path: 'on' } } as PrefLeaf,
      },
    } as PrefLeaf,
  },
};

describe('PrefsBar object leaf', () => {
  it('writes one field of an object mixed across targets at its own path, keeping each target\'s others', () => {
    const onChange = vi.fn();
    renderWithIcons(<PrefsBar schema={schema} values={{ pose: { x: 1, y: 2 } }} mixed={new Set(['pose'])} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pose' }));
    const x = screen.getByRole('spinbutton', { name: 'X' });
    fireEvent.change(x, { target: { value: '5' } });
    fireEvent.blur(x);
    expect(onChange).toHaveBeenCalledWith('pose.x', 5);
    expect(onChange.mock.calls.some(([path]) => path === 'pose')).toBe(false);
  });

  it('draws an action field pressed while its activeIf holds', () => {
    renderWithIcons(<PrefsBar schema={schema} values={{ on: true, pose: { x: 1, y: 2 } }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pose' }));
    expect(screen.getByRole('button', { name: 'Go' })).toHaveAttribute('aria-pressed', 'true');
  });
});
