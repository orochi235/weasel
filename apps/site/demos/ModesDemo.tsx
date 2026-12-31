import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import { solid, type Fill } from '@weasel-js/paint';
import {
  asNodeId, effectivePose, SceneCanvas, useScene, createModeDecorationLayer, createWorkspaceTintLayer, WeaselProvider,
  type PosedNode,
} from '@weasel-js/core';
import { textCommandFromRuns, type DrawCommand } from '@weasel-js/renderer';
import {
  SHIPPED_TAGS,
  capabilitiesAllowing,
  activeModeOf,
  createModeDecorations,
  createModeRegistry,
  createScopingDim,
  modeLabel,
  shortcutOn,
  type ModeDefinition,
} from '@weasel-js/modes';
import { isApplePlatform } from '@weasel-js/gestures';
import { createModeShortcutsContribution } from '@weasel-js/routing';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import styles from './ModesDemo.module.css';
import { DemoStage } from './DemoStage';
import { move, pick, shapeToolsOffered, transform } from '@weasel-js/editing/presets';

const W = 620, H = 340;

interface Shape { id: string; x: number; y: number; width: number; height: number; fill: Fill; label: string }

const SHAPES: Shape[] = [
  { id: 'a', x: 70,  y: 70,  width: 120, height: 90,  fill: { paint: { color: '#7fb069' } }, label: 'a' },
  { id: 'b', x: 250, y: 110, width: 110, height: 110, fill: { paint: { color: '#d4a574' } }, label: 'b' },
  { id: 'c', x: 420, y: 60,  width: 130, height: 80,  fill: { paint: { color: '#a48bd4' } }, label: 'c' },
  { id: 'd', x: 400, y: 200, width: 90,  height: 80,  fill: { paint: { color: '#7ab8d4' } }, label: 'd' },
];

const MODES: readonly ModeDefinition[] = [
  {
    id: 'draw',
    label: 'Draw',
    description: 'Draw shapes, select them, move and resize them.',
    kind: 'soft',
    allows: ['node.select', 'selection.transform', 'shape.create'],
    scoping: false,
    entry: { shortcut: '1' },
  },
  {
    id: 'focus',
    label: 'Focus',
    description: 'Work on the selected shape alone; everything else dims and ignores the pointer.',
    kind: 'soft',
    allows: ['node.select', 'selection.transform'],
    scoping: true,
    workspace: { tint: '#8b5cf6', gradient: 'bottom-up', intensity: 0.22 },
    entry: { shortcut: '2' },
    exit: { shortcut: 'Escape' },
  },
  {
    id: 'review',
    label: 'Review',
    description: 'Look, measure and pan, but change nothing.',
    kind: 'soft',
    allows: [],
    scoping: false,
    workspace: { tint: '#f59e0b', gradient: 'bottom-up', intensity: 0.22 },
    entry: { shortcut: '3' },
    exit: { shortcut: 'Escape' },
  },
];

type Rect = { x: number; y: number; width: number; height: number };

const ACCENT = '#8b5cf6';
const INK = '#5a4632';
/** What every mode allows without listing it, to mark those tags in the list. */
const IMPLICIT = capabilitiesAllowing([]);

export function ModesDemo() {
  const scene = useScene({ items: SHAPES });

  const registry = useMemo(() => createModeRegistry({ modes: MODES, initial: 'draw' }), []);
  useSyncExternalStore(registry.subscribe, registry.getVersion);
  const mode = registry.current();

  const target = useRef<ReadonlySet<string>>(new Set());
  const scoping = useMemo(
    () => createScopingDim({ registry, getTargetIds: () => target.current }),
    [registry],
  );

  const enter = useCallback((id: string) => {
    if (id === 'focus') {
      const selected = scene.getSelection().map(String);
      target.current = new Set(selected.length > 0 ? selected : [SHAPES[1]!.id]);
      scoping.invalidate();
    }
    registry.setMode(id);
  }, [registry, scene, scoping]);

  const shortcuts = useMemo(
    () => [createModeShortcutsContribution(registry, { enter, exit: () => registry.setMode('draw') })],
    [registry, enter],
  );

  const decorations = useMemo(() => {
    const d = createModeDecorations({ registry });
    // As shown, so a decoration follows a shape mid-drag rather than its last committed pose.
    const shown = (node: PosedNode<unknown>) => effectivePose(scene, node) as Rect;
    d.register('focus', () => [...target.current].flatMap((id) => {
      const node = scene.get(asNodeId(id));
      if (!node) return [];
      const r = shown(node);
      return [{
        kind: 'path',
        path: { kind: 'rect', x: r.x - 8, y: r.y - 8, width: r.width + 16, height: r.height + 16 },
        stroke: { paint: solid(ACCENT), width: { px: 1.5 }, dash: [6, 4] },
      } satisfies DrawCommand];
    }));
    d.register('review', () => scene.nodesOnLayer('default').map((node) => {
      const r = shown(node);
      return textCommandFromRuns(
        r.x, r.y + r.height + 6,
        [{ text: `${Math.round(r.width)} × ${Math.round(r.height)}`, fill: { paint: solid(INK) } }],
        { fontFamily: 'ui-monospace, monospace', fontSize: 11 },
      );
    }));
    return d;
  }, [registry, scene]);

  const decorationLayer = useMemo(() => createModeDecorationLayer(decorations), [decorations]);
  const tintLayer = useMemo(() => createWorkspaceTintLayer({ registry }), [registry]);
  const redrawOn = useMemo(() => [scoping], [scoping]);

  const allowed = activeModeOf(mode).allowedCapabilities;

  const exitKey = shortcutOn(mode.exit?.shortcut, isApplePlatform());
  return (
    <WeaselProvider>
      <div className={styles.demo}>
        <div className={styles.bar}>
          <SegmentedBar
            items={registry.list().map((m) => ({
              value: m.id,
              label: <>{modeLabel(m)} <kbd className={styles.key}>{shortcutOn(m.entry?.shortcut, isApplePlatform())}</kbd></>,
              tooltip: m.description,
            }))}
            value={mode.id}
            onChange={(id) => id && enter(id)}
            aria-label="Mode"
            size="sm"
          />
          <ToolPalette orientation="horizontal" modeRegistry={registry} />
        </div>

        <DemoStage width={W} height={H}>
          <SceneCanvas
            className="ckd-canvas"
            backgroundFill={{ color: '#ffffff' }}
            scene={scene}
            selection={{ mode: 'multiple' }}
            features={[pick, move, transform, shapeToolsOffered]}
            defaultTools={['select', 'hand', 'rect', 'ellipse']}
            modes={registry}
            ambient={shortcuts}
            alphaFor={scoping.alphaFor}
            isPointerInteractive={scoping.isPointerInteractive}
            redrawOn={redrawOn}
            decorationLayer={decorationLayer}
            layers={{ modeTint: { layer: tintLayer, before: 'scene' } }}
          />
        </DemoStage>

        <dl className={styles.readout}>
          <dt>Mode</dt>
          <dd>
            <strong>{modeLabel(mode)}</strong> — {mode.description}
            {exitKey && <> Press <kbd className={styles.key}>{exitKey}</kbd> to leave.</>}
          </dd>
          <dt>Scoping</dt>
          <dd>{mode.scoping ? 'on — shapes outside the target dim and ignore the pointer' : 'off'}</dd>
          <dt>Allows</dt>
          <dd className={styles.tags}>
            {SHIPPED_TAGS.map((tag) => {
              const implicit = IMPLICIT.has(tag);
              const on = implicit || allowed.has(tag);
              return (
                <span key={tag} className={`${styles.tag} ${on ? styles.on : ''}`}>
                  {tag}{implicit && ' (implicit)'}
                </span>
              );
            })}
          </dd>
        </dl>
      </div>
    </WeaselProvider>
  );
}
