import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen, waitFor } from '@testing-library/react';
import { composePatternTransform, decomposePatternTransform, type PatternPaint as PatternFill } from '@weasel-js/paint';
import { PatternPicker, seedImagePattern, seedPattern } from './PatternPicker';

function rotationInput(): HTMLInputElement {
  return screen.getByRole('spinbutton', { name: 'Rotation' }) as HTMLInputElement;
}

function commit(value: string): void {
  const input = rotationInput();
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
}

describe('PatternPicker rotation', () => {
  it('shows an untransformed pattern at 0°', () => {
    render(<PatternPicker value={seedPattern('hatch', '#123456')} color="#123456" onChange={() => {}} />);
    expect(rotationInput().value).toMatch(/^0/);
  });

  it('shows the rotation a transform carries, in degrees', () => {
    const value: PatternFill = {
      ...seedPattern('hatch', '#123456'),
      transform: composePatternTransform({ rotation: Math.PI / 4, scaleX: 2 }),
    };
    render(<PatternPicker value={value} color="#123456" onChange={() => {}} />);
    expect(rotationInput().value).toMatch(/^45/);
  });

  it('commits a rotation as the paint transform, keeping scale and skew', () => {
    const onChange = vi.fn();
    const value: PatternFill = {
      ...seedPattern('hatch', '#123456'),
      transform: composePatternTransform({ scaleX: 2, skewX: 0.2 }),
    };
    render(<PatternPicker value={value} color="#123456" onChange={onChange} />);
    commit('30');
    const next = onChange.mock.calls[0][0] as PatternFill;
    const parts = decomposePatternTransform(next.transform);
    expect(parts.rotation).toBeCloseTo(Math.PI / 6, 9);
    expect(parts.scaleX).toBeCloseTo(2, 9);
    expect(parts.skewX).toBeCloseTo(0.2, 9);
    expect(next).toMatchObject(seedPattern('hatch', '#123456'));
  });

  it('shows a rotation off the 15° step as it is', () => {
    const value: PatternFill = {
      ...seedPattern('hatch', '#123456'),
      transform: composePatternTransform({ rotation: Math.PI / 8 }),
    };
    render(<PatternPicker value={value} color="#123456" onChange={() => {}} />);
    expect(rotationInput().value).toMatch(/^22\.5/);
  });

  it('commits a typed rotation off the 15° step unchanged', () => {
    const onChange = vi.fn();
    render(<PatternPicker value={seedPattern('hatch', '#123456')} color="#123456" onChange={onChange} />);
    commit('20');
    const next = onChange.mock.calls[0][0] as PatternFill;
    expect(decomposePatternTransform(next.transform).rotation).toBeCloseTo((20 * Math.PI) / 180, 9);
  });

  it('steps the rotation by 15° on an arrow key', () => {
    const onChange = vi.fn();
    const value: PatternFill = {
      ...seedPattern('hatch', '#123456'),
      transform: composePatternTransform({ rotation: Math.PI / 9 }),
    };
    render(<PatternPicker value={value} color="#123456" onChange={onChange} />);
    fireEvent.keyDown(rotationInput(), { key: 'ArrowUp' });
    const next = onChange.mock.calls[0][0] as PatternFill;
    expect(decomposePatternTransform(next.transform).rotation).toBeCloseTo((35 * Math.PI) / 180, 9);
  });

  it('drops the transform when rotation returns to an identity', () => {
    const onChange = vi.fn();
    const value: PatternFill = {
      ...seedPattern('hatch', '#123456'),
      transform: composePatternTransform({ rotation: 1 }),
    };
    render(<PatternPicker value={value} color="#123456" onChange={onChange} />);
    commit('0');
    expect(onChange.mock.calls[0][0]).not.toHaveProperty('transform');
  });

  it('keeps the rotation across a tile pick', () => {
    const onChange = vi.fn();
    const transform = composePatternTransform({ rotation: 0.5 });
    const value: PatternFill = { ...seedPattern('hatch', '#123456'), transform };
    render(<PatternPicker value={value} color="#123456" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'dots' }));
    const next = onChange.mock.calls[0][0] as PatternFill;
    expect(next.kind).toBe('dots');
    expect(next.transform).toEqual(transform);
  });

  it('keeps the tile in use as it is when its pressed swatch is clicked', () => {
    const onChange = vi.fn();
    const value: PatternFill = { kind: 'chunks', color: '#123456', bg: '#ffffff', density: 0.7, units: 'bounds' };
    render(<PatternPicker value={value} color="#123456" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'chunks' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps the coordinate units and origin across a tile pick and an image upload', async () => {
    const onChange = vi.fn();
    const value: PatternFill = { ...seedPattern('hatch', '#123456'), units: 'world', origin: { x: 5, y: -3 } };
    render(
      <PatternPicker
        value={value}
        color="#123456"
        onChange={onChange}
        readImage={async () => ({ src: 'data:image/png;base64,AAAA', width: 4, height: 2 })}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'dots' }));
    expect(onChange.mock.calls[0][0]).toMatchObject({ kind: 'dots', units: 'world', origin: { x: 5, y: -3 } });
    fireEvent.change(screen.getByTestId('pattern-image-file'), { target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] } });
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(2));
    expect(onChange.mock.calls[1][0]).toMatchObject({ kind: 'image', units: 'world', origin: { x: 5, y: -3 } });
  });
});

describe('PatternPicker images', () => {
  const READ = { src: 'data:image/png;base64,AAAA', width: 400, height: 200 };

  function upload(): void {
    const input = screen.getByTestId('pattern-image-file') as HTMLInputElement;
    const file = new File(['x'], 'tile.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
  }

  it('commits a picked file as an image paint, its longest side at the default size', async () => {
    const onChange = vi.fn();
    const readImage = vi.fn(async () => READ);
    const transform = composePatternTransform({ rotation: 0.5 });
    render(
      <PatternPicker
        value={{ ...seedPattern('hatch', '#123456'), transform }}
        color="#123456"
        onChange={onChange}
        readImage={readImage}
      />,
    );
    upload();
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(readImage).toHaveBeenCalledWith(expect.objectContaining({ name: 'tile.png' }));
    expect(onChange.mock.calls[0][0]).toEqual({ ...seedImagePattern(READ), transform });
    expect(seedImagePattern(READ)).toMatchObject({ kind: 'image', width: 128, height: 64, units: 'bounds' });
  });

  it('keeps the paint\'s opacity across a tile pick and an image upload', async () => {
    const onChange = vi.fn();
    render(
      <PatternPicker
        value={{ ...seedPattern('hatch', '#123456'), opacity: 0.4 }}
        color="#123456"
        onChange={onChange}
        readImage={async () => READ}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'dots' }));
    expect(onChange.mock.calls[0][0]).toEqual({ ...seedPattern('dots', '#123456'), opacity: 0.4 });
    upload();
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(2));
    expect(onChange.mock.calls[1][0]).toEqual({ ...seedImagePattern(READ), opacity: 0.4 });
  });

  it('marks the image swatch as the one in use', () => {
    render(<PatternPicker value={seedImagePattern(READ)} color="#123456" onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'image' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'hatch' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('resizes an image tile by its longest side, keeping its proportions', () => {
    const onChange = vi.fn();
    render(<PatternPicker value={seedImagePattern(READ)} color="#123456" onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: 'S' }));
    expect(onChange.mock.calls[0][0]).toMatchObject({ kind: 'image', src: READ.src, width: 32, height: 16 });
  });

  it('scales an image with a side left out from the size it decodes to', async () => {
    vi.stubGlobal('Image', class {
      src = '';
      naturalWidth = 400;
      naturalHeight = 200;
      decode() { return Promise.resolve(); }
    });
    try {
      const onChange = vi.fn();
      render(<PatternPicker value={{ kind: 'image', src: READ.src }} color="#123456" onChange={onChange} />);
      await waitFor(() => expect(screen.getByRole('radio', { name: 'L' })).not.toBeDisabled());
      fireEvent.click(screen.getByRole('radio', { name: 'L' }));
      expect(onChange.mock.calls[0][0]).toMatchObject({ kind: 'image', width: 128, height: 64 });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('warns and changes nothing when a file cannot be read', async () => {
    const onChange = vi.fn();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <PatternPicker
        value={seedPattern('hatch', '#123456')}
        color="#123456"
        onChange={onChange}
        readImage={() => Promise.reject(new Error('not an image'))}
      />,
    );
    upload();
    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(onChange).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  describe('a read still in flight', () => {
    function reads() {
      const pending: { file: File; resolve: (r: typeof READ) => void }[] = [];
      const readImage = (file: File) => new Promise<typeof READ>((resolve) => { pending.push({ file, resolve }); });
      return { pending, readImage };
    }
    const settle = () => new Promise((r) => setTimeout(r, 0));

    it('gives way to a file picked after it, whichever finishes first', async () => {
      const onChange = vi.fn();
      const { pending, readImage } = reads();
      render(<PatternPicker value={seedPattern('hatch', '#123456')} color="#123456" onChange={onChange} readImage={readImage} />);
      upload();
      upload();
      pending[1]?.resolve({ ...READ, src: 'data:image/png;base64,BBBB' });
      await settle();
      pending[0]?.resolve(READ);
      await settle();
      expect(onChange.mock.calls.map((c) => c[0].src)).toEqual(['data:image/png;base64,BBBB']);
    });

    it('gives way to a tile picked while it reads', async () => {
      const onChange = vi.fn();
      const { pending, readImage } = reads();
      render(<PatternPicker value={seedPattern('hatch', '#123456')} color="#123456" onChange={onChange} readImage={readImage} />);
      upload();
      fireEvent.click(screen.getByRole('button', { name: 'dots' }));
      pending[0]?.resolve(READ);
      await settle();
      expect(onChange.mock.calls.map((c) => c[0].kind)).toEqual(['dots']);
    });

    it('commits nothing when the picker is held before the read finishes', async () => {
      const onChange = vi.fn();
      const { pending, readImage } = reads();
      const el = (disabled: boolean) => (
        <PatternPicker value={seedPattern('hatch', '#123456')} color="#123456" onChange={onChange} readImage={readImage} disabled={disabled} />
      );
      const { rerender } = render(el(false));
      upload();
      rerender(el(true));
      pending[0]?.resolve(READ);
      await settle();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('commits through the onChange of the render the read finishes in', async () => {
      const first = vi.fn();
      const second = vi.fn();
      const { pending, readImage } = reads();
      const el = (onChange: () => void) => (
        <PatternPicker value={seedPattern('hatch', '#123456')} color="#123456" onChange={onChange} readImage={readImage} />
      );
      const { rerender } = render(el(first));
      upload();
      rerender(el(second));
      pending[0]?.resolve(READ);
      await settle();
      expect(first).not.toHaveBeenCalled();
      expect(second).toHaveBeenCalledTimes(1);
    });

    it('commits nothing once the picker has unmounted', async () => {
      const onChange = vi.fn();
      const { pending, readImage } = reads();
      const { unmount } = render(
        <PatternPicker value={seedPattern('hatch', '#123456')} color="#123456" onChange={onChange} readImage={readImage} />,
      );
      upload();
      unmount();
      pending[0]?.resolve(READ);
      await settle();
      expect(onChange).not.toHaveBeenCalled();
    });
  });
});

describe('PatternPicker on a texture paint', () => {
  it('lights no size and holds the size bar, since it has no size to set', () => {
    const onChange = vi.fn();
    const value = { kind: 'texture', texture: 'tex' } as unknown as PatternFill;
    render(<PatternPicker value={value} color="#123456" onChange={onChange} />);
    const sizes = screen.getAllByRole('radio');
    expect(sizes.map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'false', 'false', 'false']);
    fireEvent.click(screen.getByRole('radio', { name: 'L' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: 'L' })).toBeDisabled();
  });
});
