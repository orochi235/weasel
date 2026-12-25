import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, act, screen } from '@testing-library/react';
import { Button } from './Button';
import { ControlSizeScope } from '../ControlSize';

describe('Button', () => {
  it('renders children and fires onClick', () => {
    const onClick = vi.fn();
    const { getByRole } = render(<Button onClick={onClick}>Save</Button>);
    const btn = getByRole('button');
    expect(btn.textContent).toContain('Save');
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does not fire onClick when disabled', () => {
    const onClick = vi.fn();
    const { getByRole } = render(
      <Button onClick={onClick} disabled>Save</Button>,
    );
    fireEvent.click(getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('sets aria-busy when loading', () => {
    const { getByRole } = render(<Button loading>Saving…</Button>);
    expect(getByRole('button').getAttribute('aria-busy')).toBe('true');
  });

  it('omits aria-busy when not loading', () => {
    const { getByRole } = render(<Button>Save</Button>);
    expect(getByRole('button').getAttribute('aria-busy')).toBeNull();
  });

  it('defaults type to "button"', () => {
    const { getByRole } = render(<Button>Save</Button>);
    expect(getByRole('button').getAttribute('type')).toBe('button');
  });

  it('honors explicit type', () => {
    const { getByRole } = render(<Button type="submit">Submit</Button>);
    expect(getByRole('button').getAttribute('type')).toBe('submit');
  });

  it('applies variant and size classes', () => {
    const { getByRole } = render(
      <Button stance="confirm" size="sm">P</Button>,
    );
    const cls = getByRole('button').className;
    expect(cls).toMatch(/variant_solid/);
    expect(cls).toMatch(/size_sm/);
  });

  it('draws at xs only when given it, over any scope', () => {
    const { getAllByRole } = render(
      <ControlSizeScope size="sm">
        <Button size="xs">X</Button>
        <Button>S</Button>
      </ControlSizeScope>,
    );
    const [xs, scoped] = getAllByRole('button');
    expect(xs!.className).toMatch(/size_xs/);
    expect(scoped!.className).toMatch(/size_sm/);
  });

  it('iconOnly requires ariaLabel and applies aria-label', () => {
    const { getByRole } = render(
      <Button iconOnly aria-label="Add"><span>+</span></Button>,
    );
    const btn = getByRole('button');
    expect(btn.getAttribute('aria-label')).toBe('Add');
    expect(btn.className).toMatch(/iconOnly/);
  });

  it('renders leading and trailing icons', () => {
    const { getByRole } = render(
      <Button
        leadingIcon={<span data-testid="lead">L</span>}
        trailingIcon={<span data-testid="trail">T</span>}
      >
        Mid
      </Button>,
    );
    const btn = getByRole('button');
    expect(btn.querySelector('[data-testid="lead"]')).not.toBeNull();
    expect(btn.querySelector('[data-testid="trail"]')).not.toBeNull();
  });

  it('replaces leading icon with spinner when loading', () => {
    const { getByRole } = render(
      <Button loading leadingIcon={<span data-testid="lead">L</span>}>Saving</Button>,
    );
    const btn = getByRole('button');
    expect(btn.querySelector('[data-testid="lead"]')).toBeNull();
    expect(btn.querySelector('svg')).not.toBeNull();
  });

  it('applies fullWidth class when set', () => {
    const { getByRole } = render(<Button fullWidth>X</Button>);
    expect(getByRole('button').className).toMatch(/fullWidth/);
  });

  it('reports a pressed state only when it is a toggle', () => {
    const { getByRole, rerender } = render(<Button pressed={false}>Legend</Button>);
    expect(getByRole('button').getAttribute('aria-pressed')).toBe('false');
    rerender(<Button pressed>Legend</Button>);
    expect(getByRole('button').getAttribute('aria-pressed')).toBe('true');
    // An action button must announce none at all -- `false` reads as a toggle
    // that happens to be off.
    rerender(<Button>Save</Button>);
    expect(getByRole('button').getAttribute('aria-pressed')).toBeNull();
  });

  it('lets its label give up width on one line, as measureButton lays it out', () => {
    const css = readFileSync(resolve(__dirname, 'Button.module.css'), 'utf8');
    const body = css.match(/\n\.label\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(body).toMatch(/min-width:\s*0;/);
    expect(body).toMatch(/white-space:\s*nowrap;/);
    expect(body).toMatch(/text-overflow:\s*ellipsis;/);
  });

  describe('link variant', () => {
    const css = readFileSync(resolve(__dirname, 'Button.module.css'), 'utf8');
    const rule = (sel: string) => {
      const m = css.match(new RegExp(`(^|\\n)${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
      return m?.[2] ?? '';
    };

    it('renders a real button with the link variant class', () => {
      const onClick = vi.fn();
      const { getByRole } = render(<Button variant="link" onClick={onClick}>open</Button>);
      const btn = getByRole('button');
      expect(btn.className).toMatch(/variant_link/);
      fireEvent.click(btn);
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('paints its text with the accent-as-text token, not the accent fill', () => {
      const body = rule('.variant_link');
      expect(css).toMatch(/--btn-link-fg:\s*var\(--wzl-emphasis-fg, var\(--wzl-accent-fg\)\)/);
      expect(body).not.toMatch(/--wzl-accent\)/);
    });

    it('drops the control box so it sits in running text', () => {
      const body = rule('.variant_link');
      expect(body).toMatch(/height:\s*auto/);
      expect(body).toMatch(/padding:\s*0/);
      expect(body).toMatch(/background:\s*transparent/);
      expect(body).toMatch(/font:\s*inherit/);
      expect(css).toMatch(/\.variant_link::before\s*\{\s*display:\s*none/);
    });

    it('names its grade, and says nothing when left on the default accent', () => {
      const { getAllByRole } = render(
        <>
          <Button variant="link" grade="danger">remove</Button>
          <Button variant="link">open</Button>
        </>,
      );
      const [danger, plain] = getAllByRole('button');
      expect(danger.getAttribute('data-grade')).toBe('danger');
      expect(danger.hasAttribute('data-tint')).toBe(false);
      expect(plain.hasAttribute('data-grade')).toBe(false);
    });

    it('takes a tint beside its grade, merged with its own style', () => {
      const { getByRole } = render(
        <Button variant="link" grade="danger" tint={1} style={{ marginLeft: 4 }}>remove</Button>,
      );
      const el = getByRole('button');
      expect(el.dataset.grade).toBe('danger');
      expect(el.dataset.tint).toBe('1');
      expect(el.style.getPropertyValue('--wzl-tint')).not.toBe('');
      expect(el.style.marginLeft).toBe('4px');
    });

    it('paints a tint or a stance accent over the grade and emphasis', () => {
      expect(rule('.variant_link')).toMatch(/color:\s*var\(--_s-accent, var\(--btn-link-fg\)\)/);
      expect(css).not.toMatch(/\[data-tone='/);
    });

    it('takes the confirm stance in place of a primary variant', () => {
      const { getByRole } = render(<Button stance="confirm">Go</Button>);
      expect(getByRole('button').dataset.stance).toBe('confirm');
    });

    it('colors a link from emphasis and grade, falling back to the accent', () => {
      expect(css).toMatch(/\.variant_link\s*\{[^}]*--btn-link-fg:\s*var\(--wzl-emphasis-fg, var\(--wzl-accent-fg\)\)/);
      expect(css).toMatch(/\.button\[data-grade\]\s*\{\s*--_s-accent:\s*var\(--wzl-tint, var\(--wzl-grade\)\)/);
      expect(css).not.toMatch(/--btn-link-fg:\s*var\(--wzl-grade\)/);
    });
  });
});

describe('a Button labeled by a generator', () => {
  it('renders the label it measured, its fragments read once', () => {
    function* parts() { yield 'Sa'; yield 've'; }
    render(<Button leadingIcon={<i />}>{parts()}</Button>);
    expect(screen.getByRole('button', { name: 'Save' }).children).toHaveLength(2);
  });
});

/** Enter keyboard modality, then focus — RAC only opens tooltips on focus-visible. */
function keyboardFocus(el: HTMLElement) {
  fireEvent.keyDown(document.body, { key: 'Tab' });
  act(() => el.focus());
}

describe('Button DOM passthrough', () => {
  it('forwards id and data attributes to the button', () => {
    render(<Button id="save" data-testid="save-btn" data-kind="primary">Save</Button>);
    const btn = screen.getByTestId('save-btn');
    expect(btn.id).toBe('save');
    expect(btn.dataset.kind).toBe('primary');
  });

  it('keeps its own appearance attributes over a passed one', () => {
    render(<Button stance="confirm" data-stance="danger">Go</Button>);
    expect(screen.getByRole('button').getAttribute('data-stance')).toBe('confirm');
  });
});

describe('Button tooltip', () => {
  it('shows the shortcut after a string label', () => {
    render(<Button shortcut="⌘S">Save</Button>);
    const btn = screen.getByRole('button', { name: 'Save' });
    keyboardFocus(btn);
    const tip = screen.getByRole('tooltip');
    expect(tip.textContent).toContain('Save (⌘S)');
    expect(btn.getAttribute('aria-describedby')).toBe(tip.id);
  });

  it('names an icon-only button by ariaLabel', () => {
    render(<Button iconOnly aria-label="Undo" shortcut="⌘Z"><svg /></Button>);
    keyboardFocus(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('tooltip').textContent).toContain('Undo (⌘Z)');
  });

  it('lets tooltip replace the default text', () => {
    render(<Button tooltip="Write to disk" shortcut="⌘S">Save</Button>);
    keyboardFocus(screen.getByRole('button'));
    expect(screen.getByRole('tooltip').textContent).toContain('Write to disk');
  });

  it('adds no tooltip without either field', () => {
    render(<Button>Save</Button>);
    const btn = screen.getByRole('button');
    keyboardFocus(btn);
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(btn.getAttribute('aria-describedby')).toBeNull();
  });
});

describe('a disabled Button', () => {
  it('stays focusable with a reason, read in the tooltip and as its description', () => {
    render(<Button disabled disabledReason="Nothing has changed">Save</Button>);
    const btn = screen.getByRole('button', { name: 'Save' });
    expect(btn).not.toBeDisabled();
    expect(btn).toHaveAttribute('aria-disabled', 'true');
    expect(btn).toHaveAttribute('aria-description', 'Nothing has changed');
    keyboardFocus(btn);
    const tip = screen.getByRole('tooltip');
    expect(tip.textContent).toContain('Save: Nothing has changed');
    expect(btn.getAttribute('aria-describedby')).toBe(tip.id);
  });

  it('ignores presses and submits nothing while it explains itself', () => {
    const onClick = vi.fn();
    const onSubmit = vi.fn((e: { preventDefault(): void }) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit" onClick={onClick} disabled disabledReason="Fill in a name">Create</Button>
      </form>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(onClick).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('stays natively disabled with no reason, its tooltip off', () => {
    render(<Button disabled shortcut="⌘S">Save</Button>);
    const btn = screen.getByRole('button', { name: 'Save' });
    expect(btn).toBeDisabled();
    expect(btn).not.toHaveAttribute('aria-disabled');
    keyboardFocus(btn);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});

describe('the Button stories', () => {
  it('offer every size in the size control', async () => {
    const { default: meta } = await import('./Button.stories');
    expect(meta.argTypes?.size?.options).toEqual(['xs', 'sm', 'md']);
  });

  it('offer no iconOnly control, which would turn a text label into an icon', async () => {
    const { default: meta } = await import('./Button.stories');
    expect(meta.argTypes?.iconOnly).toEqual({ table: { disable: true } });
    expect(meta.render).toBeUndefined();
  });
});

describe('Button stylesheet selectors', () => {
  const css = readFileSync(resolve(__dirname, 'Button.module.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  /** The selector of the rule whose body holds `decl`. */
  const selectorOf = (decl: string) => {
    const at = css.indexOf(decl);
    const open = css.lastIndexOf('{', at);
    return css.slice(css.lastIndexOf('}', open) + 1, open).trim();
  };
  const el = (classes: string, attrs: Record<string, string> = {}) => {
    const b = document.createElement('button');
    b.className = classes;
    for (const [k, v] of Object.entries(attrs)) b.setAttribute(k, v);
    return b;
  };

  it('leaves every part of a disabled or readonly button alone when pressed', () => {
    const active = [...css.matchAll(/(^|\})([^{}]*:active[^{}]*)\{/g)].flatMap((m) => m[2]!.split(/,(?![^(]*\))/)).map((s) => s.trim());
    expect(active.length).toBeGreaterThan(4);
    for (const sel of active) {
      const at = sel.replace(/:active/g, '').replace(/::before|::after/g, '');
      const attrs: Record<string, string> = /data-stance='confirm'/.test(sel) ? { 'data-stance': 'confirm' } : {};
      const variant = sel.match(/\.(variant_\w+)/)?.[1] ?? '';
      expect([sel, el(`button ${variant}`, attrs).matches(at)]).toEqual([sel, true]);
      for (const off of ['data-disabled', 'data-readonly', 'disabled']) {
        expect([sel, off, el(`button ${variant}`, { ...attrs, [off]: '' }).matches(at)]).toEqual([sel, off, false]);
      }
    }
  });

  it('dims a pressed confirm button, and only a pressed one', () => {
    const sel = selectorOf('filter: brightness(0.92)');
    expect(el('button variant_solid pressed', { 'data-stance': 'confirm' }).matches(sel)).toBe(true);
    expect(el('button variant_solid', { 'data-stance': 'confirm' }).matches(sel)).toBe(false);
    expect(el('button variant_solid pressed', { 'data-stance': 'confirm', 'data-disabled': '' }).matches(sel)).toBe(false);
  });

  it('clips an icon slot at the size it reserves, text included, and leaves the spinner slot alone', () => {
    const sel = selectorOf('overflow: clip; }');
    expect(el('iconSlot').matches(sel)).toBe(true);
    expect(el('spinnerSlot').matches(sel)).toBe(false);
  });

  it('keeps a held graded ghost on its pressed bevel when hovered', () => {
    const sel = selectorOf('box-shadow: inset 0 0 0 1px var(--_s-accent)').replace(/:hover/g, '');
    expect(el('button variant_ghost', { 'data-grade': 'danger' }).matches(sel)).toBe(true);
    expect(el('button variant_ghost pressed', { 'data-grade': 'danger' }).matches(sel)).toBe(false);
  });

  it('spaces a link button\'s parts by the gap a boxed button keeps between them', () => {
    const sel = selectorOf('margin-inline-start: var(--wzl-space-3)');
    const button = el('button variant_link');
    const [lead, label] = [document.createElement('span'), document.createElement('span')];
    button.append(lead, label);
    expect(label.matches(sel)).toBe(true);
    expect(lead.matches(sel)).toBe(false);
    expect(css).toMatch(/\.button\s*\{[^}]*gap:\s*var\(--wzl-space-3\)/);
  });
});

describe('a Button icon beside a visible label', () => {
  const titled = (title: string) => <svg role="img" aria-label={title}><title>{title}</title></svg>;

  it('is left out of the accessible name, leading and trailing', () => {
    render(<Button leadingIcon={titled('Plus')} trailingIcon={titled('Chevron')}>Add layer</Button>);
    expect(screen.getByRole('button', { name: 'Add layer' })).toBeTruthy();
  });

  it('stays exposed when there is no label to name the button', () => {
    render(<Button leadingIcon={titled('Plus')} />);
    expect(screen.getByRole('button', { name: 'Plus' })).toBeTruthy();
  });

  it('leaves an icon-only button\'s icon alone', () => {
    const { container } = render(<Button iconOnly aria-label="Add">{titled('Plus')}</Button>);
    expect(container.querySelector('[aria-hidden]')).toBeNull();
  });
});
