import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { namedPrefType, type PrefBoolean, type PrefNumber } from '@weasel-js/prefs';
import { KitSettingsProvider } from '@weasel-js/react';
import { benchKinds, type CustomKinds } from '@weasel-js/prefs/edit';
import type { LeafRenderer } from '@weasel-js/ui';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { isApplePlatform } from '@weasel-js/gestures';
import { KindEditor } from './KindEditor';
import { SAMPLE_ERROR, type BenchSurfaceContext } from './Surfaces';

const MOD = isApplePlatform() ? { metaKey: true } : { ctrlKey: true };

afterEach(cleanup);

const card = (title: string) => within(screen.getByRole('region', { name: title }));
const kinds = (run: string) => within(screen.getByRole('listbox', { name: run }));
const settle = (el: HTMLElement, value: string): void => {
  fireEvent.change(el, { target: { value } });
  fireEvent.blur(el);
};

describe('KindEditor', () => {
  it('draws the sample on every surface, sharing one value', () => {
    renderWithIcons(<KindEditor startOn="string" />);
    settle(card('Preferences form').getByRole('textbox', { name: 'Sample string' }), 'hello');
    expect(card('Bar').getByRole('textbox', { name: 'Sample string' })).toHaveValue('hello');
    expect(card('Node properties').getByRole('textbox', { name: 'Sample string' })).toHaveValue('hello');
  });

  it('publishes each committed inspector edit while the bench coalesces undo', () => {
    renderWithIcons(<KindEditor startOn="string" />);
    const panel = card('Node properties').getByRole('textbox', { name: 'Sample string' });
    const bar = card('Bar').getByRole('textbox', { name: 'Sample string' });
    for (const value of ['one', 'two', 'three']) {
      settle(panel, value);
      expect(bar).toHaveValue(value);
    }
  });

  it('keeps redo after synchronizing the inspector with undo', () => {
    renderWithIcons(<KindEditor startOn="string" />);
    const input = card('Preferences form').getByRole('textbox', { name: 'Sample string' });
    settle(input, 'hello');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(input).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect(input).toHaveValue('hello');
  });

  it('starts a picked kind over at its default, and undoes back to the last one', () => {
    renderWithIcons(<KindEditor startOn="string" />);
    settle(card('Preferences form').getByRole('textbox', { name: 'Sample string' }), 'hello');
    fireEvent.click(kinds('Built in').getByText('boolean'));
    expect(card('Preferences form').getByRole('checkbox', { name: 'Sample boolean' })).not.toBeChecked();
    fireEvent.keyDown(screen.getByRole('group', { name: 'Kind tools' }), { key: 'z', ...MOD });
    expect(card('Preferences form').getByRole('textbox', { name: 'Sample string' })).toHaveValue('hello');
  });

  it('holds every surface in the states picked', () => {
    renderWithIcons(<KindEditor startOn="string" />);
    const states = within(screen.getByRole('group', { name: 'Kind tools' }));
    fireEvent.click(states.getByText('Disabled'));
    expect(card('Bar').getByRole('textbox', { name: 'Sample string' })).toBeDisabled();
    fireEvent.click(states.getByText('Error'));
    expect(card('Preferences form').getByText(SAMPLE_ERROR)).toBeInTheDocument();
  });

  it('draws a host kind with the host renderer and edits its attributes', () => {
    const custom: CustomKinds = { stars: { default: { kind: 'number', name: 'Default', description: '', default: 3 } } };
    const stars: LeafRenderer = ({ value }) => <output aria-label="Stars">{'★'.repeat(Number(value))}</output>;
    renderWithIcons(<KindEditor kinds={custom} renderers={{ stars }} startOn="stars" />);
    expect(card('Preferences form').getByRole('status', { name: 'Stars' })).toHaveTextContent('★★★');
    settle(within(screen.getByRole('region', { name: 'Attributes' })).getByRole('spinbutton', { name: 'Default' }), '5');
    expect(card('Bar').getByRole('status', { name: 'Stars' })).toHaveTextContent('★★★★★');
  });

  it('shows a value the edited attributes still allow, and the first one again once they do', () => {
    renderWithIcons(<KindEditor startOn="number" />);
    const attribute = (name: string) => within(screen.getByRole('region', { name: 'Attributes' })).getByRole('textbox', { name });
    const shown = (title: string) => card(title).getByRole('spinbutton', { name: 'Sample number' });
    settle(shown('Preferences form'), '8');
    settle(attribute('Max'), '5');
    for (const title of ['Preferences form', 'Node properties', 'Bar']) expect(shown(title)).toHaveValue('5');
    settle(attribute('Max'), '10');
    expect(shown('Bar')).toHaveValue('8');
  });

  it('keeps a cleared sample empty until reset', () => {
    const Size = namedPrefType('Size', { kind: 'number', name: 'Size', description: '', default: 8, clearable: true } as PrefNumber);
    const draw = ({ setValue }: BenchSurfaceContext) => <button onClick={() => setValue(undefined)}>Clear sample</button>;
    renderWithIcons(<KindEditor types={[Size]} startOn={benchKinds({}, [Size]).types[0]!.value}
      surfaces={[{ id: 'clear', title: 'Clear control', draw }]} />);
    const field = () => card('Preferences form').getByRole('spinbutton', { name: 'Size' });
    expect(field()).toHaveValue('8');
    fireEvent.click(screen.getByRole('button', { name: 'Clear sample' }));
    expect(field()).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Reset value' }));
    expect(field()).toHaveValue('8');
  });

  it('repairs the default sample when the number bounds change', () => {
    renderWithIcons(<KindEditor />);
    settle(within(screen.getByRole('region', { name: 'Attributes' })).getByRole('textbox', { name: 'Min' }), '5');
    expect(card('Bar').getByRole('spinbutton', { name: 'Sample number' })).toHaveValue('5');
  });

  it('keeps newer holds when a delayed surface edit arrives and drops writes while held', () => {
    let write: BenchSurfaceContext['setValue'] | undefined;
    const draw = ({ value, setValue }: BenchSurfaceContext) => {
      write ??= setValue;
      return <output>{String(value)}</output>;
    };
    renderWithIcons(<KindEditor surfaces={[{ id: 'native', title: 'Native control', draw }]} />);
    const states = within(screen.getByRole('group', { name: 'Kind tools' }));
    fireEvent.click(states.getByText('Error'));
    act(() => write?.(3));
    expect(card('Native control').getByRole('status')).toHaveTextContent('3');
    expect(card('Preferences form').getByText(SAMPLE_ERROR)).toBeInTheDocument();
    fireEvent.click(states.getByText('Read-only'));
    act(() => write?.(4));
    expect(card('Native control').getByRole('status')).toHaveTextContent('3');
    fireEvent.click(states.getByText('Read-only'));
    fireEvent.click(kinds('Built in').getByText('string'));
    act(() => write?.(5));
    expect(card('Preferences form').getByRole('textbox', { name: 'Sample string' })).toHaveValue('');
  });

  it('shows the default for a value whose option the attributes drop', () => {
    const draw = ({ value, setValue }: BenchSurfaceContext) => <button onClick={() => setValue('c')}>{`Holds ${String(value)}`}</button>;
    renderWithIcons(<KindEditor startOn="enum" surfaces={[{ id: 'own', title: 'Own', draw }]} />);
    const add = screen.getByRole('textbox', { name: 'Add to Options' });
    fireEvent.change(add, { target: { value: 'c' } });
    fireEvent.keyDown(add, { key: 'Enter' });
    fireEvent.click(screen.getByText('Holds a'));
    expect(screen.getByText('Holds c')).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('region', { name: 'Attributes' })).getByRole('button', { name: 'c' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Value stored' }), { target: { value: 'd' } });
    expect(screen.getByText('Holds a')).toBeInTheDocument();
  });

  it('lets a host control claim the history key before the bench', () => {
    const bar = <><button onKeyDown={(event) => event.preventDefault()}>Claim undo</button><button>Pass undo</button></>;
    renderWithIcons(<KindEditor startOn="string" bar={bar} />);
    const field = card('Preferences form').getByRole('textbox', { name: 'Sample string' });
    settle(field, 'hello');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Claim undo' }), { key: 'z', ...MOD });
    expect(field).toHaveValue('hello');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Pass undo' }), { key: 'z', ...MOD });
    expect(field).toHaveValue('');
  });

  it('leaves the history keys to a field holding typing the bench has not taken', () => {
    renderWithIcons(<KindEditor startOn="string" />);
    const field = card('Preferences form').getByRole('textbox', { name: 'Sample string' });
    settle(field, 'hello');
    act(() => field.focus());
    fireEvent.change(field, { target: { value: 'hello there' } });
    expect(fireEvent.keyDown(field, { key: 'z', ...MOD })).toBe(true);
    expect(card('Bar').getByRole('textbox', { name: 'Sample string' })).toHaveValue('hello');
    fireEvent.change(field, { target: { value: 'hello' } });
    expect(fireEvent.keyDown(field, { key: 'z', ...MOD })).toBe(false);
    expect(card('Bar').getByRole('textbox', { name: 'Sample string' })).toHaveValue('');
  });

  it('leaves them to a field in the popover too', () => {
    renderWithIcons(<KindEditor startOn="string" />);
    settle(card('Preferences form').getByRole('textbox', { name: 'Sample string' }), 'hello');
    fireEvent.click(card('Popover').getByRole('button'));
    const field = within(screen.getByRole('dialog')).getByRole('textbox', { name: 'Sample string' });
    act(() => field.focus());
    fireEvent.change(field, { target: { value: 'hello there' } });
    expect(fireEvent.keyDown(field, { key: 'z', ...MOD })).toBe(true);
    fireEvent.change(field, { target: { value: 'hello' } });
    expect(fireEvent.keyDown(field, { key: 'z', ...MOD })).toBe(false);
    expect(within(screen.getByRole('region', { name: 'Bar', hidden: true })).getByRole('textbox', { name: 'Sample string', hidden: true })).toHaveValue('');
  });

  it('steps back twice from the inspector’s field', () => {
    renderWithIcons(<KitSettingsProvider value={{ history: { coalesceMs: 0 } }}><KindEditor startOn="string" /></KitSettingsProvider>);
    const field = card('Node properties').getByRole('textbox', { name: 'Sample string' });
    settle(field, 'one');
    settle(field, 'two');
    act(() => field.focus());
    for (const left of ['one', '']) {
      expect(fireEvent.keyDown(field, { key: 'z', ...MOD })).toBe(false);
      expect(field).toHaveValue(left);
    }
  });

  describe('an edit in the inspector', () => {
    const Slider = namedPrefType('Slider', { kind: 'number', name: 'Amount', description: '', default: 0, min: 0, max: 100, control: 'slider' } as PrefNumber);
    const slider = (title: string) => card(title).getByRole('slider');
    const letGo = (el: HTMLElement) => fireEvent(el, new Event('change', { bubbles: true }));
    const drag = (el: HTMLElement, ...values: number[]) => values.forEach((value) => fireEvent.input(el, { target: { value: String(value) } }));
    const button = (name: string) => screen.getByRole('button', { name });
    // No two steps are close enough together to be joined.
    const mount = () => renderWithIcons(
      <KitSettingsProvider value={{ history: { coalesceMs: 0 } }}><KindEditor types={[Slider]} startOn={benchKinds({}, [Slider]).types[0]!.value} /></KitSettingsProvider>,
    );

    it('is one step however long its drag, which the other surfaces take at its end', () => {
      mount();
      drag(slider('Node properties'), 20, 40, 60);
      expect(slider('Preferences form')).toHaveValue('0');
      expect(button('Undo')).toBeDisabled();
      letGo(slider('Node properties'));
      expect(slider('Preferences form')).toHaveValue('60');
      fireEvent.click(button('Undo'));
      expect(slider('Node properties')).toHaveValue('0');
      expect(button('Undo')).toBeDisabled();
    });

    it('puts back a mixed sample when only its second node takes the edit', () => {
      const Flag = namedPrefType('Flag', { kind: 'boolean', name: 'Flag', description: '', default: true } as PrefBoolean);
      renderWithIcons(<KindEditor types={[Flag]} startOn={benchKinds({}, [Flag]).types[0]!.value} />);
      fireEvent.click(within(screen.getByRole('group', { name: 'Kind tools' })).getByText('Mixed'));
      const panel = card('Node properties');
      fireEvent.click(panel.getByRole('switch', { name: 'Flag' }));
      expect(panel.getByTitle('Mixed')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Reset value' })).toBeDisabled();
    });

    it('is no step when canceled, and keeps redo', () => {
      mount();
      drag(slider('Node properties'), 20);
      letGo(slider('Node properties'));
      fireEvent.click(button('Undo'));
      const range = slider('Node properties');
      fireEvent.pointerDown(range, { pointerId: 1, button: 0, buttons: 1 });
      drag(range, 50, 70);
      expect(range).toHaveValue('70');
      fireEvent.keyDown(range, { key: 'Escape' });
      expect(range).toHaveValue('0');
      expect(button('Undo')).toBeDisabled();
      expect(button('Redo')).toBeEnabled();
    });
  });
});
