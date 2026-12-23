import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';
import { PrefsForm, type PrefsFormProps } from './PrefsForm';

afterEach(cleanup);

const flag = (name: string, more: Partial<PrefLeaf> = {}): PrefLeaf =>
  ({ kind: 'boolean', name, description: '', default: false, ...more }) as PrefLeaf;

const form = (children: PrefGroup['children'], more: Partial<PrefsFormProps> = {}) =>
  renderWithIcons(<PrefsForm layout="list" schema={{ name: 'Root', children }} values={{}} onChange={() => {}} {...more} />);

describe('a bar in a form', () => {
  it('draws a hidden leaf where the form reveals them', () => {
    const tools: PrefGroup = { name: 'Tools', as: 'bar', children: { a: flag('Shown'), b: flag('Debug', { hidden: true }) } };
    const { unmount } = form({ tools });
    expect(screen.queryAllByLabelText('Debug')).toEqual([]);
    unmount();
    form({ tools }, { showHidden: true });
    expect(screen.queryAllByLabelText('Debug')).not.toEqual([]);
  });
});
