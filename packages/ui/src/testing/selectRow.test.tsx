import { render } from '@testing-library/react';
import { PropertyField } from '../components/Properties';
import { describe, expect, it, vi } from 'vitest';
import { pick, trigger } from './selectRow';

describe('trigger', () => {
  it('matches a label holding regex syntax as written', () => {
    render(<button type="button" aria-haspopup="listbox">Large Size (px)</button>);
    expect(trigger('Size (px)').textContent).toBe('Large Size (px)');
  });

  it('matches the label at the end of the name, not a longer label or a help button', () => {
    render(
      <>
        <button type="button" aria-haspopup="listbox">A Mode</button>
        <button type="button" aria-haspopup="listbox">B Mode select</button>
        <button type="button" aria-haspopup="listbox">C Submode</button>
        <button type="button" aria-label="About Mode">ⓘ</button>
        <button type="button">Edit Mode</button>
      </>,
    );
    expect(trigger('Mode').textContent).toBe('A Mode');
  });

  it('finds a row whose chosen value starts with About', () => {
    render(<button type="button" aria-haspopup="listbox">About us Topic</button>);
    expect(trigger('Topic').textContent).toBe('About us Topic');
  });

  it("tells a select row from one whose label ends in the same words", () => {
    const options = [
      { value: 'a', label: 'Alpha' },
      { value: 'b', label: 'Normal' },
    ];
    render(
      <>
        <PropertyField kind="enum" control="select" label="Blend Mode" value="b" options={options} onChange={() => {}} />
        <PropertyField kind="enum" control="select" label="Mode" value="a" options={options} onChange={() => {}} />
      </>,
    );
    expect(trigger('Mode')).toHaveAccessibleName('Alpha Mode');
  });

  it('throws rather than open a longer label when the row is missing', () => {
    const options = [{ value: 'b', label: 'Normal' }];
    render(<PropertyField kind="enum" control="select" label="Blend Mode" value="b" options={options} onChange={() => {}} />);
    expect(() => trigger('Mode')).toThrow(/Mode/);
  });
});

describe('pick', () => {
  it('chooses from the listbox its row opened when another listbox is on the page', () => {
    const onChange = vi.fn();
    const options = [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
    ];
    render(
      <>
        <div role="listbox" aria-label="Layers">
          <div role="option" aria-selected="false" tabIndex={-1}>B</div>
        </div>
        <PropertyField kind="enum" control="select" label="Mode" value="a" options={options} onChange={onChange} />
      </>,
    );
    pick('Mode', 'B');
    expect(onChange).toHaveBeenCalledWith('b');
  });
});
