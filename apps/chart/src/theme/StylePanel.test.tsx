import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createScene, type RectPose } from '@weasel-js/core';
import { DIAGRAM_THEMES, addThemeRole, diagramScene, edgeIdOf, setDiagramColor, setDiagramStyle, withDiagramRegistry } from '@weasel-js/diagram';
import { iconsWrapper } from '@weasel-js/ui/testing/withIcons';
import type { ChartScene } from '../chartDocument';
import { StylePanel } from './StylePanel';

afterEach(cleanup);

const theme = DIAGRAM_THEMES.paper!;
const fillOf = (scene: ChartScene, id: string) =>
  (scene.get(id as never)!.data as { fill: { paint: { color: string } } }).fill.paint.color;

function setup(selected: readonly string[], before?: (scene: ChartScene) => void) {
  const scene = createScene({
    systemLayers: [{ id: 'main' }],
    initial: diagramScene({
      nodes: [{ id: 'a', lines: ['a'] }, { id: 'b', lines: ['b'] }, { id: 'h', rows: [{ kind: 'header', text: 'Title' }, { kind: 'label', text: 'one' }] }],
      edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'a', label: 'back' }],
    }, { theme, layout: 'none' }) as never,
    registry: withDiagramRegistry<RectPose>(),
  }) as unknown as ChartScene;
  before?.(scene);
  const view = render(<StylePanel scene={scene} selected={selected} theme={theme} />, { wrapper: iconsWrapper() });
  return { scene, rerender: () => view.rerender(<StylePanel scene={scene} selected={selected} theme={theme} />) };
}

describe('StylePanel', () => {
  it('asks for a selection when nothing styleable is selected', () => {
    setup([]);
    expect(screen.getByText('Select shapes or connectors to style them.')).toBeTruthy();
  });

  it("lists the theme's roles as swatches, the shapes' own held", () => {
    setup(['a']);
    const roles = screen.getAllByRole('radio');
    expect(roles.map((r) => r.getAttribute('aria-label') ?? r.textContent)).toEqual(['Default', 'Accent', 'Muted', 'Positive', 'Warning', 'Negative']);
    expect(roles[0]!.getAttribute('aria-checked')).toBe('true');
  });

  it('reads a role the theme no longer has as its default role, the one the shape is drawn in', () => {
    setup(['a', 'b'], (scene) => {
      const added = addThemeRole(theme, 'Gone');
      setDiagramStyle(scene, ['a'], added.id, { theme: added.theme });
    });
    const roles = screen.getAllByRole('radio');
    expect(roles[0]!.getAttribute('aria-checked')).toBe('true');
  });

  it('sets the role of every selected shape in one undo entry', () => {
    const { scene } = setup(['a', 'b']);
    act(() => { fireEvent.click(screen.getAllByRole('radio')[1]!); });
    expect(fillOf(scene, 'a')).toBe(theme.roles.accent!.fill);
    expect(fillOf(scene, 'b')).toBe(theme.roles.accent!.fill);
    scene.undo();
    expect(fillOf(scene, 'a')).toBe(theme.roles.default!.fill);
    expect(fillOf(scene, 'b')).toBe(theme.roles.default!.fill);
  });
  it("shows a header shape's text color, not its header's, and the color it is set to", () => {
    const { scene, rerender } = setup(['h']);
    const text = () => (screen.getByLabelText('Text') as HTMLInputElement).value;
    expect(text()).toBe(theme.roles.default!.text);
    setDiagramColor(scene, ['h'], 'text', '#ff0000');
    rerender();
    expect(text()).toBe('#ff0000');
  });

  it('shows a translucent color, with its opacity', () => {
    setup(['a', 'b'], (scene) => setDiagramColor(scene, ['a', 'b'], 'fill', '#ff000080'));
    expect((screen.getByLabelText('Fill') as HTMLInputElement).value).toBe('#ff0000');
    expect((screen.getByLabelText('Fill opacity') as HTMLInputElement).value).toBe('50');
  });

  it("sets the selected shapes' text size by hand, marking it the author's", () => {
    const { scene } = setup(['a']);
    const size = screen.getByRole('spinbutton', { name: 'Text size' }) as HTMLInputElement;
    expect(size.value).toBe('12');
    act(() => {
      fireEvent.change(size, { target: { value: '18' } });
      fireEvent.blur(size);
    });
    const row = scene.childrenOf('a' as never)[0]!;
    expect((scene.get(row)!.data as { style: { fontSize: number } }).style.fontSize).toBe(18);
    expect((scene.get('a' as never)!.data as { diagram: { ownFont?: string[] } }).diagram.ownFont).toEqual(['size']);
  });

  it("checks no role on a connector naming none, which is drawn in the theme's connector style", () => {
    const bare = edgeIdOf({ from: 'a', to: 'b' });
    setup([bare]);
    expect(screen.getAllByRole('radio').map((r) => r.getAttribute('aria-checked'))).not.toContain('true');
    cleanup();
    setup([bare], (scene) => setDiagramStyle(scene, [bare], theme.defaultRole, { theme }));
    expect(screen.getAllByRole('radio')[0]!.getAttribute('aria-checked')).toBe('true');
  });

  it('offers no text color or size on a connector with no label, and both once one has a label', () => {
    setup([edgeIdOf({ from: 'a', to: 'b' })]);
    expect((screen.getByRole('spinbutton', { name: 'Text size' }) as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText('Text') as HTMLInputElement).disabled).toBe(true);
    cleanup();
    setup([edgeIdOf({ from: 'b', to: 'a', label: 'back' })]);
    expect((screen.getByRole('spinbutton', { name: 'Text size' }) as HTMLInputElement).disabled).toBe(false);
    expect((screen.getByLabelText('Text') as HTMLInputElement).disabled).toBe(false);
  });
});
