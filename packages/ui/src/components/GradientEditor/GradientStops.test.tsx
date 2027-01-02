import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { screen, fireEvent, within } from '@testing-library/react';
import { sampleColorRamp, type GradientPaint, type Paint } from '@weasel-js/paint';
import { addedStopColor } from './stopColors';
import { stubRect } from '../Slider/testing/stubRect';
import { GradientEditor, type GradientEditorProps } from './GradientEditor';
import { renderWithIcons } from '../../testing/withIcons';
import { ReadOnly } from '../Disabled';

const THREE: GradientPaint = {
  kind: 'linear-gradient',
  from: { x: 0, y: 0 },
  to: { x: 100, y: 0 },
  stops: [
    { offset: 0, color: '#ff0000ff' },
    { offset: 0.5, color: '#00ff0080' },
    { offset: 1, color: '#0000ffff' },
  ],
  units: 'local',
};

const TWO: GradientPaint = { ...THREE, stops: [THREE.stops[0], THREE.stops[2]] };

/** The editor holding its own value, the way an app does, with every commit recorded. */
function Live(props: Partial<GradientEditorProps> & { initial: GradientPaint; commits?: (next: Paint) => void }) {
  const { initial, commits, ...rest } = props;
  const [value, setValue] = useState<Paint>(initial);
  return (
    <GradientEditor
      {...rest}
      value={value}
      onInput={setValue}
      onChange={(next) => { setValue(next); commits?.(next); }}
    />
  );
}

const handles = () => screen.getAllByRole('slider', { name: /^Gradient stop/ });
const handle = (place: number) => screen.getByRole('slider', { name: `Gradient stop ${place}` });
const colorInputs = () => document.querySelectorAll('input[type="color"]');
const stopsOf = (fn: ReturnType<typeof vi.fn>) => (fn.mock.calls.at(-1)![0] as GradientPaint).stops;

describe('GradientEditor stops', () => {
  it('draws one handle per stop, each showing its own color, and one editor', () => {
    renderWithIcons(<GradientEditor value={THREE} onChange={() => {}} />);
    expect(handles()).toHaveLength(3);
    expect(handles().map((h) => h.querySelector<HTMLElement>('[data-stop]')!.style.getPropertyValue('--stop')))
      .toEqual(['#ff0000ff', '#00ff0080', '#0000ffff']);
    expect(handles().map((h) => h.getAttribute('aria-valuetext'))).toEqual(['0%', '50%', '100%']);
    expect(colorInputs()).toHaveLength(1);
  });

  it('starts on the first stop along the gradient', () => {
    renderWithIcons(<GradientEditor value={{ ...THREE, stops: [...THREE.stops].reverse() }} onChange={() => {}} />);
    expect(screen.getByRole('group', { name: 'Stop 1 of 3' })).toBeInTheDocument();
    expect(screen.getByLabelText('Stop 1')).toHaveValue('#ff0000');
    expect(handle(1).querySelector('[data-stop]')).toHaveAttribute('data-selected');
    expect(handle(2).querySelector('[data-stop]')).not.toHaveAttribute('data-selected');
  });

  it('selects the stop whose handle takes focus', () => {
    renderWithIcons(<GradientEditor value={THREE} onChange={() => {}} />);
    fireEvent.focus(handle(2));
    expect(screen.getByRole('group', { name: 'Stop 2 of 3' })).toBeInTheDocument();
    expect(screen.getByLabelText('Stop 2')).toHaveValue('#00ff00');
    expect(screen.getByLabelText('Stop 2 opacity')).toHaveValue('50');
    expect(handle(2).querySelector('[data-stop]')).toHaveAttribute('data-selected');
    expect(colorInputs()).toHaveLength(1);
  });

  it('recolors the selected stop and leaves its opacity alone', () => {
    const onChange = vi.fn();
    renderWithIcons(<GradientEditor value={THREE} onChange={onChange} />);
    fireEvent.focus(handle(2));
    const color = screen.getByLabelText('Stop 2');
    fireEvent.input(color, { target: { value: '#112233' } });
    fireEvent.blur(color);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(stopsOf(onChange)).toEqual([THREE.stops[0], { offset: 0.5, color: '#11223380' }, THREE.stops[2]]);
  });

  it('previews an opacity scrub and commits it once on release', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    renderWithIcons(<GradientEditor value={THREE} onInput={onInput} onChange={onChange} />);
    const opacity = screen.getByLabelText('Stop 1 opacity');
    fireEvent.pointerDown(opacity);
    fireEvent.input(opacity, { target: { value: '25' } });
    expect(stopsOf(onInput)[0]).toEqual({ offset: 0, color: '#ff000040' });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerUp(opacity);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(stopsOf(onChange)[0]).toEqual({ offset: 0, color: '#ff000040' });
  });

  it.each(['#ff00007f', 'rgba(255, 0, 0, 0.5)'])('gives an echoing caller %s back exactly when an opacity scrub is canceled', (color) => {
    const seen: Paint[] = [];
    function Echo() {
      const [value, setValue] = useState<Paint>({ ...THREE, stops: [{ offset: 0, color }, THREE.stops[2]] });
      return <GradientEditor value={value} onInput={(next) => { seen.push(next); setValue(next); }} onChange={setValue} />;
    }
    renderWithIcons(<Echo />);
    const opacity = screen.getByLabelText('Stop 1 opacity');
    fireEvent.pointerDown(opacity);
    fireEvent.input(opacity, { target: { value: '25' } });
    fireEvent.keyDown(opacity, { key: 'Escape' });
    expect((seen.at(-1) as GradientPaint).stops[0].color).toBe(color);
  });

  it("draws a commit-only caller's opacity scrub on the stop's handle", () => {
    renderWithIcons(<GradientEditor value={THREE} onChange={() => {}} />);
    fireEvent.input(screen.getByLabelText('Stop 1 opacity'), { target: { value: '25' } });
    expect(handle(1).querySelector<HTMLElement>('[data-stop]')!.style.getPropertyValue('--stop')).toBe('#ff000040');
  });

  it("draws a commit-only caller's stop drag in the stop editor", () => {
    renderWithIcons(<GradientEditor value={THREE} onChange={() => {}} />);
    const rail = document.querySelector<HTMLElement>('[data-slider-rail]')!;
    stubRect(rail, { left: 0, width: 200 });
    fireEvent.focus(handle(2));
    fireEvent.pointerDown(handle(2), { clientX: 100, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.pointerMove(handle(2), { clientX: 150, clientY: 12, pointerId: 1 });
    expect(screen.getByLabelText('Stop 2 position')).toHaveValue('75%');
  });

  it('moves the selected stop to a position typed as a percentage', () => {
    const onChange = vi.fn();
    renderWithIcons(<GradientEditor value={THREE} onChange={onChange} />);
    fireEvent.focus(handle(2));
    const position = screen.getByLabelText('Stop 2 position');
    expect(position).toHaveValue('50%');
    fireEvent.change(position, { target: { value: '20' } });
    fireEvent.blur(position);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(stopsOf(onChange)[1]).toEqual({ offset: 0.2, color: '#00ff0080' });
  });

  it('writes nothing when the position field is left as it was', () => {
    const onChange = vi.fn();
    const third: GradientPaint = { ...TWO, stops: [{ offset: 1 / 3, color: '#ff0000ff' }, TWO.stops[1]] };
    renderWithIcons(<GradientEditor value={third} onChange={onChange} />);
    const position = screen.getByLabelText('Stop 1 position');
    fireEvent.focus(position);
    fireEvent.blur(position);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('compares a blur with the text the field showed, not a rounding of its own', () => {
    const onChange = vi.fn();
    // 0.5025 shows as 50.3%, where 502.5 rounds down in floating point.
    const mid: GradientPaint = { ...TWO, stops: [{ offset: 0.5025, color: '#ff0000ff' }, TWO.stops[1]] };
    renderWithIcons(<GradientEditor value={mid} onChange={onChange} />);
    const position = screen.getByLabelText('Stop 1 position');
    expect(position).toHaveValue('50.3%');
    fireEvent.focus(position);
    fireEvent.blur(position);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(position, { target: { value: '50.2' } });
    fireEvent.blur(position);
    expect(stopsOf(onChange)[0].offset).toBeCloseTo(0.502);
  });

  it('leaves a stop stored past the end where it is when its field is tabbed through', () => {
    const onChange = vi.fn();
    const past: GradientPaint = { ...TWO, stops: [TWO.stops[0], { offset: 1.2, color: '#0000ffff' }] };
    renderWithIcons(<GradientEditor value={past} selectedStop={1} onChange={onChange} />);
    const position = screen.getByLabelText('Stop 2 position');
    expect(position).toHaveValue('120%');
    fireEvent.focus(position);
    fireEvent.blur(position);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(position, { target: { value: '100' } });
    fireEvent.blur(position);
    expect(stopsOf(onChange)[1].offset).toBe(1);
  });

  it('moves a focused handle with the arrow keys', () => {
    const onChange = vi.fn();
    renderWithIcons(<GradientEditor value={THREE} onChange={onChange} />);
    fireEvent.keyDown(handle(2), { key: 'ArrowRight' });
    expect(stopsOf(onChange)[1].offset).toBeCloseTo(0.505);
    fireEvent.keyDown(handle(2), { key: 'ArrowLeft', shiftKey: true });
    expect(stopsOf(onChange)[1].offset).toBeCloseTo(0.45);
  });

  it.each([
    { stored: NaN, index: 0, placed: '0%' },
    { stored: -Infinity, index: 0, placed: '0%' },
    { stored: Infinity, index: 2, placed: '100%' },
  ])('steps the stop pressed, not one stored at $stored, which sits where the gradient draws it', ({ stored, index, placed }) => {
    const onChange = vi.fn();
    const stops = THREE.stops.map((stop, i) => (i === index ? { ...stop, offset: stored } : stop));
    renderWithIcons(<GradientEditor value={{ ...THREE, stops }} onChange={onChange} />);
    expect(handle(index === 0 ? 1 : 3)).toHaveAttribute('aria-valuetext', placed);
    fireEvent.keyDown(handle(2), { key: 'ArrowRight' });
    expect(stopsOf(onChange)[1].offset).toBeCloseTo(0.505);
    expect(stopsOf(onChange)[index].offset).toBe(stored);
  });

  it('keeps an authored offset in the value text while announcing a bounded slider value', () => {
    const onChange = vi.fn();
    const stops = [{ ...THREE.stops[0], offset: -0.5 }, ...THREE.stops.slice(1)];
    renderWithIcons(<GradientEditor value={{ ...THREE, stops }} onChange={onChange} />);
    expect(handle(1)).toHaveAttribute('aria-valuenow', '0');
    expect(handle(1)).toHaveAttribute('aria-valuetext', '-50%');
    fireEvent.keyDown(handle(2), { key: 'ArrowRight' });
    expect(stopsOf(onChange)[0].offset).toBe(-0.5);
  });

  it.each([[0, 0.5], [1, 0.5], [0.5, 0.75]])('adds beside a lone stop at %s', (offset, added) => {
    const commits = vi.fn();
    renderWithIcons(<Live initial={{ ...THREE, stops: [{ ...THREE.stops[0], offset }] }} commits={commits} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add stop' }));
    expect(stopsOf(commits)[1].offset).toBe(added);
    expect(document.activeElement).toBe(handle(added > offset ? 2 : 1));
  });

  it('shows an implicit stop at its own offset even when the stops are out of order', () => {
    const stops = [0.9, NaN, 0, 0.1].map((offset) => ({ offset, color: 'red' }));
    renderWithIcons(<GradientEditor value={{ ...THREE, stops }} onChange={() => {}} />);
    expect(handles()[1]).toHaveAttribute('aria-valuetext', '45%');
  });

  it('keeps the selection on a stop that is moved past its neighbor', () => {
    renderWithIcons(<Live initial={THREE} />);
    const position = screen.getByLabelText('Stop 1 position');
    fireEvent.change(position, { target: { value: '75' } });
    fireEvent.blur(position);
    // Red was first and is second now; it is still the stop being edited.
    expect(screen.getByLabelText('Stop 2')).toHaveValue('#ff0000');
    expect(screen.getByLabelText('Stop 2 position')).toHaveValue('75%');
  });

  it.each(['var(--accent)', 'currentColor', 'rgb(from red r g b)'])('draws and adds to a gradient with a stop of %s, which it cannot blend', (color) => {
    const commits = vi.fn();
    const odd: GradientPaint = { ...THREE, stops: [THREE.stops[0], { offset: 0.5, color }, THREE.stops[2]] };
    renderWithIcons(<Live initial={odd} commits={commits} />);
    expect(handles()[1].querySelector<HTMLElement>('[data-stop]')!.style.getPropertyValue('--stop')).toBe('#000000ff');
    fireEvent.focus(handle(2));
    fireEvent.click(screen.getByRole('button', { name: 'Add stop' }));
    // The stop nearest the new one lends its color as written, so a var() stays one.
    expect(stopsOf(commits)).toEqual([...odd.stops, { offset: 0.75, color }]);
  });

  it('samples the readable span even when a stop elsewhere cannot be read', () => {
    const stops = [
      { offset: 0, color: 'red' }, { offset: 0.5, color: 'blue' }, { offset: 1, color: 'var(--accent)' },
    ];
    expect(addedStopColor({ ...THREE, stops }, 0.25))
      .toBe(sampleColorRamp({ ...THREE, stops: stops.slice(0, 2) }, 0.25));
  });

  it('measures the nearest color from a placed implicit stop in an unreadable span', () => {
    const stops = [
      { offset: NaN, color: 'var(--start)' }, { offset: 0.5, color: 'red' }, { offset: 1, color: 'blue' },
    ];
    expect(addedStopColor({ ...THREE, stops }, 0.4)).toBe('red');
    expect(addedStopColor({ ...THREE, stops }, 0.9))
      .toBe(sampleColorRamp({ ...THREE, stops: stops.slice(1) }, 0.9));
  });

  describe('removing', () => {
    it('removes the focused stop on Delete and selects its neighbor', () => {
      const commits = vi.fn();
      renderWithIcons(<Live initial={THREE} commits={commits} />);
      fireEvent.focus(handle(2));
      fireEvent.keyDown(handle(2), { key: 'Delete' });
      expect(commits).toHaveBeenCalledTimes(1);
      expect(stopsOf(commits)).toEqual(TWO.stops);
      expect(screen.getByRole('group', { name: 'Stop 1 of 2' })).toBeInTheDocument();
      expect(document.activeElement).toBe(handle(1));
    });

    it('removes on Backspace too', () => {
      const commits = vi.fn();
      renderWithIcons(<Live initial={THREE} commits={commits} />);
      fireEvent.keyDown(handle(3), { key: 'Backspace' });
      expect(stopsOf(commits)).toEqual([THREE.stops[0], THREE.stops[1]]);
    });

    it('leaves Delete and Backspace chords with Alt, Control or Meta to the page', () => {
      const commits = vi.fn();
      renderWithIcons(<Live initial={THREE} commits={commits} />);
      for (const mod of ['altKey', 'ctrlKey', 'metaKey']) {
        for (const key of ['Delete', 'Backspace']) {
          expect(fireEvent.keyDown(handle(2), { key, [mod]: true })).toBe(true);
        }
      }
      expect(commits).not.toHaveBeenCalled();
      expect(handles()).toHaveLength(3);
    });

    it('removes the selected stop from the editor', () => {
      const commits = vi.fn();
      renderWithIcons(<Live initial={THREE} commits={commits} />);
      fireEvent.focus(handle(3));
      fireEvent.click(screen.getByRole('button', { name: 'Remove stop 3' }));
      expect(stopsOf(commits)).toEqual([THREE.stops[0], THREE.stops[1]]);
      expect(screen.getByRole('group', { name: 'Stop 2 of 2' })).toBeInTheDocument();
      // The button is disabled now, so focus goes to the handle rather than to the page.
      expect(document.activeElement).toBe(handle(2));
    });

    it('keeps the last two stops', () => {
      const onChange = vi.fn();
      renderWithIcons(<GradientEditor value={TWO} onChange={onChange} />);
      expect(screen.getByRole('button', { name: 'Remove stop 1' })).toBeDisabled();
      fireEvent.keyDown(handle(1), { key: 'Delete' });
      expect(onChange).not.toHaveBeenCalled();
    });

    it('moves focus to the newly selected stop when a right-click removes the focused one', () => {
      const FOUR: GradientPaint = { ...THREE, stops: [THREE.stops[0], { offset: 0.3, color: '#00ff00ff' }, { offset: 0.6, color: '#ffff00ff' }, THREE.stops[2]] };
      renderWithIcons(<Live initial={FOUR} />);
      handle(2).focus();
      fireEvent.focus(handle(2));
      fireEvent.contextMenu(handle(2));
      expect(screen.getByRole('group', { name: 'Stop 1 of 3' })).toBeInTheDocument();
      expect(document.activeElement).toBe(handle(1));
    });

    it('keeps focus on its stop when a right-click removes one before it', () => {
      renderWithIcons(<Live initial={THREE} />);
      handle(3).focus();
      fireEvent.focus(handle(3));
      fireEvent.contextMenu(handle(1));
      expect(document.activeElement).toBe(handle(2));
    });

    it('keeps focus on its stop inside a shadow root when a right-click removes one before it', () => {
      const host = document.body.appendChild(document.createElement('div'));
      const shadow = host.attachShadow({ mode: 'open' });
      const container = shadow.appendChild(document.createElement('div'));
      renderWithIcons(<Live initial={THREE} />, { container });
      const inShadow = (place: number) => within(container).getByRole('slider', { name: `Gradient stop ${place}` });
      inShadow(3).focus();
      fireEvent.focus(inShadow(3));
      fireEvent.contextMenu(inShadow(1));
      expect(shadow.activeElement).toBe(inShadow(2));
      host.remove();
    });

    it('follows a stop the track removed', () => {
      renderWithIcons(<Live initial={THREE} />);
      fireEvent.focus(handle(3));
      fireEvent.contextMenu(handle(1));
      // The blue stop was third and selected; it is second now, and still the one edited.
      expect(screen.getByLabelText('Stop 2')).toHaveValue('#0000ff');
    });
  });

  it('adds a stop where the track is pressed, in the color there, and selects it', () => {
    const commits = vi.fn();
    renderWithIcons(<Live initial={TWO} commits={commits} />);
    const rail = document.querySelector<HTMLElement>('[data-slider-rail]')!;
    stubRect(rail, { left: 0, width: 200 });
    fireEvent.pointerDown(rail.parentElement!, { clientX: 100, clientY: 12, pointerId: 1, button: 0 });
    expect(stopsOf(commits)).toHaveLength(3);
    expect(stopsOf(commits)[2].offset).toBeCloseTo(0.5);
    expect(screen.getByRole('group', { name: 'Stop 2 of 3' })).toBeInTheDocument();
    expect(screen.getByLabelText('Stop 2')).toHaveValue(stopsOf(commits)[2].color.slice(0, 7));
    expect(document.activeElement).toBe(handle(2));
  });

  describe('an add the caller declines', () => {
    const FOUR: GradientPaint = { ...THREE, stops: [...THREE.stops, { offset: 0.75, color: '#ffff00ff' }] };
    const pressTrack = () => {
      const rail = document.querySelector<HTMLElement>('[data-slider-rail]')!;
      stubRect(rail, { left: 0, width: 200 });
      fireEvent.pointerDown(rail.parentElement!, { clientX: 100, clientY: 12, pointerId: 1, button: 0 });
    };

    it('leaves focus and the selection alone when the list later grows by other means', () => {
      const { rerender } = renderWithIcons(<GradientEditor value={THREE} onChange={() => {}} />);
      pressTrack();
      rerender(<GradientEditor value={FOUR} onChange={() => {}} />);
      expect(screen.getByRole('group', { name: 'Stop 1 of 4' })).toBeInTheDocument();
      expect(document.activeElement).toBe(document.body);
    });

    it('reports no selection of a stop that never arrived', () => {
      const onSelectionChange = vi.fn();
      renderWithIcons(<GradientEditor value={THREE} selectedStop={0} onSelectionChange={onSelectionChange} onChange={() => {}} />);
      pressTrack();
      expect(onSelectionChange).not.toHaveBeenCalled();
    });
  });

  describe('a selection the caller owns', () => {
    it('edits the stop it is given, by its index in `stops`', () => {
      renderWithIcons(<GradientEditor value={THREE} selectedStop={2} onChange={() => {}} />);
      expect(screen.getByLabelText('Stop 3')).toHaveValue('#0000ff');
    });

    it('reports a pick and waits to be told', () => {
      const onSelectionChange = vi.fn();
      renderWithIcons(<GradientEditor value={THREE} selectedStop={0} onSelectionChange={onSelectionChange} onChange={() => {}} />);
      fireEvent.focus(handle(2));
      expect(onSelectionChange).toHaveBeenCalledWith(1);
      expect(screen.getByLabelText('Stop 1')).toBeInTheDocument();
    });

    it('reports a pick of the stop an out-of-range selection reads as', () => {
      const onSelectionChange = vi.fn();
      renderWithIcons(<GradientEditor value={THREE} selectedStop={5} onSelectionChange={onSelectionChange} onChange={() => {}} />);
      fireEvent.focus(handle(1));
      expect(onSelectionChange).toHaveBeenCalledWith(0);
    });
  });

  describe('disabled', () => {
    it('takes the whole editor out of reach and says so', () => {
      const { container } = renderWithIcons(<GradientEditor value={THREE} disabled onChange={() => {}} />);
      const root = container.firstElementChild!;
      expect(root).toHaveAttribute('aria-disabled', 'true');
      expect(root.querySelector('[inert]')).toContainElement(document.querySelector<HTMLElement>('[data-slider-rail]'));
      expect(root.querySelector('[inert]')).toContainElement(document.querySelector<HTMLElement>('input[type="color"]'));
    });

    it('is not inert otherwise', () => {
      const { container } = renderWithIcons(<GradientEditor value={THREE} onChange={() => {}} />);
      expect(container.querySelector('[inert]')).toBeNull();
      expect(container.firstElementChild).not.toHaveAttribute('aria-disabled');
    });
  });
  describe('read-only', () => {
    it('removes no stop by Delete, the Remove button, or a right-click', () => {
      const onChange = vi.fn();
      renderWithIcons(<ReadOnly reason="Locked"><GradientEditor value={THREE} onChange={onChange} /></ReadOnly>);
      fireEvent.focus(handle(2));
      fireEvent.keyDown(handle(2), { key: 'Delete' });
      fireEvent.click(screen.getByRole('button', { name: /^Remove stop/ }));
      fireEvent.contextMenu(handle(1));
      expect(onChange).not.toHaveBeenCalled();
    });

    it('disables Add stop, as it does Remove', () => {
      renderWithIcons(<ReadOnly reason="Locked"><GradientEditor value={THREE} onChange={() => {}} /></ReadOnly>);
      expect(screen.getByRole('button', { name: 'Add stop' })).toBeDisabled();
      renderWithIcons(<GradientEditor value={THREE} readOnly onChange={() => {}} />);
      expect(screen.getAllByRole('button', { name: 'Add stop' })[1]).toBeDisabled();
    });

    it('switches neither the kind nor the blend space', () => {
      const onChange = vi.fn();
      renderWithIcons(<ReadOnly reason="Locked"><GradientEditor value={THREE} onChange={onChange} /></ReadOnly>);
      fireEvent.click(screen.getByRole('radio', { name: 'OKLab' }));
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe('a removal the caller declines', () => {
    it('leaves the selection on the stop it was on', () => {
      const onSelectionChange = vi.fn();
      renderWithIcons(<GradientEditor value={THREE} onSelectionChange={onSelectionChange} onChange={() => {}} />);
      fireEvent.focus(handle(3));
      onSelectionChange.mockClear();
      fireEvent.contextMenu(handle(1));
      fireEvent.keyDown(handle(3), { key: 'Delete' });
      expect(onSelectionChange).not.toHaveBeenCalled();
      expect(screen.getByRole('group', { name: 'Stop 3 of 3' })).toBeInTheDocument();
    });
  });

  it('reports the selection moving when the selected stop at index 0 is removed', () => {
    const onSelectionChange = vi.fn();
    renderWithIcons(<Live initial={THREE} onSelectionChange={onSelectionChange} />);
    fireEvent.keyDown(handle(1), { key: 'Delete' });
    expect(onSelectionChange).toHaveBeenCalledWith(0);
  });

  it('reports no selection change when a stop after the selected one is removed', () => {
    const onSelectionChange = vi.fn();
    renderWithIcons(<Live initial={THREE} onSelectionChange={onSelectionChange} />);
    fireEvent.contextMenu(handle(3));
    expect(onSelectionChange).not.toHaveBeenCalled();
  });
});
