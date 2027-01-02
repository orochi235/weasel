import { act, fireEvent, screen, within } from '@testing-library/react';
import { Disabled, ReadOnly } from '@weasel-js/ui/components/Disabled';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it, vi } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

const schema = resolveConfigSchema(
  f.schema({
    note: f.string('hi').dialog(({ value, setValue }) => (
      <>
        <output>{String(value)}</output>
        <button type="button" onClick={() => setValue(`${value}!`)}>
          shout
        </button>
      </>
    )),
    names: f.list(['a', 'b']).label('Names'),
  }),
);

function mount() {
  const setConfig = vi.fn();
  renderWithIcons(
    <ControlPanel
      schema={schema}
      config={{ note: 'hi', names: ['a', 'b'] }}
      setConfig={setConfig}
    />,
  );
  return setConfig;
}

const open = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name: `Edit ${name}` }));

describe('a .dialog row', () => {
  it('holds its edits until Done, then writes them once', () => {
    const setConfig = mount();
    open('Note');
    fireEvent.click(screen.getByRole('button', { name: 'shout' }));
    fireEvent.click(screen.getByRole('button', { name: 'shout' }));
    expect(within(screen.getByRole('dialog')).getByText('hi!!')).toBeInTheDocument();
    expect(setConfig).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(setConfig.mock.calls).toEqual([['note', 'hi!!']]);
  });

  it('drops its edits on Cancel and on Escape, and opens again on the stored value', () => {
    const setConfig = mount();
    open('Note');
    fireEvent.click(screen.getByRole('button', { name: 'shout' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    open('Note');
    expect(within(screen.getByRole('dialog')).getByText('hi')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'shout' }));
    fireEvent.keyDown(screen.getByRole('button', { name: 'shout' }), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(setConfig).not.toHaveBeenCalled();
  });

  it('writes nothing on Done when nothing was edited', () => {
    const setConfig = mount();
    open('Note');
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(setConfig).not.toHaveBeenCalled();
  });
});

describe("a .dialog body's reset and source", () => {
  const sized = resolveConfigSchema(
    f.schema({
      size: f.number(10).dialog(({ value, reset, source }) => (
        <>
          <output>{String(value)}</output>
          <button type="button" disabled={reset === undefined} onClick={() => reset?.()}>
            reset
          </button>
          <button type="button" onClick={() => source.write('size', 1)}>
            one
          </button>
        </>
      )),
    }),
  );
  const mountSized = () => {
    const setConfig = vi.fn();
    renderWithIcons(<ControlPanel schema={sized} config={{ size: 3 }} setConfig={setConfig} />);
    return setConfig;
  };

  it('resets the draft, which Cancel drops and Done writes', () => {
    const setConfig = mountSized();
    open('Size');
    fireEvent.click(screen.getByRole('button', { name: 'reset' }));
    expect(within(screen.getByRole('dialog')).getByText('10')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'reset' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(setConfig).not.toHaveBeenCalled();
    open('Size');
    fireEvent.click(screen.getByRole('button', { name: 'reset' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(setConfig.mock.calls).toEqual([['size', 10]]);
  });

  it('writes through its source into the draft', () => {
    const setConfig = mountSized();
    open('Size');
    fireEvent.click(screen.getByRole('button', { name: 'one' }));
    expect(within(screen.getByRole('dialog')).getByText('1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(setConfig).not.toHaveBeenCalled();
  });
});

describe("a compound leaf's dialog", () => {
  it('holds its edits the same way', () => {
    const setConfig = mount();
    open('Names');
    fireEvent.change(screen.getByRole('textbox', { name: 'Names 2' }), { target: { value: 'c' } });
    fireEvent.blur(screen.getByRole('textbox', { name: 'Names 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(setConfig).not.toHaveBeenCalled();
    open('Names');
    fireEvent.change(screen.getByRole('textbox', { name: 'Names 2' }), { target: { value: 'c' } });
    fireEvent.blur(screen.getByRole('textbox', { name: 'Names 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(setConfig.mock.calls).toEqual([['names', ['a', 'c']]]);
  });
});

describe('a .dialog body writing through update and drafts', () => {
  const counted = resolveConfigSchema(
    f.schema({
      count: f.number(1).dialog(({ value, update, drafts, each }) => (
        <>
          <output>{`${String(value)} ${String(each[0])}`}</output>
          <button type="button" onClick={() => update((v) => (v as number) + 1)}>
            more
          </button>
          <button type="button" onClick={() => drafts?.update((v) => (v as number) * 10)}>
            tenfold
          </button>
        </>
      )),
    }),
  );

  it('edits the draft, from the draft, until Done', () => {
    const setConfig = vi.fn();
    const draftConfig = vi.fn();
    renderWithIcons(
      <ControlPanel
        schema={counted}
        config={{ count: 1 }}
        setConfig={setConfig}
        draftConfig={draftConfig}
      />,
    );
    open('Count');
    fireEvent.click(screen.getByRole('button', { name: 'more' }));
    fireEvent.click(screen.getByRole('button', { name: 'more' }));
    fireEvent.click(screen.getByRole('button', { name: 'tenfold' }));
    expect(within(screen.getByRole('dialog')).getByText('30 30')).toBeInTheDocument();
    expect(setConfig).not.toHaveBeenCalled();
    expect(draftConfig).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(setConfig).not.toHaveBeenCalled();
  });
});

describe('a .dialog row whose enableIf is false', () => {
  it('cannot be opened', () => {
    const gated = resolveConfigSchema(
      f.schema({
        on: f.boolean(false).label('On'),
        note: f
          .string('hi')
          .enableIf({ path: 'on' })
          .dialog(({ value }) => <output>{String(value)}</output>),
      }),
    );
    renderWithIcons(
      <ControlPanel schema={gated} config={{ on: false, note: 'hi' }} setConfig={vi.fn()} />,
    );
    open('Note');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('dialog draft access', () => {
  it.each([
    ['disabled', Disabled],
    ['read-only', ReadOnly],
  ] as const)('blocks a saved setter and Done while the panel is %s', (_, Scope) => {
    const write = vi.fn();
    let later: (value: unknown) => void = () => {};
    const schema = resolveConfigSchema(
      f.schema({
        note: f.string('initial').dialog(({ value, setValue }) => {
          later = setValue;
          return <output>{String(value)}</output>;
        }),
        tags: f.list(['initial']),
      }),
    );
    const panel = (held: boolean) => (
      <Scope when={held}>
        <ControlPanel
          {...{ schema }}
          config={{ note: 'initial', tags: ['initial'] }}
          setConfig={write}
        />
      </Scope>
    );
    const { rerender } = renderWithIcons(panel(false));
    open('Note');
    act(() => later('draft'));
    const savedSetter = later;
    rerender(panel(true));
    act(() => savedSetter('blocked'));
    expect(within(screen.getByRole('dialog')).getByText('draft')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(write).not.toHaveBeenCalled();
    const cancel = screen.queryByRole('button', { name: 'Cancel' });
    if (cancel) fireEvent.click(cancel);
    rerender(panel(false));
    open('Tags');
    fireEvent.change(screen.getByDisplayValue('initial'), { target: { value: 'draft tag' } });
    rerender(panel(true));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(write).not.toHaveBeenCalled();
  });

  it.each([true, false])('writes the final draft outcome with owner-tracked Auto %s', (owner) => {
    const leaf = f
      .number(12)
      .auto(() => 18)
      .initial(AUTO)
      .dialog(({ setAuto, setValue }) => (
        <>
          <button type="button" onClick={() => setValue(24)}>
            Set to 24
          </button>
          <button type="button" onClick={() => setAuto(false)}>
            Choose pinned
          </button>
          <button type="button" onClick={() => setAuto(true)}>
            Choose Auto
          </button>
        </>
      ));
    const write = vi.fn();
    renderWithIcons(
      <ControlPanel
        schema={resolveConfigSchema(f.schema({ gap: leaf }))}
        config={{ gap: 12 }}
        auto={owner ? new Set(['gap']) : undefined}
        setConfig={write}
      />,
    );
    open('Gap');
    fireEvent.click(screen.getByRole('button', { name: 'Set to 24' }));
    fireEvent.click(screen.getByRole('button', { name: 'Choose Auto' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(write).not.toHaveBeenCalled();
    open('Gap');
    fireEvent.click(screen.getByRole('button', { name: 'Choose pinned' }));
    fireEvent.click(screen.getByRole('button', { name: 'Set to 24' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(write.mock.calls).toEqual([['gap', 24]]);
  });
});
