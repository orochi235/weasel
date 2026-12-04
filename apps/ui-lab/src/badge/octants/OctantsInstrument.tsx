import { trimNumber } from '@weasel-js/geom';
import { type ConfigSchema, defineInstrument, f, type RenderContext } from '@weasel-js/labkit';
import type { BadgeQuatrefoilBaseParams } from '@weasel-js/ui/components/Badge';
import { quatrefoilRadius } from '@weasel-js/ui/components/Badge/geometry';
import { Sequence, valuesSweep } from '@weasel-js/ui/components/Sequence';
import { QUATREFOIL_PARAMS } from '../baseParams';
import s from './Octants.module.css';

type Config = BadgeQuatrefoilBaseParams;
type Ctx = RenderContext<Record<string, never>, Config>;

// Rotation and samples change only how the base lays its outline out, which the plot draws for itself.
const { __advanced__: _advanced, rotation: _rotation, samples: _samples, ...PROFILE_PARAMS } = QUATREFOIL_PARAMS;
const config = f.schema(PROFILE_PARAMS) as unknown as ConfigSchema<Config>;

const STEPS = 96;
const OCTANT = Math.PI / 4;
const AXIS = 75;

interface ParamSweep {
  param: keyof BadgeQuatrefoilBaseParams;
  values: number[];
  title?: string;
  format?: (v: number) => string;
  /** The most the base draws this param at, given the rest; a value past it is drawn at it. */
  max?: (params: Config) => number;
}

const twoPlaces = (v: number): string => v.toFixed(2);

const SWEEPS: ParamSweep[] = [
  { param: 'spikeCurvature', values: [0.4, 0.7, 1, 1.5, 2.5, 4] },
  { param: 'spikeBend', values: [-0.8, -0.4, 0, 0.4, 0.8], format: twoPlaces },
  { param: 'spikeTipErosion', values: [0, 0.2, 0.4, 0.6, 0.85], format: twoPlaces },
  { param: 'valleyAt', values: [0.15, 0.3, 0.5, 0.7, 0.85], format: twoPlaces },
  { param: 'valleyR', values: [5, 15, 25, 35, 45], max: (p) => Math.min(p.spikeR!, p.lobeR!) },
  { param: 'valleySmooth', values: [0, 1.5, 3, 6, 12] },
  { param: 'lobeCurvature', values: [0.4, 0.7, 1, 1.5, 2.5, 4] },
  { param: 'lobeBend', values: [-0.8, -0.4, 0, 0.4, 0.8], format: twoPlaces },
  { param: 'lobeTipErosion', values: [0, 0.2, 0.4, 0.6, 0.85], format: twoPlaces },
  { param: 'lobeR', values: [25, 42, 55, 65, 70], title: 'lobeR (peak radius)' },
  { param: 'spikeR', values: [15, 25, 35, 45, 50], title: 'spikeR (tip radius)' },
];

/** One octant of the quatrefoil curve, from the cardinal axis (east) up to the diagonal. */
function OctantPlot({ params }: { params: BadgeQuatrefoilBaseParams }) {
  const radiusAt = quatrefoilRadius(params);
  const points = Array.from({ length: STEPS + 1 }, (_, i) => {
    const theta = (i / STEPS) * OCTANT;
    const r = radiusAt(Math.sin(2 * theta));
    return `${trimNumber(r * Math.cos(theta), 2)},${trimNumber(-r * Math.sin(theta), 2)}`;
  });
  return (
    <svg viewBox="-5 -80 90 85" width={100} height={100} className={s.plot}>
      <line x1="0" y1="0" x2="75" y2="0" className={s.axis} strokeWidth="0.5" strokeDasharray="2 2" />
      <line x1="0" y1="0" x2={trimNumber(AXIS * Math.cos(OCTANT), 2)} y2={trimNumber(-AXIS * Math.sin(OCTANT), 2)} className={s.axis} strokeWidth="0.5" strokeDasharray="2 2" />
      <polyline points={points.join(' ')} className={s.curve} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      <circle cx="0" cy="0" r="1.2" className={s.origin} />
    </svg>
  );
}

/** The octant curve redrawn across a range of each quatrefoil param in turn, every other param as the panel sets it. */
function Sweeps({ params }: { params: Config }) {
  return (
    <div className={s.sweeps}>
      <p className={s.intro}>
        One octant of the quatrefoil curve. The horizontal dashed line is the cardinal axis (s = 0);
        the 45° dashed line is the diagonal axis (s = 1). Each row varies its labeled param; every
        other param is as the panel sets it.
      </p>
      {SWEEPS.map(({ param, values, title, format, max }) => {
        const top = max?.(params) ?? Infinity;
        const drawn = [...new Set(values.map((v) => Math.min(v, top)))];
        const sweep = valuesSweep(drawn, (v) => `${param} = ${format ? format(v) : v}`);
        return (
          <section key={param} className={s.sweep}>
            <h3 className={s.sweepTitle}>{title ?? param}</h3>
            <Sequence aria-label={title ?? param} sweep={sweep} caption={(v) => <code className={s.cellLabel}>{sweep.label(v)}</code>}>
              {(v) => <OctantPlot params={{ ...params, [param]: v }} />}
            </Sequence>
          </section>
        );
      })}
    </div>
  );
}

/** The quatrefoil's radius profile swept one param at a time. */
export const OctantsInstrument = defineInstrument<Record<string, never>, Config>({
  name: 'badge-octants',
  title: 'Quatrefoil octants',
  config,
  initialState: () => ({}),
  undo: {},
  render: (ctx: Ctx) => <Sweeps params={ctx.config} />,
});
