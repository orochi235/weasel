import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { DIAGRAM_MERMAID, type PlotPage } from '@weasel-js/diagram-formats';
import {
  createPlotScene, PlotView, plotRootOf, plotRootsIn, plotThemeFrom, replacePlotData, type PlotScene, type PlotTheme,
} from '@weasel-js/plot';
import { useTheme } from '@weasel-js/theme/react';
import { PlotDataPanel } from '@weasel-js/ui-canvas/components/PlotDataPanel';
import gantt from './plotKinds/gantt.mmd?raw';
import gitgraph from './plotKinds/gitgraph.mmd?raw';
import journey from './plotKinds/journey.mmd?raw';
import packet from './plotKinds/packet.mmd?raw';
import pie from './plotKinds/pie.mmd?raw';
import quadrant from './plotKinds/quadrant.mmd?raw';
import radar from './plotKinds/radar.mmd?raw';
import sankey from './plotKinds/sankey.mmd?raw';
import timeline from './plotKinds/timeline.mmd?raw';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { DemoStage } from './DemoStage';

const SAMPLES = { gantt, timeline, pie, quadrant, journey, gitgraph, sankey, packet, radar };
type Kind = keyof typeof SAMPLES;
const KINDS = (Object.keys(SAMPLES) as Kind[]).map((value) => ({ value, label: value }));

/** One kind's chart and its data panel, committing into one scene, so an edit from either is one undo entry in the
 *  history both share. */
function KindChart({ scene, theme }: { scene: PlotScene; theme: PlotTheme }) {
  const root = useMemo(() => plotRootsIn(scene)[0]!, [scene]);
  // Subscribed, so the panel follows the canvas's edits and its undo and redo.
  const data = useSyncExternalStore((listener) => scene.subscribe(listener), () => plotRootOf(scene.get(root))!.data);
  return (
    <>
      <DemoStage width={640} height={400}>
        <PlotView theme={theme} scene={scene} className="ckd-canvas" />
      </DemoStage>
      <PlotDataPanel data={data} onChange={(next, label) => replacePlotData(scene, root, next, { label })} />
    </>
  );
}

export function PlotKindsDemo() {
  const { resolved } = useTheme();
  const theme = useMemo(() => plotThemeFrom(resolved), [resolved]);
  const [kind, setKind] = useState<Kind>('gantt');
  // A scene per kind loaded, so each keeps its edits and their history while another kind is shown.
  const [scenes, setScenes] = useState<Partial<Record<Kind, PlotScene>>>({});
  const [errors, setErrors] = useState<Partial<Record<Kind, string>>>({});
  const scene = scenes[kind];
  const error = errors[kind];
  useEffect(() => {
    if (scene !== undefined || error !== undefined) return;
    let live = true;
    // Started inside `then`, so a reader that throws rejects here as one that rejects does.
    Promise.resolve().then(() => DIAGRAM_MERMAID.read!(SAMPLES[kind])).then(
      ({ document }) => {
        if (live) setScenes((c) => ({ ...c, [kind]: createPlotScene((document.pages[0] as PlotPage).data) }));
      },
      (err: unknown) => { if (live) setErrors((e) => ({ ...e, [kind]: String(err) })); },
    );
    return () => { live = false; };
  }, [kind, scene, error]);
  return (
    <div className="ckd-demo">
      <div className="ckd-row">
        <SegmentedBar items={KINDS} value={kind} onChange={(k) => k && setKind(k)} aria-label="Chart kind" size="sm" />
        {error && <span role="alert">{error}</span>}
      </div>
      {scene ? <KindChart key={kind} scene={scene} theme={theme} /> : <DemoStage width={640} height={400}>{null}</DemoStage>}
    </div>
  );
}
