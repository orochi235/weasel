import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  type CanvasSize, fitViewToBounds, HOME_VIEW, type RectPose, SceneCanvas, WeaselProvider, useScene,
} from '@weasel-js/core';
import { ZOOM_FLOOR } from '@weasel-js/geom';
import type { Rect } from '@weasel-js/geom';
import {
  addSvgDrafts,
  documentSvgNodes,
  parseSvg,
  SCENE_META_NAMESPACES,
  serializeSvg,
  svgNodesToKitDrafts,
  warmSvg,
  type SvgKitLeafData,
} from '@weasel-js/svg';
import { createTextPreset } from '@weasel-js/text-tools';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import s from './SvgDemo.module.css';
import { DemoStage, DemoStageGroup } from './DemoStage';
import { useSelection } from '@weasel-js/editing';
import { move, pick, transform } from '@weasel-js/editing/presets';

const W = 420, H = 320;
const VIEW = { x: 0, y: 0, width: W, height: H };
const TEXT = createTextPreset({ editor: false });

type LayerId = 'default';

const PRESETS: { name: string; svg: string }[] = [
  {
    name: 'Shapes',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 320">
  <rect x="30" y="40" width="140" height="90" rx="12" fill="#7fb069"/>
  <circle cx="290" cy="90" r="55" fill="#d4a574" stroke="#1a130d" stroke-width="4"/>
  <polygon points="110,190 140,280 60,225 160,225 80,280" fill="#a48bd4"/>
  <ellipse cx="300" cy="240" rx="80" ry="40" fill="none" stroke="#7ab8d4"
    stroke-width="6" stroke-dasharray="14 8"/>
</svg>`,
  },
  {
    name: 'Group + gradient',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 320">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#7ab8d4"/>
      <stop offset="1" stop-color="#a48bd4"/>
    </linearGradient>
  </defs>
  <rect x="20" y="20" width="380" height="140" fill="url(#sky)"/>
  <g transform="translate(210 200) rotate(-8)">
    <rect x="-90" y="-30" width="180" height="60" fill="#d47a7a"/>
    <circle cx="-50" cy="45" r="22" fill="#1a130d"/>
    <circle cx="50" cy="45" r="22" fill="#1a130d"/>
  </g>
</svg>`,
  },
  {
    name: 'Curves + text',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 320">
  <path d="M40 220 C 100 60, 200 60, 240 160 S 360 280, 390 120"
    fill="none" stroke="#7fb069" stroke-width="8" stroke-linecap="round"/>
  <path d="M60 60 Q 110 10 160 60 T 260 60 L 260 110 L 60 110 Z" fill="#d4a574"/>
  <text x="40" y="270" font-size="28" fill="#1a130d">round trip</text>
</svg>`,
  },
  {
    name: 'Mesh gradient',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzl="urn:weasel-js:svg" viewBox="0 0 420 320">
  <defs>
    <wzl:meshGradient id="mesh" gradientUnits="objectBoundingBox">
      <wzl:patch points="0,0 0.33,-0.12 0.67,-0.12 1,0 1.12,0.33 1.12,0.67 1,1
        0.67,1.12 0.33,1.12 0,1 -0.12,0.67 -0.12,0.33"
        colors="#7fb069 #7ab8d4 #a48bd4 #d4a574"/>
    </wzl:meshGradient>
  </defs>
  <rect x="100" y="70" width="220" height="180" fill="url(#mesh) #7fb069"/>
</svg>`,
  },
];

const PRESET_ITEMS = PRESETS.map((p) => ({ value: p.name, label: p.name }));

type Parsed = ReturnType<typeof parseSvg>;

/**
 * The source's viewport: its `viewBox`, else the box its root's `width` and `height` state from the
 * origin, a side neither states taking the demo's own.
 */
export function sourceViewport(parsed: Parsed): Rect {
  return parsed.viewBox ?? { x: 0, y: 0, width: parsed.width ?? VIEW.width, height: parsed.height ?? VIEW.height };
}

/** Lower a parsed source to the drafts a scene adds, with the viewport it is seen through. */
function lower(parsed: Parsed) {
  let seq = 0;
  return { parsed, viewport: sourceViewport(parsed), drafts: svgNodesToKitDrafts(parsed, () => `svg-${seq++}`, { pageGroups: true }) };
}

type Imported = ReturnType<typeof lower>;

/** A source's scene, or the parser's error for a source it could not read. */
function sceneFromSvg(source: string): Imported | { error: string } {
  const parsed = parseSvg(source);
  return parsed.error === undefined ? lower(parsed) : { error: parsed.error };
}

/**
 * SVG in, scene nodes, SVG out.
 *
 * The source is parsed with `parseSvg`, lowered by `svgNodesToKitDrafts` into
 * leaves the kit's own painters draw, and added to an ordinary scene with
 * `addSvgDrafts`. The canvas frames the source's viewport, the select tool
 * edits the scene, and the output is `serializeSvg` over
 * `documentSvgNodes(scene)` in that viewport — so a drag shows up as changed
 * coordinates.
 */
export function SvgDemo() {
  return <WeaselProvider><SvgRoundTrip /></WeaselProvider>;
}

function SvgRoundTrip() {
  const [source, setSource] = useState(PRESETS[0].svg);
  const scene = useScene<SvgKitLeafData, LayerId, RectPose>({ systemLayers: [{ id: 'default' }] });
  const [size, setSize] = useState<CanvasSize>({ width: W, height: H });
  const selection = useSelection({ scene, mode: 'multiple' });

  const imported = useMemo(() => {
    try {
      return sceneFromSvg(source);
    } catch (err) {
      return { error: String(err) };
    }
  }, [source]);

  // The scene holds the last source that parsed, so the preview and export keep its viewport through a failed parse.
  const [loaded, setLoaded] = useState<Imported | null>(null);
  if ('drafts' in imported && imported !== loaded) setLoaded(imported);
  const viewport = loaded?.viewport ?? VIEW;
  const view = useMemo(
    () => fitViewToBounds(viewport, size, HOME_VIEW, { padding: 0, minScale: ZOOM_FLOOR, maxScale: 1 / ZOOM_FLOOR }) ?? HOME_VIEW,
    [viewport, size],
  );

  useEffect(() => {
    if (!loaded) return;
    selection.set([]);
    scene.loadState({ version: 3, systemLayers: [{ id: 'default' }], nodes: [] });
    // Loading a source is not an edit: undo stays within the edits made to it.
    scene.untracked(() => { addSvgDrafts(scene, loaded.drafts, { layer: 'default' }); });
  }, [scene, selection, loaded]);

  const version = useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  const [exported, setExported] = useState<{ text: string; warnings: string[] }>({ text: '', warnings: [] });
  useEffect(() => {
    const warnings: string[] = [];
    const nodes = documentSvgNodes(scene, { onWarn: (m) => warnings.push(m) });
    const { width, height } = loaded?.parsed ?? {};
    let current = true;
    // `serializeSvg` is synchronous, so a paint kind that loads on demand has
    // to be loaded before it runs, or its def is left out.
    void warmSvg(nodes)
      .catch((err: unknown) => { warnings.push(String(err)); })
      .then(() => {
        if (!current) return;
        const text = serializeSvg(nodes, {
          viewBox: viewport, ...(width !== undefined ? { width } : {}), ...(height !== undefined ? { height } : {}),
          namespaces: SCENE_META_NAMESPACES, pretty: true, onWarn: (m) => warnings.push(m),
        });
        setExported({ text, warnings });
      });
    return () => { current = false; };
    // `version` is the scene's change signal; the scene object itself is stable.
  }, [scene, loaded, viewport, version]);

  const importWarnings = 'parsed' in imported ? imported.parsed.warnings : [imported.error];

  return (
    <DemoStageGroup>
      <div className={s.demo}>
        <div className={s.top}>
          <div className={s.source}>
            <SegmentedBar
              items={PRESET_ITEMS}
              value={PRESETS.find((p) => p.svg === source)?.name ?? null}
              onChange={(name) => { const p = PRESETS.find((q) => q.name === name); if (p) setSource(p.svg); }}
              aria-label="Preset"
              size="sm"
            />
            <textarea
              className={s.code}
              spellCheck={false}
              aria-label="SVG source"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            />
            <Warnings label="parseSvg" items={importWarnings} />
          </div>
          <DemoStage width={W} height={H} className={s.stage}>
            <SceneCanvas
              features={[pick, move, transform, TEXT]}
              className="ckd-canvas"
              backgroundFill={{ color: '#ffffff' }}
              scene={scene}
              selection={selection}
              view={view}
              onResize={setSize}
            />
          </DemoStage>
        </div>
        <div className={s.output}>
          <div className={s.heading}>serializeSvg</div>
          <pre className={s.code}>{exported.text}</pre>
          <Warnings label="serializeSvg" items={exported.warnings} />
        </div>
      </div>
    </DemoStageGroup>
  );
}

function Warnings({ label, items }: { label: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <ul className={s.warnings} aria-label={`${label} warnings`}>
      {items.map((w, i) => <li key={i}>{w}</li>)}
    </ul>
  );
}
