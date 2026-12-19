import { useEffect, useMemo, useState } from 'react';
import { DIAGRAM_MERMAID, type PlotPage } from '@weasel-js/diagram-formats';
import { PlotView, plotThemeFrom, type PlotData } from '@weasel-js/plot';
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

export function PlotKindsDemo() {
  const { resolved } = useTheme();
  const theme = useMemo(() => plotThemeFrom(resolved), [resolved]);
  const [kind, setKind] = useState<Kind>('gantt');
  const [charts, setCharts] = useState<Partial<Record<Kind, PlotData>>>({});
  const [errors, setErrors] = useState<Partial<Record<Kind, string>>>({});
  const data = charts[kind];
  const error = errors[kind];
  useEffect(() => {
    if (data !== undefined || error !== undefined) return;
    let live = true;
    // Started inside `then`, so a reader that throws rejects here as one that rejects does.
    Promise.resolve().then(() => DIAGRAM_MERMAID.read!(SAMPLES[kind])).then(
      ({ document }) => { if (live) setCharts((c) => ({ ...c, [kind]: (document.pages[0] as PlotPage).data })); },
      (err: unknown) => { if (live) setErrors((e) => ({ ...e, [kind]: String(err) })); },
    );
    return () => { live = false; };
  }, [kind, data, error]);
  return (
    <div className="ckd-demo">
      <div className="ckd-row">
        <SegmentedBar items={KINDS} value={kind} onChange={(k) => k && setKind(k)} aria-label="Chart kind" size="sm" />
        {error && <span role="alert">{error}</span>}
      </div>
      <DemoStage width={640} height={400}>
        {data && (
          <PlotView
            key={kind} theme={theme} data={data} onChange={(next) => setCharts((c) => ({ ...c, [kind]: next }))}
            width={640} height={400} className="ckd-canvas"
          />
        )}
      </DemoStage>
      {data && <PlotDataPanel key={kind} data={data} onChange={(next) => setCharts((c) => ({ ...c, [kind]: next }))} />}
    </div>
  );
}
