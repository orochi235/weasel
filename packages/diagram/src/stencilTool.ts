/**
 * Drawing stencils: one tool per stencil, each a declarative shell binding a
 * drag to core's `insert` action, and the `insert` dep that builds the body.
 */
import { useMemo } from 'react';
import { commitOps, defineTool, insertLayerOf, createCommitSelectionOps, insertSite, scenePoseFrame, useDepRegistry, useDepSource, useLatest, type ActionDeps, type InsertDep, type NodeId, type Op, type PoseComposition, type RectPose, type Tool } from '@weasel-js/core';
import type { MeasureRowText } from './body';
import { diagramDropParentAt, type DropParentScene } from './containers/canDropInto';
import { containerBuild, type ContainerStencil } from './containers/containerStencils';
import type { NodeStyle } from './dataTypes';
import { stencilInsertOps, stencilIdOf, stencilKind, type DiagramStencil } from './stencil';
import { firstSight } from './firstSight';
import { diagramThemeOf, roleStyle } from './theme/resolve';
import { isDev } from '@weasel-js/registry';
import type { DiagramTheme } from './theme/types';
import { INSERT_DRAG_MODS, INSERT_REPOSITION_BINDING } from '@weasel-js/editing';
import type { Rect } from '@weasel-js/geom';

/** The tool that draws `stencil`, a shape's or a container's: its id is the stencil's insert kind. */
export function createStencilTool(stencil: Pick<DiagramStencil, 'id' | 'label' | 'description' | 'icon'>): Tool {
  return defineTool({
    id: stencilKind(stencil.id),
    hookName: 'useStencilTool',
    capabilities: ['shape.create'],
    cursor: 'crosshair',
    presentation: {
      label: stencil.label, ...(stencil.description ? { description: stencil.description } : {}), icon: stencil.icon, group: 'stencil',
    },
    bindings: [
      { spec: { kind: 'drag', mods: INSERT_DRAG_MODS }, actionId: 'insert', opts: { id: `${stencilKind(stencil.id)}.drag`, params: { kind: stencilKind(stencil.id) } } },
      INSERT_REPOSITION_BINDING,
    ],
  });
}

/** {@link createStencilTool}, rebuilt only when the stencil changes. */
export function useStencilTool(stencil: Pick<DiagramStencil, 'id' | 'label' | 'description' | 'icon'>): Tool {
  return useMemo(() => createStencilTool(stencil), [stencil]);
}

/** Options for {@link useStencilInsert}. */
export interface StencilInsertOptions {
  /** The layer bodies are inserted on. Default: the one a top-level insert goes on (`insertLayerOf`). */
  layer?: string;
  measure?: MeasureRowText;
  /** The body's fill, stroke and text colors. Default `diagramScene`'s node style. */
  style?: NodeStyle;
  /** The face the body's text rows fall back on. Default 12px sans-serif. */
  font?: { fontFamily: string; fontSize: number };
  /** Container stencils to draw beside the shapes (`CONTAINER_STENCILS`). */
  containers?: readonly ContainerStencil[];
  /** Container stencils' box and title colors. Default `style`. */
  containerStyle?: NodeStyle;
  /** A new pool's header colors and its lanes' bodies in turn. Default `containerStyle`. */
  laneStyles?: { header: NodeStyle; bodies: readonly NodeStyle[] };
  /** Resolves the role a stencil names (`DiagramStencil.themeRole`); one naming a role is drawn in `style` without it. */
  theme?: DiagramTheme;
}

const unwarned = firstSight();

/** In dev, warns once per id of a `stencil:` kind no stencil `useStencilInsert` holds: its tool's drag falls to
 *  the displaced insert, which does not build stencils. */
function warnUnknownStencil(id: string): void {
  if (!isDev() || !unwarned(id)) return;
  console.warn(
    `@weasel-js/diagram: an insert names stencil "${id}", which useStencilInsert was not handed; `
    + 'pass it among `stencils`, or a container stencil in `containers`',
  );
}

/**
 * Registers the `insert` dep for stencil kinds. Any other kind goes to the
 * `insert` dep this one displaced, so core's rect, ellipse and text tools
 * keep working beside the stencils. A stencil drawn inside a container or a
 * lane becomes its member (`diagramDropParentAt`).
 */
export function useStencilInsert(stencils: readonly DiagramStencil[], opts: StencilInsertOptions = {}): void {
  const registry = useDepRegistry();
  const stencilsRef = useLatest(stencils);
  const optsRef = useLatest(opts);

  useDepSource('insert', (below): InsertDep => {
    const scene = registry.get('scene');
    const fallback = below();
    const layer = () => optsRef.current.layer ?? fallback?.layer?.() ?? (scene ? insertLayerOf(scene) : undefined) ?? 'default';
    const stencilOf = (kind: string): DiagramStencil | ContainerStencil | undefined => {
      const id = stencilIdOf(kind);
      if (id === null) return undefined;
      const found = stencilsRef.current.find((s) => s.id === id) ?? optsRef.current.containers?.find((s) => s.id === id);
      if (found === undefined) warnUnknownStencil(id);
      return found;
    };
    const builtAt = (stencil: DiagramStencil | ContainerStencil, world: Rect): { id: string; ops: Op[] } | null => {
      if (scene === undefined) return null;
      const center = { x: world.x + world.width / 2, y: world.y + world.height / 2 };
      const role = 'role' in stencil ? stencil.role : null;
      const { style, measure, font, containerStyle, laneStyles, theme } = optsRef.current;
      const canDropInto = registry.get('canDropInto');
      const into = diagramDropParentAt(scene as unknown as DropParentScene, center, role, canDropInto);
      // Drawn in world; built in the frame of the container it lands in, else where core's inserts land: the page
      // for its center in a paged scene, or the top of the tree.
      const site = into === null ? insertSite(scene as never, { at: center, ...(canDropInto ? { canDropInto } : {}) }) : null;
      const parent = into ?? site?.parent ?? null;
      const bounds = (site !== null ? site.local({ ...world }) : scenePoseFrame(scene as never).localUnder(into as NodeId, { ...world })) as Rect | null;
      // A container in a singular frame could not hold the stencil where it was drawn.
      if (bounds === null) return null;
      const composition = scene.composition as PoseComposition<RectPose>;
      const themeFontSize = (theme ?? diagramThemeOf(scene)).font.size;
      const common = { layer: layer(), newId: () => scene.mintId() as string, parent, composition, themeFontSize };
      if ('role' in stencil) {
        const boxStyle = containerStyle ?? style;
        return containerBuild(stencil, bounds, {
          ...common, ...(boxStyle ? { style: boxStyle } : {}), ...(laneStyles ? { laneStyles } : {}),
        });
      }
      const shapeStyle = stencil.themeRole !== undefined && theme !== undefined ? roleStyle(theme, stencil.themeRole) : style;
      return stencilInsertOps(stencil, bounds, {
        ...common, ...(shapeStyle ? { style: shapeStyle } : {}), ...(measure ? { measure } : {}), ...(font ? { font } : {}),
      });
    };
    const build: NonNullable<InsertDep['build']> = (bounds, extras, ends) => {
      const stencil = stencilOf(extras.kind);
      if (stencil === undefined) return fallback?.build?.(bounds, extras, ends) ?? null;
      const built = builtAt(stencil, bounds);
      return built === null ? null : { id: built.id as NodeId, ops: built.ops };
    };
    return {
      layer,
      build,
      // A stencil builds a body and its rows, more than one node.
      peek: (bounds, extras, ends) => (stencilOf(extras.kind) === undefined ? fallback?.peek?.(bounds, extras, ends) ?? null : null),
      commit(bounds, extras, ends, select) {
        const stencil = stencilOf(extras.kind);
        if (stencil === undefined) return fallback?.commit(bounds, extras, ends, select) ?? null;
        const built = build(bounds, extras, ends);
        if (built === null) return null;
        const deps = { scene, applyOps: registry.get('applyOps'), operands: registry.get('operands') };
        const label = `Insert ${stencil.label}`;
        commitOps(deps as unknown as ActionDeps, [...built.ops, ...createCommitSelectionOps(select, built.id, label)], label);
        return built.id;
      },
    };
  });
}

