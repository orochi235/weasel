import { useMemo, useState } from 'react';
import { PlotView, plotThemeFrom, type XyChartData } from '@weasel-js/plot';
import { useTheme } from '@weasel-js/theme/react';
import { DemoStage } from './DemoStage';

const SALES: XyChartData = {
  kind: 'xychart',
  title: 'Sales',
  x: { kind: 'band', title: 'Month', categories: ['jan', 'feb', 'mar', 'apr', 'may', 'jun'] },
  y: { title: 'Revenue', min: 0, max: 100 },
  series: [
    { kind: 'bar', values: [42, 55, 61, 48, 70, 83] },
    { kind: 'line', values: [30, 45, 52, 60, 58, 75] },
  ],
};

export function PlotXyChartDemo() {
  const { resolved } = useTheme();
  const theme = useMemo(() => plotThemeFrom(resolved), [resolved]);
  const [data, setData] = useState(SALES);
  return (
    <div className="ckd-demo">
      <div className="ckd-row">
        {data.series.map(({ kind, values }) => <span key={kind}>{kind}: {values.join(', ')}</span>)}
      </div>
      <DemoStage width={640} height={400}>
        <PlotView theme={theme} data={data} onChange={(next) => setData(next as XyChartData)} className="ckd-canvas" />
      </DemoStage>
    </div>
  );
}
