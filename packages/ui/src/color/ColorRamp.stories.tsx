import type { CSSProperties } from 'react';
import type { Meta, StoryObj } from '@weasel-js/forge';
import { oklchDegToHex, chromaAt, type ChromaCurve, colorRamp, type ColorInterpolationSpace, type ColorRampOptions } from '@weasel-js/paint';
import st from './ColorRamp.stories.module.css';

const meta: Meta = {
  title: 'ui/color',
  tags: ['gallery'],
};

export default meta;
type Story = StoryObj;

function Strip({ colors, label }: { colors: string[]; label: string }) {
  return (
    <div className={st.strip}>
      <div className={st.label}>{label}</div>
      <div className={st.ramp}>
        {colors.map((c, i) => (
          <div key={i} className={st.step} style={{ '--step': c } as CSSProperties} />
        ))}
      </div>
    </div>
  );
}

function ramp(make: (t: number) => string, n = 32): string[] {
  return Array.from({ length: n }, (_, i) => make(i / (n - 1)));
}

export const HueRamp: Story = {
  render: () => (
    <Strip
      label="oklchDegToHex(L=0.7, C=0.18, H=0..360)"
      colors={ramp((t) => oklchDegToHex(0.7, 0.18, t * 360))}
    />
  ),
};

export const LightnessRamp: Story = {
  render: () => (
    <>
      <Strip
        label="oklchDegToHex(L=0..1, C=0.12, H=30)"
        colors={ramp((t) => oklchDegToHex(t, 0.12, 30))}
      />
      <Strip
        label="oklchDegToHex(L=0..1, C=0.12, H=200)"
        colors={ramp((t) => oklchDegToHex(t, 0.12, 200))}
      />
      <Strip
        label="oklchDegToHex(L=0..1, C=0.12, H=320)"
        colors={ramp((t) => oklchDegToHex(t, 0.12, 320))}
      />
    </>
  ),
};

export const ChromaCurveAlongL: Story = {
  render: () => {
    const curve: ChromaCurve = {
      lRange: [0.2, 0.95],
      midL: 0.65,
      cBot: 0.04,
      cPeak: 0.22,
      cTop: 0.06,
    };
    const samples = 48;
    const hue = 30;
    return (
      <>
        <Strip
          label="L=0..1 with chromaAt(L) — peaks mid-range"
          colors={ramp((t) => oklchDegToHex(t, chromaAt(t, curve), hue), samples)}
        />
        <div className={st.note}>
          curve = {JSON.stringify(curve)}
        </div>
      </>
    );
  },
};

const SPACES: ColorInterpolationSpace[] = ['oklch', 'oklab', 'hsl', 'srgb', 'srgb-linear'];
/** The spaces whose hue goes around the wheel, the only ones a `hue` option moves. */
const POLAR: ReadonlySet<ColorInterpolationSpace> = new Set(['oklch', 'hsl']);

function EachSpace({ from, to, options }: { from: string; to: string; options?: ColorRampOptions }) {
  return (
    <div className={st.space}>
      <div className={st.heading}>
        {from} → {to}
        {options?.chroma ? ' with a chroma curve' : ''}
      </div>
      {SPACES.map((space) => (
        <Strip
          key={space}
          label={options?.hue && POLAR.has(space) ? `${space} (hue: ${options.hue})` : space}
          colors={colorRamp(from, to, 32, { ...options, space })}
        />
      ))}
    </div>
  );
}

export const EachInterpolationSpace: Story = {
  render: () => (
    <>
      <EachSpace from="#1d3b8a" to="#f6d743" />
      <EachSpace from="#ff0000" to="#0000ff" />
      <EachSpace from="#ff0000" to="#0000ff" options={{ hue: 'longer' }} />
      <EachSpace from="#e0287a" to="#f08a1c" />
      <EachSpace
        from="#2a1a12"
        to="#fbefe6"
        options={{ chroma: { lRange: [0.2, 0.95], midL: 0.65, cBot: 0.04, cPeak: 0.22, cTop: 0.06 } }}
      />
    </>
  ),
};
