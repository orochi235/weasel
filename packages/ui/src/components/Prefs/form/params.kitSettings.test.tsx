import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { asNodeId } from '@weasel-js/core';
import { pref } from '@weasel-js/prefs';
import { KitSettingsProvider, type KitSettingsOverrides } from '@weasel-js/react';
import { PrefsBar } from '../../PrefsBar/PrefsBar';
import { SelectionPanel } from '@weasel-js/ui-canvas/components/inspector/SelectionPanel';
import { makeScene, properties, routing, selectionOf, type Data } from '@weasel-js/ui-canvas/testing/rectScene';
import { PARAMS_SETTLES, PARAMS_TEXT_WAIT_MS } from './commitPolicy';
import { PrefControl } from '../leafDrawing/PrefControl';
import { PrefsForm } from './PrefsForm';
import { useParamsPolicy } from './useParamsPolicy';

afterEach(cleanup);

const under = (settings: KitSettingsOverrides | undefined, node: ReactNode) =>
  settings === undefined ? node : <KitSettingsProvider value={settings}>{node}</KitSettingsProvider>;

const schema = pref.group('Doc', { title: pref.string('Title', '') });

describe('useParamsPolicy', () => {
  it('answers the constants with no provider, and a provider leaf over each', () => {
    const read = (settings?: KitSettingsOverrides) =>
      renderHook(() => useParamsPolicy('lab'), { wrapper: ({ children }) => under(settings, children) }).result.current;
    expect(read()).toEqual({ textWaitMs: PARAMS_TEXT_WAIT_MS.lab, settles: PARAMS_SETTLES.lab });
    expect(read({ params: { lab: { textWaitMs: 400, settles: { slider: true } } } })).toEqual({
      textWaitMs: 400,
      settles: { ...PARAMS_SETTLES.lab, slider: true },
    });
  });
});

describe('params.form.settles', () => {
  // A form settles typed text; told not to, it writes it as typed.
  const typed = (settings: KitSettingsOverrides | undefined) => {
    const onChange = vi.fn();
    render(under(settings, <PrefsForm schema={schema} values={{}} onChange={onChange} />));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Hi' } });
    return onChange.mock.calls.length;
  };

  it('settles text with no provider, and writes it as typed under one', () => {
    expect(typed(undefined)).toBe(0);
    cleanup();
    expect(typed({ params: { form: { settles: { string: false } } } })).toBe(1);
  });

  it("reaches PrefControl's leaf too", () => {
    const onChange = vi.fn();
    render(under({ params: { form: { settles: { string: false } } } }, (
      <PrefControl pref={{ ...schema.children.title, name: 'Title' }} value="" onChange={onChange} />
    )));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Hi' } });
    expect(onChange).toHaveBeenCalledWith('Hi');
  });
});

describe('params.panel.settles', () => {
  // A panel settles text; told not to, it drafts each change into the scene.
  const labelAfterTyping = (settings: KitSettingsOverrides | undefined) => {
    const scene = makeScene();
    render(under(settings, <SelectionPanel scene={scene} selection={selectionOf(['a'])} properties={properties} routing={routing} />));
    const label = screen.getByLabelText('Label');
    act(() => label.focus());
    fireEvent.change(label, { target: { value: 'world' } });
    return (scene.get(asNodeId('a')) as { data: Data }).data.label;
  };

  it('settles text with no provider, and drafts it as typed under one', () => {
    expect(labelAfterTyping(undefined)).toBe('hello');
    cleanup();
    expect(labelAfterTyping({ params: { panel: { settles: { string: false } } } })).toBe('world');
  });
});

describe('params.<surface>.textWaitMs', () => {
  // Live text waits the setting's ms for the next keystroke, then writes once; settling the edit sends it early.
  const live = (surface: 'form' | 'panel', textWaitMs: number): KitSettingsOverrides =>
    ({ params: { [surface]: { textWaitMs, settles: { string: false } } } }) as KitSettingsOverrides;

  const typeTwice = (field: HTMLElement): void => {
    fireEvent.change(field, { target: { value: 'H' } });
    fireEvent.change(field, { target: { value: 'Hi' } });
  };

  const waits = (writes: () => unknown[][], field: () => HTMLElement): void => {
    typeTwice(field());
    expect(writes()).toEqual([]);
    act(() => vi.advanceTimersByTime(99));
    expect(writes()).toEqual([]);
    act(() => vi.advanceTimersByTime(1));
    expect(writes()).toEqual([['Hi']]);
  };

  afterEach(() => vi.useRealTimers());

  it('makes a PrefsForm wait, and sends the waiting text on blur', () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    render(under(live('form', 100), <PrefsForm schema={schema} values={{}} onChange={onChange} />));
    waits(() => onChange.mock.calls.map(([, v]) => [v]), () => screen.getByLabelText('Title'));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Hey' } });
    fireEvent.blur(screen.getByLabelText('Title'));
    // The blur sends the waiting text as a preview, then commits the edit with the same text.
    expect(onChange.mock.calls.map(([, v]) => v)).toEqual(['Hi', 'Hey', 'Hey']);
  });

  it('uses the same wait for a plain string list entry', () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const list = pref.group('Doc', {
      titles: { kind: 'list', name: 'Titles', description: '', default: [''], item: pref.string('Title', '') },
    });
    render(under(live('form', 100), <PrefsForm schema={list} onChange={onChange} />));
    const entry = screen.getByRole('textbox', { name: 'Title 1' });
    fireEvent.focus(entry);
    waits(() => onChange.mock.calls.map(([, v]) => v), () => entry);
  });

  it("makes PrefControl's leaf wait", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    render(under(live('form', 100), (
      <PrefControl pref={{ ...schema.children.title, name: 'Title' }} value="" onChange={onChange} />
    )));
    waits(() => onChange.mock.calls, () => screen.getByRole('textbox'));
  });

  it('makes a SelectionPanel wait before it drafts into the scene', () => {
    vi.useFakeTimers();
    const scene = makeScene();
    render(under(live('panel', 100), (
      <SelectionPanel scene={scene} selection={selectionOf(['a'])} properties={properties} routing={routing} />
    )));
    const label = (): string | undefined => (scene.get(asNodeId('a')) as { data: Data }).data.label;
    const field = screen.getByLabelText('Label');
    act(() => field.focus());
    typeTwice(field);
    expect(label()).toBe('hello');
    act(() => vi.advanceTimersByTime(100));
    expect(label()).toBe('Hi');
  });

  it('makes a Bar wait', () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const bar = pref.group('Doc', { title: pref.string('Title', '') });
    render(under(live('panel', 100), <PrefsBar schema={{ ...bar, as: 'bar' }} onChange={onChange} />));
    waits(() => onChange.mock.calls.map(([, v]) => [v]), () => screen.getByLabelText('Title'));
  });

  it('writes every keystroke at the default wait', () => {
    const onChange = vi.fn();
    render(under({ params: { form: { settles: { string: false } } } }, <PrefsForm schema={schema} values={{}} onChange={onChange} />));
    typeTwice(screen.getByLabelText('Title'));
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
