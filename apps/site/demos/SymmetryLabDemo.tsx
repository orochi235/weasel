import { asNodeId, pathNode, type RectPose } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { boundsOfPath, DEG_TO_RAD, ellipsePath, type Path, pathFromD } from '@weasel-js/geom';
import { type ConfigOf, f, TrialSceneCanvas, useTrialConfigChange, useTrialScene } from '@weasel-js/labkit';
import { solid } from '@weasel-js/paint';
import { usePencilTool, usePenTool } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import {
  createSymmetry, SYMMETRY_KINDS, symmetryGroupSpec, symmetryRegistry, WALLPAPER_GROUPS, wallpaperGroupOf, wallpaperSpec, type SymmetryChange,
  type SymmetryKind, type SymmetryReading, type SymmetrySpec, type WallpaperCell, type WallpaperGroup,
} from '@weasel-js/symmetry';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { icon } from '../icons.gen';
import { labScene, pathLab, type PathTrial } from './pathLab/pathLab';

export const GROUP_ID = 'symmetry';
/** A leaf symmetric about the kaleidoscope's first mirror, open in path edit. */
export const PETAL_ID = 'petal';
const CENTER = { x: 320, y: 240 };

const kindOption = <K extends SymmetryKind>(value: K) => ({ value, label: SYMMETRY_KINDS[value].label });
const KINDS = (Object.keys(SYMMETRY_KINDS) as SymmetryKind[]).map(kindOption);
const CELLS: { value: WallpaperCell; label: string }[] = [
  { value: 'none', label: 'None' },
  ...(['mirror', 'both', 'point', 'radial', 'kaleidoscope'] as const).map(kindOption),
];
/** A wallpaper whose fields match none of the groups, one edited after it was picked. */
const CUSTOM = 'custom';
type Pattern = WallpaperGroup | typeof CUSTOM;
const GROUPS: { value: Pattern; label: string }[] = [
  ...(Object.keys(WALLPAPER_GROUPS) as WallpaperGroup[]).map((g) => ({ value: g, label: g })),
  { value: CUSTOM, label: 'Custom' },
];

const WALLPAPER = { path: 'kind', is: 'wallpaper' } as const;
const RADIAL_CELL = { all: [WALLPAPER, { path: 'cell', in: ['radial', 'kaleidoscope'] }] } as const;

// Each kind reads only some of these fields (`SymmetrySpec`), so each shows only under the kinds that read it.
const config = f.schema({
  kind: f.enum<SymmetryKind>('kaleidoscope', KINDS).label('Kind'),
  angle: f.number(0).range(-180, 180).step(1).suffix('°').label('Angle').showIf({ path: 'kind', isNot: 'point' }),
  count: f.number(6).range(1, 24).step(1).label('Count')
    .showIf({ any: [{ path: 'kind', in: ['radial', 'kaleidoscope', 'repeat'] }, RADIAL_CELL] }),
  centerX: f.number(CENTER.x).step(1).label('Center x'),
  centerY: f.number(CENTER.y).step(1).label('Center y'),
  spacing: f.number(120).range(10, 400).step(1).suffix('px').label('Repeat spacing').showIf({ path: 'kind', in: ['repeat', 'wallpaper'] }),
  glide: f.boolean(false).label('Glide').showIf({ path: 'kind', in: ['repeat', 'wallpaper'] }),
  glideRows: f.boolean(false).label('Glide rows').showIf({ all: [WALLPAPER, { path: 'glide' }] }),
  pattern: f.enum<Pattern>('p4m', GROUPS).label('Wallpaper group').showIf(WALLPAPER),
  cell: f.enum<WallpaperCell>('kaleidoscope', CELLS).label('Cell').showIf(WALLPAPER),
  cellAngle: f.number(0).range(-180, 180).step(1).suffix('°').label('Cell angle')
    .showIf({ all: [WALLPAPER, { path: 'cell', in: ['mirror', 'both', 'radial', 'kaleidoscope'] }] }),
  rowAngle: f.number(90).range(1, 179).step(1).suffix('°').label('Row angle').showIf(WALLPAPER),
  rowSpacing: f.number(120).range(10, 400).step(1).suffix('px').label('Row spacing').showIf(WALLPAPER),
  extentWidth: f.number(640).range(0, 2000).step(10).suffix('px').label('Extent width').showIf(WALLPAPER),
  extentHeight: f.number(480).range(0, 2000).step(10).suffix('px').label('Extent height').showIf(WALLPAPER),
  drawInto: f.boolean(true).label('Draw into the group'),
});
type Config = ConfigOf<typeof config>;

/** The group's spec to start with, matching the panel's defaults. */
const INITIAL: Partial<SymmetrySpec> = {
  kind: 'kaleidoscope', count: 6, angle: 0, cell: 'kaleidoscope', extent: { x: -320, y: -240, width: 640, height: 480 },
};

/** `box`, given in world, as a child of the group stores it: in the group's frame, whose origin is its center. */
const inGroup = (box: RectPose): RectPose => ({ ...box, x: box.x - CENTER.x, y: box.y - CENTER.y });

function groupLeaf(id: string, path: Path, color: string) {
  return pathNode(id, path, { fill: { paint: solid(color) } }, { parent: GROUP_ID, pose: inGroup(boundsOfPath(path)) });
}

const createLabScene = () => labScene([
  symmetryGroupSpec({ id: asNodeId(GROUP_ID), layer: 'default', center: CENTER, symmetry: INITIAL }),
  groupLeaf(PETAL_ID, pathFromD('M350 240 C385 205 435 205 470 240 C435 275 385 275 350 240 Z'), '#7fb069'),
  groupLeaf('dot', ellipsePath({
    x: CENTER.x + 110 * Math.cos(15 * DEG_TO_RAD) - 12, y: CENTER.y + 110 * Math.sin(15 * DEG_TO_RAD) - 12, width: 24, height: 24,
  }), '#d4a574'),
], [PETAL_ID], symmetryRegistry);

/** The config fields a group's spec and center show as. */
function fieldsOf(spec: SymmetrySpec, center: { x: number; y: number }) {
  return {
    kind: spec.kind, angle: spec.angle / DEG_TO_RAD, count: spec.count, centerX: center.x, centerY: center.y,
    spacing: spec.spacing, glide: spec.glide, glideRows: spec.glideRows ?? false, cell: spec.cell, cellAngle: spec.cellAngle / DEG_TO_RAD,
    rowAngle: spec.rowAngle / DEG_TO_RAD, rowSpacing: spec.rowSpacing, extentWidth: spec.extent.width,
    extentHeight: spec.extent.height,
  };
}

/** Panel fields that are spec fields of the same name, the angles in degrees. */
const PLAIN = ['kind', 'count', 'spacing', 'glide', 'glideRows', 'cell', 'rowSpacing'] as const;
const ANGLES = ['angle', 'cellAngle', 'rowAngle'] as const;

/**
 * What an edit of the panel from `prev` to `c` changes on group `g`: only the fields that edit changed, so a
 * value the panel shows approximately is never written back over the group's own. A changed extent side is
 * centered on the group; the other side stays as the group has it.
 */
function editOf(c: Config, prev: Config, g: SymmetryReading): SymmetryChange & { spec: Partial<SymmetrySpec> } {
  const spec: Partial<Record<keyof SymmetrySpec, unknown>> = {};
  for (const k of PLAIN) if (c[k] !== prev[k]) spec[k] = c[k];
  for (const k of ANGLES) if (c[k] !== prev[k]) spec[k] = c[k] * DEG_TO_RAD;
  const width = c.extentWidth !== prev.extentWidth, height = c.extentHeight !== prev.extentHeight;
  if (width || height) {
    const e = g.spec.extent;
    spec.extent = {
      ...(width ? { x: -c.extentWidth / 2, width: c.extentWidth } : { x: e.x, width: e.width }),
      ...(height ? { y: -c.extentHeight / 2, height: c.extentHeight } : { y: e.y, height: e.height }),
    };
  }
  const moved = c.centerX !== prev.centerX || c.centerY !== prev.centerY;
  const center = { x: c.centerX !== prev.centerX ? c.centerX : g.center.x, y: c.centerY !== prev.centerY ? c.centerY : g.center.y };
  return { spec: spec as Partial<SymmetrySpec>, ...(moved ? { center } : {}) };
}

const ROUNDED = new Set(['angle', 'centerX', 'centerY']);

type Fields = ReturnType<typeof fieldsOf>;
const near = (a: unknown, b: unknown) =>
  typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 0.5 : a === b;

const FEATURES = [draw, pathTools.paths];

function SymmetryTrial({ ctx }: PathTrial<typeof config>) {
  const pen = usePenTool();
  const pencil = usePencilTool();
  const scene = useTrialScene(ctx, createLabScene);
  const sym = useMemo(() => createSymmetry(scene), [scene]);
  const ambient = useMemo(() => [sym.contribution], [sym]);
  const group = asNodeId(GROUP_ID);
  const { config, showConfig } = ctx;
  const { drawInto } = config;

  // The group stays active, so its guide and handles show while new shapes go to the top of the tree.
  useLayoutEffect(() => sym.setActive(group), [sym, group]);
  useLayoutEffect(() => sym.setDrawsInto(drawInto), [sym, drawInto]);

  // The panel and the canvas both edit the group, and each shows the other's changes. A panel write lands on
  // the group inside its own undo step; picking a wallpaper group, or switching to Wallpaper, writes that
  // group's fields too, which the panel then shows without a step of its own.
  useTrialConfigChange<Config>((c, prev) => {
    const g = sym.read(group);
    if (!g) return;
    const edit = editOf(c, prev, g);
    const picked = c.kind === 'wallpaper' && (prev.kind !== 'wallpaper' || prev.pattern !== c.pattern);
    const spacing = c.spacing !== prev.spacing ? c.spacing : g.spec.spacing;
    const preset = picked && c.pattern !== CUSTOM ? wallpaperSpec(c.pattern, spacing) : {};
    if (Object.keys(edit.spec).length === 0 && !edit.center && !picked) return;
    sym.update(group, { ...edit, spec: { ...edit.spec, ...preset } });
  });

  // A canvas edit, and its undo, reach the panel through `showConfig`, which records nothing: the scene's entry
  // is the one step. A config write notifies the scene before React renders again, so `show` compares against
  // what it last wrote.
  const shown = useRef(config);
  useLayoutEffect(() => { shown.current = config; }, [config]);
  useLayoutEffect(() => {
    const show = () => {
      const g = sym.read(group);
      if (!g) return;
      const have = fieldsOf(g.spec, g.center);
      for (const k of Object.keys(have) as (keyof Fields)[]) {
        const v = ROUNDED.has(k) ? Math.round(have[k] as number) : have[k];
        if (near(v, shown.current[k])) continue;
        shown.current = { ...shown.current, [k]: v };
        showConfig(k, v);
      }
      // The group a wallpaper is, read off its spec. Under another kind the field is hidden and keeps the last pick.
      const pattern: Pattern | null = g.spec.kind === 'wallpaper' ? wallpaperGroupOf(g.spec) ?? CUSTOM : null;
      if (pattern !== null && pattern !== shown.current.pattern) {
        shown.current = { ...shown.current, pattern };
        showConfig('pattern', pattern);
      }
    };
    const offScene = scene.subscribe(show);
    const offSym = sym.subscribe(show);
    show();
    return () => { offScene(); offSym(); };
  }, [scene, sym, group, showConfig]);

  return (
    <TrialSceneCanvas
      features={FEATURES}
      defaultTools={['rect', 'ellipse']}
      tools={{ pen, pencil }}
      ambient={ambient}
      scene={scene}
      trial={ctx.trial}
      defaultPathEdit={{ id: PETAL_ID }}
    />
  );
}

export const SymmetryLabDemo = pathLab({
  title: 'Symmetry',
  config,
  tools: [
    { id: 'rect', label: 'Rectangle', icon: icon('editing:rect') },
    { id: 'ellipse', label: 'Ellipse', icon: icon('editing:ellipse') },
    { id: 'pen', label: 'Pen', icon: icon('core:pen') },
    { id: 'pencil', label: 'Pencil', icon: icon('core:pencil') },
  ],
  Trial: SymmetryTrial,
});
