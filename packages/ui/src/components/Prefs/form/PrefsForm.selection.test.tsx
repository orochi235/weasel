import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrefsForm } from './PrefsForm';
import { MARKED, shownPath } from '../schemaReads/selection';
import { isApplePlatform } from '@weasel-js/gestures';

const MOD = isApplePlatform() ? { metaKey: true } : { ctrlKey: true };

afterEach(cleanup);

const SCHEMA: PrefGroup = {
  name: 'Preferences',
  children: {
    canvas: { name: 'Canvas', children: {
      showGrid: { kind: 'boolean', name: 'Show grid', description: '', default: true },
      snapping: { name: 'Snapping', children: {
        enabled: { kind: 'boolean', name: 'Enabled', description: '', default: true },
      } },
    } },
    io: { name: 'Import / Export', children: {
      author: { kind: 'string', name: 'Author', description: '', default: '' },
      stroke: { kind: 'object', name: 'Stroke', description: '', default: {}, children: {
        width: { kind: 'number', name: 'Width', description: '', default: 1 },
      } },
    } },
  },
};

const marked = (container: HTMLElement) =>
  [...container.querySelectorAll(MARKED)].map((el) => el.getAttribute('data-pref-path'));

describe('shownPath', () => {
  it('is the path of a leaf or a group, the leaf a field lies inside, and null for one the schema lacks', () => {
    expect(shownPath(SCHEMA, 'canvas.showGrid')).toBe('canvas.showGrid');
    expect(shownPath(SCHEMA, 'canvas.snapping')).toBe('canvas.snapping');
    expect(shownPath(SCHEMA, 'io.stroke.width')).toBe('io.stroke');
    expect(shownPath(SCHEMA, 'canvas.gone')).toBeNull();
    expect(shownPath(SCHEMA, undefined)).toBeNull();
  });
});

describe('the root as the selected path', () => {
  const LOOSE: PrefGroup = { ...SCHEMA, children: {
    compact: { kind: 'boolean', name: 'Compact', description: '', default: false }, ...SCHEMA.children,
  } };

  it('opens and marks the page of the root\'s own settings in a rail', () => {
    const form = (selected: string[]) => <PrefsForm schema={LOOSE} layout="rail" onChange={() => {}} selected={selected} />;
    const { container, rerender } = render(form(['io.author']));
    rerender(form(['']));
    expect(container.querySelector('[data-pref-rail=""]')).toHaveAttribute('aria-current', 'page');
    expect(container.querySelector(MARKED)).toHaveTextContent('Preferences');
    expect(marked(container)).toEqual([null]);
  });

  it('clears a filter that hides that page', () => {
    const form = (selected: string[]) => <PrefsForm schema={LOOSE} layout="rail" filterable onChange={() => {}} selected={selected} />;
    const { container, rerender } = render(form([]));
    const filter = screen.getByRole('textbox', { name: 'Filter Preferences' });
    fireEvent.change(filter, { target: { value: 'author' } });
    rerender(form(['']));
    expect(filter).toHaveValue('');
    expect(container.querySelectorAll(MARKED)).toHaveLength(1);
  });

  it('marks nothing where the form draws no such page', () => {
    const { container, rerender } = render(<PrefsForm schema={LOOSE} onChange={() => {}} selected={['']} />);
    expect(marked(container)).toEqual([]);
    rerender(<PrefsForm schema={SCHEMA} layout="rail" onChange={() => {}} selected={['']} />);
    expect(marked(container)).toEqual([]);
  });
});

it('shows every row again when its owner takes the filter field away', () => {
  const { rerender } = render(<PrefsForm schema={SCHEMA} filterable onChange={() => {}} />);
  fireEvent.change(screen.getByRole('textbox', { name: 'Filter Preferences' }), { target: { value: 'author' } });
  expect(screen.queryByRole('checkbox', { name: 'Show grid' })).not.toBeInTheDocument();
  rerender(<PrefsForm schema={SCHEMA} onChange={() => {}} />);
  expect(screen.getByRole('checkbox', { name: 'Show grid' })).toBeInTheDocument();
});

describe('a selected path', () => {
  it('clears a filter that hides it, so the row comes into view', () => {
    const { container, rerender } = render(<PrefsForm schema={SCHEMA} filterable onChange={() => {}} selected={[]} />);
    const filter = screen.getByRole('textbox', { name: 'Filter Preferences' });
    fireEvent.change(filter, { target: { value: 'author' } });
    rerender(<PrefsForm schema={SCHEMA} filterable onChange={() => {}} selected={['io.author']} />);
    expect(filter).toHaveValue('author');
    rerender(<PrefsForm schema={SCHEMA} filterable onChange={() => {}} selected={['canvas.showGrid']} />);
    expect(screen.getByRole('textbox', { name: 'Filter Preferences' })).toHaveValue('');
    expect(marked(container)).toEqual(['canvas.showGrid']);
  });

  it('marks the row or group it names', () => {
    const { container, rerender } = render(<PrefsForm schema={SCHEMA} onChange={() => {}} selected={['canvas.showGrid']} />);
    expect(marked(container)).toEqual(['canvas.showGrid']);
    rerender(<PrefsForm schema={SCHEMA} onChange={() => {}} selected={['canvas.snapping']} />);
    expect(marked(container)).toEqual(['canvas.snapping']);
    rerender(<PrefsForm schema={SCHEMA} onChange={() => {}} selected={['nowhere']} />);
    expect(marked(container)).toEqual([]);
  });

  it('opens the rail group that holds it, and leaves the reader free to open another afterward', () => {
    const { container, rerender } = render(<PrefsForm layout="rail" schema={SCHEMA} onChange={() => {}} />);
    expect(screen.queryByText('Author')).toBeNull();
    rerender(<PrefsForm layout="rail" schema={SCHEMA} onChange={() => {}} selected={['io.author']} />);
    expect(screen.getByText('Author')).toBeInTheDocument();
    expect(marked(container)).toEqual(['io.author']);
    fireEvent.click(screen.getByRole('button', { name: /Canvas/ }));
    expect(screen.getByText('Show grid')).toBeInTheDocument();
    expect(screen.queryByText('Author')).toBeNull();
  });

  it('scrolls to it when it changes, but not when the reader picked it here', () => {
    const scrolled: Array<string | null> = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function scrollIntoView(this: Element) { scrolled.push(this.getAttribute('data-pref-path')); };
    try {
      const onSelect = vi.fn();
      const view = (selected?: string) => <PrefsForm schema={SCHEMA} onChange={() => {}} selected={selected === undefined ? undefined : [selected]} onSelect={onSelect} />;
      const { rerender } = render(view());
      rerender(view('io.author'));
      expect(scrolled).toEqual(['io.author']);
      fireEvent.pointerDown(screen.getByText('Show grid'));
      expect(onSelect).toHaveBeenLastCalledWith('canvas.showGrid', { toggle: false });
      rerender(view('canvas.showGrid'));
      expect(scrolled).toEqual(['io.author']);
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });
});

it('scrolls nowhere when a Cmd press drops the last selected row and an earlier one becomes the last', () => {
  const scrolled: Array<string | null> = [];
  const original = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function scrollIntoView(this: Element) { scrolled.push(this.getAttribute('data-pref-path')); };
  try {
    const onSelect = vi.fn();
    const view = (selected: string[]) => <PrefsForm schema={SCHEMA} onChange={() => {}} selected={selected} onSelect={onSelect} />;
    const { rerender } = render(view(['canvas.showGrid']));
    fireEvent.pointerDown(screen.getByText('Author'), { ...MOD });
    rerender(view(['canvas.showGrid', 'io.author']));
    fireEvent.pointerDown(screen.getByText('Author'), { ...MOD });
    expect(onSelect).toHaveBeenLastCalledWith('io.author', { toggle: true });
    scrolled.length = 0;
    rerender(view(['canvas.showGrid']));
    expect(scrolled).toEqual([]);
    fireEvent.pointerDown(screen.getByText('Author'), { ...MOD });
    rerender(view(['canvas.showGrid', 'io.author']));
    rerender(view(['canvas.showGrid', 'io.author', 'canvas.snapping']));
    expect(scrolled).toEqual(['canvas.snapping']);
  } finally {
    Element.prototype.scrollIntoView = original;
  }
});

describe('a run of tabs', () => {
  const TABS: PrefGroup = {
    name: 'Preferences',
    children: {
      light: { name: 'Light', as: 'tab', children: { ink: { kind: 'string', name: 'Ink', description: '', default: '' } } },
      dark: { name: 'Dark', as: 'tab', children: { glow: { kind: 'string', name: 'Glow', description: '', default: '' } } },
    },
  };

  it('marks nothing while nothing is selected, the open tab included', () => {
    const { container } = render(<PrefsForm layout="rail" schema={TABS} onChange={() => {}} />);
    expect(screen.getByRole('tab', { name: 'Light' })).toHaveAttribute('data-pref-path', 'light');
    expect(marked(container)).toEqual([]);
  });

  it('reports a Cmd or Ctrl press of a tab as a toggle, and a plain press as a pick, once each', () => {
    const onSelect = vi.fn();
    render(<PrefsForm layout="rail" schema={TABS} onChange={() => {}} selected={['light']} onSelect={onSelect} />);
    fireEvent.pointerDown(screen.getByRole('tab', { name: 'Dark' }), { ...MOD, button: 0, pointerType: 'mouse' });
    expect(onSelect.mock.calls).toEqual([['dark', { toggle: true }]]);
    fireEvent.pointerDown(screen.getByRole('tab', { name: 'Light' }), { ...MOD, button: 0, pointerType: 'mouse' });
    expect(onSelect.mock.calls.at(-1)).toEqual(['light', { toggle: true }]);
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it("scrolls to an open tab's panel, which carries its mark, when the tab is selected from outside", () => {
    const roles: Array<string | null> = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function scrollIntoView(this: Element) { roles.push(this.getAttribute('role')); };
    try {
      const { rerender } = render(<PrefsForm layout="rail" schema={TABS} onChange={() => {}} selected={[]} />);
      fireEvent.click(screen.getByRole('tab', { name: 'Dark' }));
      roles.length = 0;
      rerender(<PrefsForm layout="rail" schema={TABS} onChange={() => {}} selected={['dark']} />);
      expect(roles).toEqual(['tabpanel']);
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it('marks a selected tab on its panel while it is open, and on the tab once the reader leaves it', () => {
    const { container } = render(<PrefsForm layout="rail" schema={TABS} onChange={() => {}} selected={['dark']} />);
    expect(marked(container).length).toBe(1);
    expect(container.querySelector(MARKED)).toHaveAttribute('role', 'tabpanel');
    fireEvent.click(screen.getByRole('tab', { name: 'Light' }));
    expect(marked(container)).toEqual(['dark']);
    expect(container.querySelector(MARKED)).toHaveAttribute('role', 'tab');
  });
});

describe('onSelect', () => {
  it('reports the row pressed, and the group when the press lands on its heading', () => {
    const onSelect = vi.fn();
    render(<PrefsForm layout="rail" schema={SCHEMA} onChange={() => {}} onSelect={onSelect} />);
    fireEvent.pointerDown(screen.getByText('Enabled'));
    expect(onSelect).toHaveBeenLastCalledWith('canvas.snapping.enabled', { toggle: false });
    fireEvent.pointerDown(screen.getByRole('heading', { name: 'Snapping' }));
    expect(onSelect).toHaveBeenLastCalledWith('canvas.snapping', { toggle: false });
  });

  it('reports the group whose rail entry is pressed', () => {
    const onSelect = vi.fn();
    render(<PrefsForm layout="rail" schema={SCHEMA} onChange={() => {}} onSelect={onSelect} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Import / Export' }));
    expect(onSelect).toHaveBeenLastCalledWith('io', { toggle: false });
  });

  it('reports the root, as the empty path, from the rail entry for its own leaves', () => {
    const onSelect = vi.fn();
    const schema: PrefGroup = {
      name: 'Preferences',
      children: { ...SCHEMA.children, loose: { kind: 'boolean', name: 'Loose', description: '', default: false } },
    };
    render(<PrefsForm layout="rail" schema={schema} selected={['io']} onChange={() => {}} onSelect={onSelect} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Preferences' }));
    expect(onSelect).toHaveBeenLastCalledWith('', { toggle: false });
  });

  it('includes the loose root page as a shift-selection anchor', () => {
    const onSelect = vi.fn();
    const schema: PrefGroup = {
      name: 'Preferences',
      children: {
        first: { kind: 'boolean', name: 'First', description: '', default: false },
        last: { kind: 'boolean', name: 'Last', description: '', default: false },
      },
    };
    render(<PrefsForm layout="rail" schema={schema} selected={['']} onChange={() => {}} onSelect={onSelect} />);
    fireEvent.pointerDown(screen.getByRole('checkbox', { name: 'Last' }), { shiftKey: true });
    expect(onSelect.mock.calls).toEqual([['last', { toggle: false, range: ['', 'first', 'last'] }]]);
  });

  it('keeps the selection when a canceled press is followed by keyboard activation', () => {
    const onSelect = vi.fn();
    render(<PrefsForm schema={SCHEMA} selected={['canvas.showGrid', 'canvas.snapping.enabled']} onChange={() => {}} onSelect={onSelect} />);
    const box = screen.getByRole('checkbox', { name: 'Show grid' });
    fireEvent.pointerDown(box);
    fireEvent.pointerUp(document.body);
    fireEvent.click(box, { detail: 0 });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('reports focus into a row whose last press ended without a click', () => {
    const onSelect = vi.fn();
    render(<PrefsForm schema={SCHEMA} onChange={() => {}} onSelect={onSelect} />);
    // A press that becomes a drag: the pointer comes up somewhere else and no click follows.
    fireEvent.pointerDown(screen.getByText('Show grid'));
    fireEvent.pointerUp(document.body);
    onSelect.mockClear();
    fireEvent.focus(screen.getByRole('checkbox', { name: 'Show grid' }));
    expect(onSelect).toHaveBeenCalledWith('canvas.showGrid', { toggle: false });
  });

  it('keeps a press held while another pointer is released', () => {
    const onSelect = vi.fn();
    render(<PrefsForm schema={SCHEMA} onChange={() => {}} onSelect={onSelect} />);
    fireEvent.pointerDown(screen.getByText('Show grid'), { pointerId: 1 });
    fireEvent.pointerUp(document.body, { pointerId: 2 });
    fireEvent.focus(screen.getByRole('checkbox', { name: 'Show grid' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(document.body, { pointerId: 1 });
    fireEvent.focus(screen.getByRole('checkbox', { name: 'Show grid' }));
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it('does not report the focus a press causes as a second pick', () => {
    const onSelect = vi.fn();
    render(<PrefsForm schema={SCHEMA} onChange={() => {}} onSelect={onSelect} />);
    fireEvent.pointerDown(screen.getByText('Show grid'));
    fireEvent.focus(screen.getByRole('checkbox', { name: 'Show grid' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});

it('marks the rows of a selected fragment, which has no box of its own, and not the fragment', () => {
  const schema: PrefGroup = {
    name: 'Preferences',
    children: {
      look: { name: 'Look', as: 'fragment', children: {
        a: { kind: 'boolean', name: 'A', description: '', default: false },
        b: { kind: 'boolean', name: 'B', description: '', default: false },
      } },
    },
  };
  const { container } = render(<PrefsForm schema={schema} onChange={() => {}} selected={['look']} />);
  expect(marked(container)).toEqual(['look.a', 'look.b']);
});
