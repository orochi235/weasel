import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, createEvent, screen, act } from '@testing-library/react';
import { DRAG_THRESHOLD_PX, LONG_PRESS_MS } from '@weasel-js/gestures';
import { KitSettingsProvider } from '@weasel-js/react';
import { Select, SelectItem, SelectSection } from './Select';
import s from './Select.module.css';

const OPTIONS = [
  { value: 'r' as const, label: 'Red' },
  { value: 'g' as const, label: 'Green' },
  { value: 'b' as const, label: 'Blue' },
];

describe('Select', () => {
  it('keeps its trigger, and its focus, when it gains a tooltip', () => {
    const { rerender } = render(<Select aria-label="Color" options={OPTIONS} />);
    const trigger = screen.getByRole('button');
    trigger.focus();
    rerender(<Select aria-label="Color" options={OPTIONS} tooltip="Pick a color" />);
    expect(screen.getByRole('button')).toBe(trigger);
    expect(document.activeElement).toBe(trigger);
  });

  it('drops at run time every React Aria prop its types leave out', () => {
    const stray = { isOpen: true, isDisabled: true, isInvalid: true, isRequired: true } as object;
    render(<Select aria-label="Color" options={OPTIONS} {...stray} />);
    expect(screen.queryByRole('listbox')).toBeNull();
    const trigger = screen.getByRole('button');
    expect(trigger.hasAttribute('disabled')).toBe(false);
    expect(trigger.closest('[data-rac]')?.hasAttribute('data-invalid')).toBe(false);
    expect(trigger.closest('[data-rac]')?.hasAttribute('data-required')).toBe(false);
  });

  it('renders a button trigger labeled by the select', () => {
    render(<Select label="Color" options={OPTIONS} placeholder="—" />);
    const trigger = screen.getByRole('button', { name: /Color/ });
    expect(trigger).toBeTruthy();
  });

  it('opens the listbox and selects on click, firing onSelectionChange', () => {
    const onChange = vi.fn();
    render(<Select label="Color" options={OPTIONS} onSelectionChange={onChange} />);
    act(() => { fireEvent.click(screen.getByRole('button', { name: /Color/ })); });
    fireEvent.click(screen.getByRole('option', { name: 'Green' }));
    expect(onChange).toHaveBeenCalledWith('g');
  });

  it('keeps a held uncontrolled selection through arrow keys and typeahead on the closed trigger', () => {
    for (const hold of [{ readOnly: true }, { disabled: true, disabledReason: 'Locked' }]) {
      const onChange = vi.fn();
      const { unmount } = render(<Select aria-label="Color" options={OPTIONS} defaultSelectedKey="r" onSelectionChange={onChange} {...hold} />);
      const trigger = screen.getByRole('button', { name: /Color/ });
      act(() => trigger.focus());
      fireEvent.keyDown(trigger, { key: 'ArrowRight' });
      fireEvent.keyUp(trigger, { key: 'ArrowRight' });
      fireEvent.keyDown(trigger, { key: 'b' });
      fireEvent.keyUp(trigger, { key: 'b' });
      expect(trigger).toHaveTextContent('Red');
      expect(onChange).not.toHaveBeenCalled();
      unmount();
    }
  });

  it('moves an unheld uncontrolled selection with arrow keys on the closed trigger', () => {
    const onChange = vi.fn();
    render(<Select aria-label="Color" options={OPTIONS} defaultSelectedKey="r" onSelectionChange={onChange} />);
    const trigger = screen.getByRole('button', { name: /Color/ });
    act(() => trigger.focus());
    fireEvent.keyDown(trigger, { key: 'ArrowRight' });
    fireEvent.keyUp(trigger, { key: 'ArrowRight' });
    expect(trigger).toHaveTextContent('Green');
    expect(onChange).toHaveBeenCalledWith('g');
  });

  it('renders the current selection in the trigger value', () => {
    render(<Select label="Color" options={OPTIONS} defaultSelectedKey="b" />);
    expect(screen.getByRole('button', { name: /Blue/ })).toBeTruthy();
  });

  it("draws an option's icon before its label, in the trigger and in the list", () => {
    const icons = [
      { value: 'r', label: 'Red', icon: <svg data-testid="red-icon" /> },
      { value: 'g', label: 'Green' },
    ];
    render(<Select label="Color" options={icons} defaultSelectedKey="r" />);
    const trigger = screen.getByRole('button', { name: /Red/ });
    expect(trigger).toContainElement(screen.getByTestId('red-icon'));
    act(() => { fireEvent.click(trigger); });
    const red = screen.getByRole('option', { name: 'Red' });
    expect(red.querySelector('[data-testid="red-icon"]')).not.toBeNull();
  });

  it("reads an option's description under its label in the list, and a disabled one's reason in its place", () => {
    const described = [
      { value: 'r', label: 'Red', description: 'Warm' },
      { value: 'g', label: 'Green', description: 'Cool', disabled: true, disabledReason: 'Out of stock' },
    ];
    render(<Select label="Color" options={described} defaultSelectedKey="r" />);
    const trigger = screen.getByRole('button', { name: /Red/ });
    act(() => { fireEvent.click(trigger); });
    expect(screen.getByRole('option', { name: 'Red' })).toHaveAccessibleDescription('Warm');
    const green = screen.getByRole('option', { name: 'Green' });
    expect(green).toHaveAccessibleDescription('Out of stock');
    expect(green).not.toHaveTextContent('Cool');
  });

  it("measures the selected row's label apart from its description", () => {
    render(<Select aria-label="Color" options={[{ value: 'r', label: 'Red', description: 'Warm' }]} defaultSelectedKey="r" />);
    act(() => { fireEvent.click(screen.getByRole('button', { name: /Red/ })); });
    const label = screen.getByRole('option', { name: 'Red' }).querySelector(`.${s.optionLabel}`);
    expect(label).toHaveTextContent(/^Red$/);
  });

  it("keeps the chosen option's description out of the trigger", () => {
    render(<Select aria-label="Color" options={[{ value: 'r', label: 'Red', description: 'Warm' }]} defaultSelectedKey="r" />);
    const trigger = screen.getByRole('button', { name: /Red/ });
    expect(trigger).not.toHaveTextContent('Warm');
    expect(trigger).toHaveAccessibleName('Red Color');
  });

  it('supports the children form with explicit SelectItem rows', () => {
    const onChange = vi.fn();
    render(
      <Select label="Color" onSelectionChange={onChange}>
        <SelectItem id="r">Red</SelectItem>
        <SelectItem id="g">Green</SelectItem>
      </Select>,
    );
    act(() => { fireEvent.click(screen.getByRole('button', { name: /Color/ })); });
    fireEvent.click(screen.getByRole('option', { name: 'Red' }));
    expect(onChange).toHaveBeenCalledWith('r');
  });

  it('renders the placeholder when no value selected', () => {
    render(<Select label="Color" options={OPTIONS} placeholder="Pick one" />);
    expect(screen.getByRole('button', { name: /Pick one/ })).toBeTruthy();
  });

  it('clears the trigger when a controlled selectedKey goes null', () => {
    const { rerender } = render(
      <Select label="Color" options={OPTIONS} selectedKey="b" placeholder="Mixed" onSelectionChange={() => {}} />,
    );
    expect(screen.getByRole('button', { name: /Blue/ })).toBeTruthy();
    rerender(
      <Select label="Color" options={OPTIONS} selectedKey={null} placeholder="Mixed" onSelectionChange={() => {}} />,
    );
    expect(screen.getByRole('button', { name: /Mixed/ })).toBeTruthy();
  });

  it('stays controlled with selectedKey null — a click does not move the trigger on its own', () => {
    const onChange = vi.fn();
    render(<Select label="Color" options={OPTIONS} selectedKey={null} placeholder="Mixed" onSelectionChange={onChange} />);
    act(() => { fireEvent.click(screen.getByRole('button', { name: /Color/ })); });
    fireEvent.click(screen.getByRole('option', { name: 'Green' }));
    expect(onChange).toHaveBeenCalledWith('g');
    expect(screen.getByRole('button', { name: /Mixed/ })).toBeTruthy();
  });

  /** jsdom resolves no CSS and the module proxy answers to any key, so the
   *  class is a proxy for the width rules — the painted width is a browser
   *  check. What is real here is the sizer's content and its aria-hiding. */
  describe("width='fit'", () => {
    function root(container: HTMLElement) {
      return container.querySelector('[data-rac]') as HTMLElement;
    }

    it('fills by default — no fit class', () => {
      const { container } = render(<Select label="Color" options={OPTIONS} />);
      expect(root(container).classList.contains(s.fit)).toBe(false);
    });

    it('asks for the fit class when width is fit', () => {
      const { container } = render(<Select label="Color" options={OPTIONS} width="fit" />);
      expect(root(container).classList.contains(s.fit)).toBe(true);
    });

    it('measures against every option label and the placeholder', () => {
      const { container } = render(
        <Select label="Color" options={OPTIONS} placeholder="Pick one" width="fit" />,
      );
      const sizer = container.querySelector('[aria-hidden="true"].' + s.sizer) as HTMLElement;
      expect(Array.from(sizer.children).map((c) => c.textContent)).toEqual([
        'Pick one',
        'Red',
        'Green',
        'Blue',
      ]);
    });

    it("measures React Aria's own placeholder when given none", () => {
      const { container } = render(<Select aria-label="Color" options={[{ value: 'r', label: 'Red' }]} width="fit" />);
      const sizer = container.querySelector('.' + s.sizer) as HTMLElement;
      expect(Array.from(sizer.children).map((c) => c.textContent)).toEqual(['Select an item', 'Red']);
    });

    it("measures React Aria's placeholder for a key no option holds", () => {
      const { container } = render(<Select aria-label="Color" options={[{ value: 'r', label: 'Red' }]} selectedKey="gone" width="fit" />);
      expect(container.querySelector('.' + s.value)?.textContent).toBe('Select an item');
      const sizer = container.querySelector('.' + s.sizer) as HTMLElement;
      expect(Array.from(sizer.children).map((c) => c.textContent)).toEqual(['Select an item', 'Red']);
    });

    it("keeps measuring React Aria's placeholder once a value is chosen", () => {
      const one = [{ value: 'r', label: 'Red' }];
      const { container, rerender } = render(<Select aria-label="Color" options={one} selectedKey={null} width="fit" />);
      rerender(<Select aria-label="Color" options={one} selectedKey="r" width="fit" />);
      const sizer = container.querySelector('.' + s.sizer) as HTMLElement;
      expect(Array.from(sizer.children).map((c) => c.textContent)).toEqual(['Select an item', 'Red']);
    });

    it("measures React Aria's placeholder when it mounts with a value", () => {
      const one = [{ value: 'r', label: 'Red' }];
      const { container } = render(<Select aria-label="Color" options={one} selectedKey="r" width="fit" />);
      const sizer = container.querySelector('.' + s.sizer) as HTMLElement;
      expect(Array.from(sizer.children).map((c) => c.textContent)).toEqual(['Select an item', 'Red']);
    });

    it('measures the children form off the row labels', () => {
      const { container } = render(
        <Select label="Color" width="fit" placeholder="Pick">
          <SelectItem id="r">Red</SelectItem>
          <SelectItem id="v">Vermilion</SelectItem>
        </Select>,
      );
      const sizer = container.querySelector('.' + s.sizer) as HTMLElement;
      expect(Array.from(sizer.children).map((c) => c.textContent)).toEqual(['Pick', 'Red', 'Vermilion']);
    });

    it('measures rows inside a fragment one by one', () => {
      const { container } = render(
        <Select label="Color" width="fit" placeholder="Pick">
          <>
            <SelectItem id="r">Red</SelectItem>
            <SelectItem id="v">Vermilion</SelectItem>
          </>
        </Select>,
      );
      const sizer = container.querySelector('.' + s.sizer) as HTMLElement;
      expect(Array.from(sizer.children).map((c) => c.textContent)).toEqual(['Pick', 'Red', 'Vermilion']);
    });

    it('keeps the hidden labels out of the trigger name', () => {
      render(<Select label="Color" options={OPTIONS} placeholder="Pick one" width="fit" />);
      expect(screen.getByRole('button', { name: 'Pick one Color' })).toBeTruthy();
    });
  });

  /** The caret is a real element, so its presence is a real claim. The
   *  underline is a CSS rule on a class the module proxy answers to either
   *  way — what these assert is which one the component asked for. */
  describe('indicator', () => {
    const root = (container: HTMLElement) => container.querySelector('[data-rac]') as HTMLElement;

    it('draws a caret on a boxed select', () => {
      const { container } = render(<Select label="Color" options={OPTIONS} />);
      expect(container.querySelector(`.${s.chevron}`)).not.toBeNull();
      expect(root(container).classList.contains(s.underlined)).toBe(false);
    });

    it('underlines the value instead on a bare one, where the caret costs more', () => {
      const { container } = render(<Select label="Color" options={OPTIONS} variant="bare" />);
      expect(container.querySelector(`.${s.chevron}`)).toBeNull();
      expect(root(container).classList.contains(s.underlined)).toBe(true);
    });

    it("takes an explicit indicator over the variant's own", () => {
      const { container } = render(
        <Select label="Color" options={OPTIONS} variant="bare" indicator="chevron" />,
      );
      expect(container.querySelector(`.${s.chevron}`)).not.toBeNull();
      expect(root(container).classList.contains(s.underlined)).toBe(false);
    });

    it('says nothing at all for indicator="none"', () => {
      const { container } = render(<Select label="Color" options={OPTIONS} indicator="none" />);
      expect(container.querySelector(`.${s.chevron}`)).toBeNull();
      expect(root(container).classList.contains(s.plain)).toBe(true);
    });
  });

  /** jsdom runs no pointer behavior of its own — React Aria's press handling
   *  is what opens the list, and nothing here re-targets the release onto a
   *  row. So the claim "the list stays open" cannot fail in this environment;
   *  what is assertable on this side of the boundary is that the opening
   *  release was suppressed, and the browser is what proves the rest. */
  describe('the click that opens it', () => {
    const press = (el: Element, init: object) => fireEvent.pointerDown(el, init);

    it('swallows the release that ends it', () => {
      render(<Select label="Color" options={OPTIONS} defaultSelectedKey="g" />);
      const trigger = screen.getByRole('button', { name: /Color/ });
      press(trigger, { clientX: 20, clientY: 10 });
      act(() => { fireEvent.click(trigger); });
      const up = createEvent.pointerUp(document, { clientX: 21, clientY: 11 });
      fireEvent(document, up);
      expect(up.defaultPrevented).toBe(true);
    });

    it('keeps every release after it', () => {
      render(<Select label="Color" options={OPTIONS} defaultSelectedKey="g" />);
      const trigger = screen.getByRole('button', { name: /Color/ });
      press(trigger, { clientX: 20, clientY: 10 });
      act(() => { fireEvent.click(trigger); });
      fireEvent(document, createEvent.pointerUp(document, { clientX: 21, clientY: 11 }));
      const second = createEvent.pointerUp(document, { clientX: 21, clientY: 11 });
      fireEvent(document, second);
      expect(second.defaultPrevented).toBe(false);
    });

    it('keeps a release that reached the kit drag threshold', () => {
      render(<Select label="Color" options={OPTIONS} defaultSelectedKey="g" />);
      const trigger = screen.getByRole('button', { name: /Color/ });
      press(trigger, { clientX: 20, clientY: 10 });
      act(() => { fireEvent.click(trigger); });
      const up = createEvent.pointerUp(document, { clientX: 20 + DRAG_THRESHOLD_PX, clientY: 10 });
      fireEvent(document, up);
      expect(up.defaultPrevented).toBe(false);
    });

    it('reads the threshold from the gestures.dragPx kit setting', () => {
      render(<KitSettingsProvider value={{ gestures: { dragPx: 30 } }}><Select label="Color" options={OPTIONS} defaultSelectedKey="g" /></KitSettingsProvider>);
      const trigger = screen.getByRole('button', { name: /Color/ });
      press(trigger, { clientX: 20, clientY: 10 });
      act(() => { fireEvent.click(trigger); });
      const up = createEvent.pointerUp(document, { clientX: 40, clientY: 10 });
      fireEvent(document, up);
      expect(up.defaultPrevented).toBe(true);
    });

    it('keeps the release of a press held past a long-press', () => {
      vi.useFakeTimers({ toFake: ['performance'] });
      try {
        render(<Select label="Color" options={OPTIONS} defaultSelectedKey="g" />);
        const trigger = screen.getByRole('button', { name: /Color/ });
        press(trigger, { clientX: 20, clientY: 10 });
        act(() => { fireEvent.click(trigger); });
        vi.advanceTimersByTime(LONG_PRESS_MS + 1);
        const up = createEvent.pointerUp(document, { clientX: 20, clientY: 10 });
        fireEvent(document, up);
        expect(up.defaultPrevented).toBe(false);
      } finally {
        vi.useRealTimers();
      }
    });

    it('holds a press up to the gestures.longPressMs kit setting before it stops being the click', () => {
      vi.useFakeTimers({ toFake: ['performance'] });
      try {
        render(<KitSettingsProvider value={{ gestures: { longPressMs: 900 } }}><Select label="Color" options={OPTIONS} defaultSelectedKey="g" /></KitSettingsProvider>);
        const trigger = screen.getByRole('button', { name: /Color/ });
        press(trigger, { clientX: 20, clientY: 10 });
        act(() => { fireEvent.click(trigger); });
        vi.advanceTimersByTime(600);
        const early = createEvent.pointerUp(document, { clientX: 20, clientY: 10 });
        fireEvent(document, early);
        expect(early.defaultPrevented).toBe(true);
      } finally {
        vi.useRealTimers();
      }
    });

    it('keeps the first release in a list opened from the keyboard just after a click on the trigger', () => {
      render(<Select label="Color" options={OPTIONS} defaultSelectedKey="g" />);
      const trigger = screen.getByRole('button', { name: /Color/ });
      for (let i = 0; i < 2; i++) {
        act(() => { press(trigger, { clientX: 20, clientY: 10 }); });
        fireEvent(document, createEvent.pointerUp(document, { clientX: 20, clientY: 10 }));
      }
      act(() => { fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' }); });
      expect(screen.queryByRole('listbox')).toBeNull();
      act(() => { fireEvent.keyDown(trigger, { key: 'ArrowDown' }); });
      expect(screen.getByRole('listbox')).toBeTruthy();
      const up = createEvent.pointerUp(document, { clientX: 21, clientY: 11 });
      fireEvent(document, up);
      expect(up.defaultPrevented).toBe(false);
    });

    it('keeps every release after the opening one when the gesture settings change while open', () => {
      const at = (dragPx: number) => (
        <KitSettingsProvider value={{ gestures: { dragPx } }}><Select label="Color" options={OPTIONS} defaultSelectedKey="g" /></KitSettingsProvider>
      );
      const { rerender } = render(at(4));
      const trigger = screen.getByRole('button', { name: /Color/ });
      press(trigger, { clientX: 20, clientY: 10 });
      act(() => { fireEvent.click(trigger); });
      fireEvent(document, createEvent.pointerUp(document, { clientX: 21, clientY: 11 }));
      rerender(at(30));
      const second = createEvent.pointerUp(document, { clientX: 21, clientY: 11 });
      fireEvent(document, second);
      expect(second.defaultPrevented).toBe(false);
    });

    it('keeps a release that travelled — a drag onto a row is a choice', () => {
      render(<Select label="Color" options={OPTIONS} defaultSelectedKey="g" />);
      const trigger = screen.getByRole('button', { name: /Color/ });
      press(trigger, { clientX: 20, clientY: 10 });
      act(() => { fireEvent.click(trigger); });
      const up = createEvent.pointerUp(document, { clientX: 20, clientY: 60 });
      fireEvent(document, up);
      expect(up.defaultPrevented).toBe(false);
    });
  });

  describe('textValue', () => {
    it('requires plain text for rich labels in both row forms', () => {
      // @ts-expect-error Rich item children require textValue.
      const item = <SelectItem id="r"><em>Red</em></SelectItem>;
      // @ts-expect-error Rich option labels require textValue.
      const select = <Select label="Color" options={[{ value: 'r', label: <em>Red</em> }]} />;
      expect([item, select]).toHaveLength(2);
    });

    /** React Aria warns per row when it can't read a string off the
     *  children. Each row draws a check mark beside its label, so it never
     *  can — the string has to be supplied. */
    function warningsDuring(ui: React.ReactElement): string[] {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(ui);
      act(() => { fireEvent.click(screen.getByRole('button', { name: /Color/ })); });
      const messages = warn.mock.calls.map((c) => String(c[0]));
      warn.mockRestore();
      return messages.filter((m) => m.includes('textValue'));
    }

    it('derives it from a string label — no warning, nothing for callers to restate', () => {
      expect(warningsDuring(<Select label="Color" options={OPTIONS} />)).toEqual([]);
    });

    it('derives it from string children on an explicit row', () => {
      expect(warningsDuring(
        <Select label="Color">
          <SelectItem id="r">Red</SelectItem>
        </Select>,
      )).toEqual([]);
    });

    it('takes an explicit textValue for a label built from elements', () => {
      expect(warningsDuring(
        <Select
          label="Color"
          options={[{ value: 'r', label: <em>Red</em>, textValue: 'Red' }]}
        />,
      )).toEqual([]);
    });

    it('keeps type-to-select working off the derived value', () => {
      const onChange = vi.fn();
      render(<Select label="Color" options={OPTIONS} onSelectionChange={onChange} />);
      act(() => { fireEvent.click(screen.getByRole('button', { name: /Color/ })); });
      const listbox = screen.getByRole('listbox');
      act(() => { fireEvent.keyDown(listbox, { key: 'B' }); fireEvent.keyUp(listbox, { key: 'B' }); });
      expect(screen.getByRole('option', { name: 'Blue' })).toHaveAttribute('data-focused', 'true');
    });
  });

});

describe('Select sections', () => {
  const open = () => act(() => { fireEvent.click(screen.getByRole('button', { name: /Font/ })); });

  it('groups SelectItem rows under a SelectSection title', () => {
    const onChange = vi.fn();
    render(
      <Select label="Font" onSelectionChange={onChange}>
        <SelectSection title="Sans">
          <SelectItem id="inter">Inter</SelectItem>
          <SelectItem id="arial">Arial</SelectItem>
        </SelectSection>
        <SelectSection title="Serif">
          <SelectItem id="garamond">Garamond</SelectItem>
        </SelectSection>
      </Select>,
    );
    open();
    const sans = screen.getByRole('group', { name: 'Sans' });
    expect(Array.from(sans.querySelectorAll('[role="option"]')).map((o) => o.textContent)).toEqual(['Inter', 'Arial']);
    fireEvent.click(screen.getByRole('option', { name: 'Garamond' }));
    expect(onChange).toHaveBeenCalledWith('garamond');
  });

  it('takes titled groups in the options form, beside plain options', () => {
    const onChange = vi.fn();
    render(
      <Select
        label="Font"
        onSelectionChange={onChange}
        options={[
          { value: 'system', label: 'System' },
          { title: 'Sans', options: [{ value: 'inter', label: 'Inter' }] },
          { title: 'Serif', options: [{ value: 'garamond', label: 'Garamond' }] },
        ]}
      />,
    );
    open();
    expect(screen.getByRole('group', { name: 'Serif' }).textContent).toContain('Garamond');
    expect(screen.getByRole('option', { name: 'System' }).closest('[role="group"]')).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: 'Inter' }));
    expect(onChange).toHaveBeenCalledWith('inter');
  });

  it("sizes a width='fit' trigger against the options inside sections", () => {
    const { container } = render(
      <Select label="Font" width="fit" options={[{ title: 'Sans', options: [{ value: 'inter', label: 'Inter' }] }]} defaultSelectedKey="inter" />,
    );
    const inOptions = container.querySelector('.' + s.sizer) as HTMLElement;
    expect(Array.from(inOptions.children).map((c) => c.textContent)).toEqual(['Select an item', 'Inter']);
  });

  it("sizes a width='fit' trigger against SelectItems inside a SelectSection", () => {
    const { container } = render(
      <Select label="Font" width="fit" defaultSelectedKey="system">
        <SelectItem id="system">System</SelectItem>
        <SelectSection title="Serif">
          <SelectItem id="garamond">Garamond</SelectItem>
        </SelectSection>
      </Select>,
    );
    const sizer = container.querySelector('.' + s.sizer) as HTMLElement;
    expect(Array.from(sizer.children).map((c) => c.textContent)).toEqual(['Select an item', 'System', 'Garamond']);
  });
});

/** Enter keyboard modality, then focus — RAC only opens tooltips on focus-visible. */
function keyboardFocusTrigger(el: HTMLElement) {
  fireEvent.keyDown(document.body, { key: 'Tab' });
  act(() => el.focus());
}

describe('Select tooltip', () => {
  it('shows the shortcut after the accessible name', () => {
    render(<Select aria-label="Color" shortcut="⌘K" options={OPTIONS} defaultSelectedKey="r" />);
    const trigger = screen.getByRole('button');
    keyboardFocusTrigger(trigger);
    const tip = screen.getByRole('tooltip');
    expect(tip.textContent).toContain('Color (⌘K)');
    expect(trigger.getAttribute('aria-describedby')).toContain(tip.id);
  });

  it('names the shortcut after a string label', () => {
    render(<Select label="Color" shortcut="⌘K" options={OPTIONS} defaultSelectedKey="r" />);
    keyboardFocusTrigger(screen.getByRole('button'));
    expect(screen.getByRole('tooltip').textContent).toContain('Color (⌘K)');
  });

  it('lets tooltip replace the default text, and still opens its list', () => {
    const onChange = vi.fn();
    render(
      <Select aria-label="Color" tooltip="Pick a channel" options={OPTIONS} defaultSelectedKey="r" onSelectionChange={onChange} />,
    );
    const trigger = screen.getByRole('button');
    keyboardFocusTrigger(trigger);
    expect(screen.getByRole('tooltip').textContent).toContain('Pick a channel');
    act(() => { fireEvent.click(trigger); });
    fireEvent.click(screen.getByRole('option', { name: 'Green' }));
    expect(onChange).toHaveBeenCalledWith('g');
  });

  it('adds no tooltip without either field', () => {
    render(<Select aria-label="Color" options={OPTIONS} defaultSelectedKey="r" />);
    keyboardFocusTrigger(screen.getByRole('button'));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  describe('mixed', () => {
    it('shows Mixed in place of the selection and the placeholder', () => {
      render(<Select label="Color" options={OPTIONS} selectedKey="b" placeholder="—" mixed />);
      const trigger = screen.getByRole('button', { name: /Color/ });
      expect(trigger).toHaveTextContent('Mixed');
      expect(trigger).not.toHaveTextContent('Blue');
    });

    it('marks no row selected, and still commits a pick', () => {
      const onChange = vi.fn();
      render(<Select label="Color" options={OPTIONS} selectedKey="b" mixed onSelectionChange={onChange} />);
      act(() => { fireEvent.click(screen.getByRole('button', { name: /Color/ })); });
      expect(screen.getByRole('option', { name: 'Blue' })).toHaveAttribute('aria-selected', 'false');
      fireEvent.click(screen.getByRole('option', { name: 'Blue' }));
      expect(onChange).toHaveBeenCalledWith('b');
    });
  });
});

describe('the release that opens or follows it', () => {
  it('ends the trigger press it hides from the list', () => {
    render(<Select label="Color" options={OPTIONS} defaultSelectedKey="g" />);
    const trigger = screen.getByRole('button', { name: /Color/ });
    act(() => { fireEvent.pointerDown(trigger, { pointerId: 1, button: 0, pointerType: 'mouse', clientX: 20, clientY: 10 }); });
    expect(screen.getByRole('listbox')).toBeTruthy();
    expect(trigger).toHaveAttribute('data-pressed');
    const row = screen.getByRole('option', { name: 'Green' });
    const up = createEvent.pointerUp(row, { pointerId: 1, button: 0, pointerType: 'mouse', clientX: 20, clientY: 10 });
    act(() => { fireEvent(row, up); });
    expect(up.defaultPrevented).toBe(true);
    expect(screen.getByRole('listbox')).toBeTruthy();
    // React Aria marks the trigger pressed while its list is open; shut, it should be pressed no longer.
    act(() => { fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' }); });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).not.toHaveAttribute('data-pressed');
  });

  it('keeps a quick touch tap on a row after a tap opened the list', () => {
    const onChange = vi.fn();
    render(<Select label="Color" options={OPTIONS} defaultSelectedKey="g" onSelectionChange={onChange} />);
    const trigger = screen.getByRole('button', { name: /Color/ });
    const touch = { pointerId: 2, button: 0, pointerType: 'touch', clientX: 20, clientY: 10, width: 1, height: 1 };
    act(() => {
      fireEvent.pointerDown(trigger, touch);
      fireEvent.pointerUp(trigger, touch);
    });
    // A tap opens the list on its release, which jsdom's press emulation does not carry through; the keys do.
    act(() => { fireEvent.keyDown(trigger, { key: 'ArrowDown' }); });
    expect(screen.getByRole('listbox')).toBeTruthy();
    const row = screen.getByRole('option', { name: 'Green' });
    const up = createEvent.pointerUp(row, { ...touch, pointerId: 3 });
    act(() => { fireEvent(row, up); });
    expect(up.defaultPrevented).toBe(false);
  });
});

describe("React Aria's value props", () => {
  it('are not Select props, and do not outrank selectedKey when passed anyway', () => {
    const onChange = vi.fn();
    // @ts-expect-error -- `selectedKey` and `onSelectionChange` are a Select's selection.
    render(<Select aria-label="Color" options={OPTIONS} value="g" onChange={onChange} mixed />);
    const trigger = screen.getByRole('button', { name: /Color/ });
    expect(trigger).toHaveTextContent('Mixed');
    act(() => trigger.focus());
    fireEvent.keyDown(trigger, { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Select trigger identity', () => {
  it('keeps its trigger and focus when a tooltip comes and goes', () => {
    const { rerender } = render(<Select aria-label="Color" options={OPTIONS} defaultSelectedKey="r" />);
    const trigger = screen.getByRole('button', { name: /Color/ });
    act(() => trigger.focus());
    rerender(<Select aria-label="Color" options={OPTIONS} defaultSelectedKey="r" tooltip="Hint" />);
    expect(screen.getByRole('button', { name: /Color/ })).toBe(trigger);
    rerender(<Select aria-label="Color" options={OPTIONS} defaultSelectedKey="r" />);
    expect(screen.getByRole('button', { name: /Color/ })).toBe(trigger);
    expect(document.activeElement).toBe(trigger);
  });
});

describe('Select option values', () => {
  it('refuses two that read the same as text, which React Aria cannot keep apart', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const both = [{ value: 1, label: 'One' }, { title: 'More', options: [{ value: '1', label: 'Uno' }] }];
      expect(() => render(<Select<number | string> aria-label="Count" options={both} />)).toThrow(/two options whose values read "1"/);
    } finally {
      error.mockRestore();
    }
  });
});
