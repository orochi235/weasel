import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs';
import { PrefsForm } from './PrefsForm';
import { prefListTexts } from '../entries/ListLeaf';

afterEach(cleanup);

const tags = { kind: 'list', name: 'Tags', description: '', default: [], item: { kind: 'string', name: 'Tag', description: '', default: 'untitled' } } as const;
const SCHEMA: PrefGroup = { name: '', children: { tags } };

describe('a text list', () => {
  it('starts a new entry as the item default', () => {
    const onChange = vi.fn();
    render(<PrefsForm schema={SCHEMA} values={{ tags: ['a'] }} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(onChange).toHaveBeenLastCalledWith('tags', ['a', 'untitled']);
  });

  const listOf = (item: object, list: object = {}): PrefGroup =>
    ({ name: '', children: { tags: { ...tags, ...list, item: { ...tags.item, ...item } } } });

  it.each([['fields', {}], ['chips', { control: 'tokens' }]])('holds typed text to its item\'s limit in %s, under the item\'s placeholder', async (_, list) => {
    const onChange = vi.fn();
    render(<PrefsForm schema={listOf({ maxLength: 4, placeholder: 'tag' }, list)} values={{ tags: [''] }} onChange={onChange} />);
    const field = screen.getByPlaceholderText('tag');
    await userEvent.setup().type(field, 'abcde{Enter}');
    expect(onChange.mock.calls.at(-1)![1]).toContain('abcd');
  });

  it('fixes the text of a readout item\'s entries, and still adds and removes them', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<PrefsForm schema={listOf({ readout: true })} values={{ tags: ['en'] }} onChange={onChange} />);
    const field = screen.getByRole('textbox', { name: 'Tag 1' });
    expect(field).toHaveAttribute('readonly');
    expect(field).toBeEnabled();
    await user.type(field, 'x');
    await user.tab();
    expect(onChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(onChange).toHaveBeenLastCalledWith('tags', ['en', 'untitled']);
    await user.click(screen.getByRole('button', { name: 'Remove Tag 1' }));
    expect(onChange).toHaveBeenLastCalledWith('tags', []);
  });

  it('opens no editor on a readout item\'s chip', () => {
    render(<PrefsForm schema={listOf({ readout: true }, { control: 'tokens' })} values={{ tags: ['en'] }} onChange={() => {}} />);
    expect(screen.queryByRole('button', { name: 'en' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove en' })).toBeEnabled();
  });

  it('reads an entry past its item\'s limit cut to it', () => {
    expect(prefListTexts(['abcdef'], { ...tags, item: { ...tags.item, maxLength: 4 } })).toEqual(['abcd']);
  });

  it('reads an entry holding nothing as the item default', () => {
    expect(prefListTexts(['a', undefined, null, 3], tags)).toEqual(['a', 'untitled', 'untitled', 'untitled']);
  });
});
