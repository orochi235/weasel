/**
 * Drawing stencils: one tool per stencil, each a declarative shell binding a
 * drag to core's `insert` action, and the `insert` dep that builds the body.
 */
import { useMemo } from 'react';
import {
  commitOps, insertLayerOf, insertPreviewExtent, isInsertPreviewDrawn, createCommitSelectionOps, insertSite,
  scenePoseFrame, type AnyScene, type CanDropIntoDep, type InsertDep, type PoseComposition, type RectPose, type Tool,
} from '@weasel-js/core';
import { defineTool, type ActionDeps, type NodeId } from '@weasel-js/routing';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import type { Op } from '@weasel-js/history';
import type { MeasureRowText } from './body';
import { diagramDropAt, type DiagramDrop } from './containers/canDropInto';
import { containerBuild, type ContainerStencil } from './containers/containerStencils';
import { stencilInsertOps, stencilIdOf, stencilKind, type DiagramStencil } from './stencil';
import { firstSight } from './firstSight';
import { stencilStyleOf, type StencilLook } from './stencilStyle';
import { diagramThemeOf } from './theme/resolve';
import { isDev } from '@weasel-js/registry';
import { INSERT_DRAG_MODS, INSERT_REPOSITION_BINDING } from '@weasel-js/editing';
import type { Rect, Point as Vec2 } from '@weasel-js/geom';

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

/**
 * The container or lane a stencil inserted with its center at `at` becomes a member of, or `null` for the top level:
 * the rule {@link useStencilInsert} builds by, for anything that previews where a stencil will land. With `refuse`, that
 * container turned it away for that reason, and it is not inserted.
 */
export function stencilDropAt(
  scene: AnyScene, stencil: DiagramStencil | ContainerStencil, at: Vec2, canDropInto?: CanDropIntoDep,
): DiagramDrop {
  return diagramDropAt(scene, at, 'role' in stencil ? stencil.role : null, canDropInto);
}

/** The container {@link stencilDropAt} puts a stencil in: null for the top level, and where one refuses it. */
export function stencilDropParentAt(
  scene: AnyScene, stencil: DiagramStencil | ContainerStencil, at: Vec2, canDropInto?: CanDropIntoDep,
): string | null {
  const drop = stencilDropAt(scene, stencil, at, canDropInto);
  return drop.refuse === undefined ? drop.container : null;
}

/** Options for {@link useStencilInsert}. */
export interface StencilInsertOptions extends StencilLook {
  /** The layer bodies are inserted on. Default: the one an insert into the container a body lands in goes on, as
   *  core's inserts land (`insertSite`); at the top level, the one a top-level insert goes on (`insertLayerOf`). */
  layer?: string;
  measure?: MeasureRowText;
  /** The face the body's text rows fall back on. Default 12px sans-serif. */
  font?: { fontFamily: string; fontSize: number };
  /** Container stencils to draw beside the shapes (`CONTAINER_STENCILS`). */
  containers?: readonly ContainerStencil[];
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
 * lane becomes its member (`diagramDropAt`), and one a container refuses with a reason is not inserted.
 */
export function useStencilInsert(stencils: readonly DiagramStencil[], opts: StencilInsertOptions = {}): void {
  const registry = useDepRegistry();
  const stencilsRef = useLatest(stencils);
  const optsRef = useLatest(opts);

  useDepSource('insert', (below): InsertDep => {
    const scene = registry.get('scene');
    const fallback = below();
    const layer = (at?: { x: number; y: number }) =>
      optsRef.current.layer ?? fallback?.layer?.(at) ?? (scene ? insertLayerOf(scene) : undefined) ?? 'default';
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
      const { style, measure, font, containerStyle, laneStyles, theme } = optsRef.current;
      const canDropInto = registry.get('canDropInto');
      const { container: into, refuse } = stencilDropAt(scene as AnyScene, stencil, center, canDropInto);
      if (refuse !== undefined) return null;
      // Drawn in world; built in the frame of the container it lands in, else where core's inserts land: the page
      // for its center in a paged scene, or the top of the tree.
      const site = into === null ? insertSite(scene as never, { at: center, ...(canDropInto ? { canDropInto } : {}) }) : null;
      if (site?.refused) return null;
      const parent = into ?? site?.parent ?? null;
      // On the layer an insert into that parent goes on, as core's own inserts land, unless one is set.
      const nested = into === null ? null : insertSite(scene as never, { at: center, into, ...(canDropInto ? { canDropInto } : {}) });
      const siteLayer = nested !== null && nested.parent === into ? nested.layer : into !== null ? scene.get(into as NodeId)?.layer : site?.layer;
      const bounds = (site !== null ? site.local({ ...world }) : scenePoseFrame(scene as never).localUnder(into as NodeId, { ...world })) as RectPose | null;
      // A container in a singular frame could not hold the stencil where it was drawn.
      if (bounds === null) return null;
      const composition = scene.composition as PoseComposition<RectPose>;
      const onLayer = optsRef.current.layer ?? (parent === null ? layer() : siteLayer ?? layer());
      // A layer the scene lacks would refuse the insert: nothing is built for it.
      if (!scene.layers.some((l) => l.id === onLayer)) return null;
      const common = { layer: onLayer, newId: () => scene.mintId() as string, parent, composition };
      if ('role' in stencil) {
        const boxStyle = containerStyle ?? style;
        return containerBuild(stencil, bounds, {
          ...common, fontFamily: font?.fontFamily ?? (theme ?? diagramThemeOf(scene)).font.family, ...(boxStyle ? { style: boxStyle } : {}), ...(laneStyles ? { laneStyles } : {}),
        });
      }
      return stencilInsertOps(stencil, bounds, {
        ...common, themeFontSize: (theme ?? diagramThemeOf(scene)).font.size,
        style: stencilStyleOf(stencil, optsRef.current), ...(measure ? { measure } : {}), ...(font ? { font } : {}),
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
        // A drag that made a box with no area makes no stencil, as the kit's dep makes no node.
        if (ends && !isInsertPreviewDrawn(insertPreviewExtent({ shape: extras.kind, bounds, extras }))) return null;
        const built = build(bounds, extras, ends);
        if (built === null) return null;
        const deps = { scene, applyOps: registry.get('applyOps'), operands: registry.get('operands') };
        const label = `Insert ${stencil.label}`;
        commitOps(deps as unknown as ActionDeps, [...built.ops, ...createCommitSelectionOps(select, built.id, label)], label);
        // Inserted only where the scene now holds it: a refused batch, as on a layer the scene lacks, inserted nothing,
        // and commitOps answers true whenever an applyOps dep took the ops, whatever became of them.
        return scene?.get(built.id) === undefined ? null : built.id;
      },
    };
  });
}

