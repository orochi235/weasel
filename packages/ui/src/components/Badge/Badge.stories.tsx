import type { Meta, StoryObj } from '@weasel-js/forge';
import { Badge, BADGE_VARIANT_ICONS, type BadgeProps } from '@weasel-js/ui/components/Badge';
import { EMPHASIS_ICONS, GRADE_ICONS } from '../appearanceIcons';
import { EMPHASES, GRADES } from '@weasel-js/theme';
import st from './Badge.stories.module.css';
import { BADGE_SHAPES } from './catalog';
import { BADGE_LOOKS, lookProps } from './looks';
import type { BadgeVariant } from './types';

const VARIANTS: BadgeVariant[] = ['outline', 'solid', 'subtle'];

/** The `argTypes` hiding the controls a story's render sets for itself or leaves unread. */
const fixed = (...names: string[]) => Object.fromEntries(names.map((name) => [name, { table: { disable: true } }]));
/** Every control the stories share, for a render that reads none of them. */
const ALL = ['children', 'shape', 'grade', 'emphasis', 'variant', 'size', 'padding'];
/** Shown again for a story whose badges read it: `bloat` and `crawl` act only on composed outlines, which a CSS pill
 *  has none of, so the shared table hides them. */
const shown = (...names: string[]) => Object.fromEntries(names.map((name) => [name, { table: { disable: false } }]));

const meta: Meta<typeof Badge> = {
  title: 'ui/Badge',
  component: Badge,
  args: {
    children: 'LABEL',
    shape: 'pill',
    emphasis: 'high',
    variant: 'outline',
    size: 'sm',
  },
  argTypes: {
    children: { control: 'text', description: 'Badge label content' },
    shape: { control: 'select', options: BADGE_SHAPES },
    grade: { control: { type: 'inline-radio', icons: GRADE_ICONS }, options: [undefined, ...GRADES] },
    emphasis: { control: { type: 'inline-radio', icons: EMPHASIS_ICONS }, options: [undefined, ...EMPHASES] },
    variant: { control: { type: 'inline-radio', icons: BADGE_VARIANT_ICONS }, options: VARIANTS },
    size: { control: 'inline-radio', options: ['xs', 'sm', 'md'] },
    bloat: {
      control: { type: 'range', min: -10, max: 20, step: 0.25 },
      description: 'Edge bloat: offsets every base perimeter sample outward by N CSS px before compose effects. Negative shrinks. Compose mode only.',
      table: { disable: true },
    },
    padding: {
      control: 'text',
      description: 'CSS padding with units, such as 8px or 4px 12px, replaces the size padding. Shape insets still add to it.',
    },
    crawl: {
      control: { type: 'range', min: 0, max: 2, step: 0.05 },
      description: 'Continuously shifts perimeter-pattern shapes (beavis, cloud). 0 = off; value = bump steps per second.',
      table: { disable: true },
    },
    shapeParams: {
      control: 'object',
      description: "Shape-specific params, e.g. { erosion: 0.5 } for square/notched, { left: 'outward', right: 'inward' } for ribbon.",
      table: { disable: true },
    },
    onClick: { table: { disable: true } },
    onRemove: { table: { disable: true } },
    removeLabel: { table: { disable: true } },
    href: { table: { disable: true } },
    as: { table: { disable: true } },
    className: { table: { disable: true } },
    'aria-label': { table: { disable: true } },
  },
};
export default meta;

type Story = StoryObj<typeof Badge>;

export const Default: Story = {};

export const AllShapes: Story = {
  tags: ['gallery'],
  args: {
    children: 'ZORF',
    emphasis: 'low',
    variant: 'outline',
  },
  argTypes: { ...fixed('shape'), ...shown('bloat', 'crawl') },
  render: (args) => (
    <div className={`${st.row} ${st.wrappingRow}`}>
      {BADGE_SHAPES.map((shape) => <Badge key={shape} {...({ ...args, shape } as BadgeProps)}>{args.children}</Badge>)}
    </div>
  ),
};

export const LookVariantMatrix: Story = {
  tags: ['gallery'],
  argTypes: fixed('grade', 'emphasis', 'variant'),
  render: (args) => {
    const label = typeof args.children === 'string' ? args.children : 'LABEL';
    return (
      <table className={st.matrix}>
        <thead>
          <tr>
            <td />
            {VARIANTS.map((v) => <th key={v} className={st.matrixHead}>{v}</th>)}
          </tr>
        </thead>
        <tbody>
          {BADGE_LOOKS.map((look) => (
            <tr key={look}>
              <td className={st.matrixHead}>{look}</td>
              {VARIANTS.map((variant) => (
                <td key={variant}>
                  <Badge {...args} grade={undefined} emphasis={undefined} {...lookProps(look)} variant={variant}>
                    {label}
                  </Badge>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  },
};

/** `tint` says which of its peers a badge is: an index into the theme's tint
 *  list, the same one a panel takes. It paints over grade and emphasis. */
export const PeerTints: Story = {
  argTypes: fixed('children', 'variant'),
  render: (args) => (
    <div>
      {VARIANTS.map((variant) => (
        <p key={variant}>
          {[0, 1, 2, 3, 4, 5].map((tint) => (
            <span key={tint}>
              <Badge {...args} variant={variant} tint={tint}>
                {`tint ${tint}`}
              </Badge>{' '}
            </span>
          ))}
        </p>
      ))}
    </div>
  ),
};

export const BaselineRow: Story = {
  name: 'Baseline justification',
  argTypes: fixed(...ALL),
  render: () => (
    <p className={st.baselineText}>
      Inline text with{' '}
      <Badge shape="pill" emphasis="high" >pill</Badge>{' '}
      <Badge shape="square" grade="info" >square</Badge>{' '}
      <Badge shape="notched" grade="warn" >notched</Badge>{' '}
      <Badge shape="shield" grade="danger" >shield</Badge>{' '}
      <Badge shape="ribbon" emphasis="low" shapeParams={{ left: 'outward', right: 'outward' } as never} >ribbon</Badge>{' '}
      <Badge shape="house" emphasis="high" >house</Badge>{' '}
      and trailing copy.
    </p>
  ),
};

export const Sizes: Story = {
  argTypes: fixed('size'),
  render: (args) => {
    const label = typeof args.children === 'string' ? args.children : 'LABEL';
    return (
      <div className={st.row}>
        <Badge {...args} size="xs">{label} xs</Badge>
        <Badge {...args} size="sm">{label} sm</Badge>
        <Badge {...args} size="md">{label} md</Badge>
      </div>
    );
  },
};

export const Removable: Story = { args: { onRemove: () => {} } };

export const Clickable: Story = { args: { onClick: () => {} } };

/** With both, the root stays a `<span>`: the label is the click target and the remove button sits beside it. */
export const ClickableRemovable: Story = {
  name: 'Clickable and removable',
  args: { onClick: () => {}, onRemove: () => {} },
};

const LINK_DESTINATION = 'badge-link-destination';

/** The label links to the paragraph below. Forge routes by the page's hash, so the story moves focus there itself
 *  rather than let the fragment replace the story's route. */
export const LinkRemovable: Story = {
  name: 'Link and removable',
  args: { href: `#${LINK_DESTINATION}`, onRemove: () => {} },
  render: (args) => (
    <div>
      <Badge
        {...args}
        labelProps={{
          onClick: (e) => {
            e.preventDefault();
            document.getElementById(LINK_DESTINATION)?.focus();
          },
        }}
      />
      <p id={LINK_DESTINATION} tabIndex={-1}>
        The link's destination.
      </p>
    </div>
  ),
};

/** A plain badge with `tooltip` joins the tab order as an image named by its
 *  text; hover or Tab to it. */
export const WithTooltip: Story = {
  args: { children: '?', emphasis: 'low', size: 'xs', tooltip: 'Matched by a predicate, not a fixed id' },
};

export const EdgeCases: Story = {
  argTypes: fixed(...ALL),
  render: () => (
    <div className={`${st.row} ${st.wrappingRow}`}>
      <Badge grade="info" >A very long label that tests overflow</Badge>
      <Badge shape="plain" grade="warn" >
        <span className={st.dot} />
        live
      </Badge>
      <Badge shape="starburst" grade="danger" variant="solid" >NEW</Badge>
      <Badge shape="ribbon" emphasis="high" shapeParams={{ left: 'outward', right: 'outward' } as never} >RIBBON</Badge>
      <Badge shape="perforated" emphasis="low" >STAMP</Badge>
      <Badge shape="house" grade="info" >HOME</Badge>
      <Badge shape="cloud" grade="warn" >CLOUDY</Badge>
    </div>
  ),
};

export const InlineWrapping: Story = {
  name: 'Edge case: inline wrap mid-badge',
  argTypes: fixed(...ALL),
  render: () => (
    <div className={st.narrowColumn}>
      <p>
        A normal paragraph that contains{' '}
        <Badge shape="pill" emphasis="high" >
          a sufficiently long inline badge label
        </Badge>{' '}
        and continues afterward to force the badge to be broken across two visual lines.
      </p>
      <p>
        With <code>display: inline-flex</code>, badges don't fragment — they stay whole and either fit the line or push to a new one.
        Here's the same thing with a longer payload:{' '}
        <Badge shape="square" grade="info" >
          this badge has even more text inside that the line can't hold
        </Badge>{' '}
        trailing copy.
      </p>
      <p>
        A ribbon is one box too: its label wraps inside it, and the silhouette never breaks across the paragraph's
        lines —{' '}
        <Badge shape="ribbon" grade="warn" >
          a ribbon badge whose label wraps inside it
        </Badge>{' '}
        and we keep going.
      </p>
    </div>
  ),
};

/** Drag the box's corner: the remove control keeps to the line of the label's last word. */
export const RemovableWrapping: Story = {
  name: 'Edge case: removable, wrapped',
  argTypes: fixed(...ALL),
  render: () => (
    <div className={st.resizable}>
      <p>
        xx <Badge emphasis="high" onRemove={() => {}}>alpha beta gamma</Badge> yy
      </p>
      <p>
        xx <Badge shape="plain" grade="info" onClick={() => {}} onRemove={() => {}}>alpha beta gamma</Badge> yy
      </p>
      <div className={st.row}>
        <Badge emphasis="high" onRemove={() => {}}>two words</Badge>
        <Badge shape="plain" grade="info" onRemove={() => {}}>two words</Badge>
        <span>after</span>
      </div>
    </div>
  ),
};

export const ComposeShowcase: Story = {
  tags: ['gallery'],
  name: 'Compose: base + effects',
  // Each sample names its own label, look, and base, which replaces the shape.
  argTypes: { ...fixed('children', 'shape', 'grade', 'emphasis', 'variant'), ...shown('bloat', 'crawl') },
  render: (args) => (
    <div className={st.showcase}>
      <Badge
        {...args}
        grade="danger"
        variant="solid"
        base="chamfered-rect"
        baseParams={{ chamfer: 8 }}
        effects={[{ type: 'spikes', params: { count: 48, length: 10, baseWidth: 3, vertScale: 1.4, diagonalScale: 0.55 } }]}
      >
        SPIKES
      </Badge>
      <Badge
        {...args}
        grade={undefined}
        emphasis="high"
        variant="outline"
        base="chamfered-rect"
        baseParams={{ chamfer: 12 }}
        effects={[{ type: 'spikes', params: { count: 60, length: 14, baseWidth: 2.5, vertScale: 1.8, irregularity: 0.3 } }]}
      >
        URCHIN
      </Badge>
      <Badge
        {...args}
        grade="info"
        variant="outline"
        base="rounded-rect"
        baseParams={{ erosion: 0.5 }}
        effects={[{ type: 'puffs', params: { bumpWidth: 16, puffiness: 10 } }]}
      >
        CLOUD
      </Badge>
      <Badge
        {...args}
        grade="warn"
        variant="solid"
        base="rounded-rect"
        baseParams={{ erosion: 0.75 }}
        effects={[{ type: 'puffs', params: { bumpWidth: 14, puffiness: 8, irregularity: 0.6 } }]}
      >
        BUMPY
      </Badge>
      <Badge
        {...args}
        grade={undefined}
        emphasis="low"
        variant="outline"
        base="rounded-rect"
        baseParams={{ erosion: 0.27 }}
        effects={[{ type: 'bites', params: { biteRadius: 3, biteSpacing: 8 } }]}
      >
        STAMP
      </Badge>
      <Badge
        {...args}
        grade="info"
        variant="solid"
        base="chamfered-rect"
        baseParams={{ chamfer: 6 }}
        effects={[
          { type: 'bites', params: { biteRadius: 2.5, biteSpacing: 7 } },
          { type: 'spikes', params: { count: 18, length: 6, baseWidth: 2, diagonalScale: 0.4 } },
        ]}
      >
        DUAL
      </Badge>
      <Badge
        {...args}
        grade={undefined}
        emphasis="high"
        variant="outline"
        base="rounded-rect"
        baseParams={{ erosion: 0.4 }}
        effects={[{ type: 'scallops', params: { scallopRadius: 5, scallopSpacing: 12 } }]}
      >
        SCALLOPS
      </Badge>
      <Badge
        {...args}
        grade={undefined}
        emphasis="low"
        variant="solid"
        base="rounded-rect"
        baseParams={{ erosion: 0.67 }}
        effects={[{ type: 'scallops', params: { scallopRadius: 3, scallopSpacing: 7, irregularity: 0.5 } }]}
      >
        WAVY
      </Badge>
      <Badge
        {...args}
        grade="warn"
        variant="solid"
        base="rounded-rect"
        baseParams={{ erosion: 0 }}
        effects={[
          { type: 'bevel', params: { bevelWidth: 6, lightFrom: 'tl' } },
          { type: 'sheen', params: { lightFrom: 'tl', intensity: 0.22 } },
          { type: 'rivets', params: { radius: 2.4, inset: 7, lightFrom: 'tl' } },
        ]}
      >
        PLAQUE
      </Badge>
      <Badge
        {...args}
        grade="info"
        variant="solid"
        base="rounded-rect"
        baseParams={{ erosion: 0.4 }}
        effects={[
          { type: 'scallops', params: { scallopRadius: 4, scallopSpacing: 9 } },
          { type: 'bevel', params: { bevelWidth: 4, lightFrom: 'br' } },
          { type: 'sheen', params: { lightFrom: 'br', intensity: 0.18 } },
        ]}
      >
        STACKED
      </Badge>
    </div>
  ),
};

/** Pills in the outline variant beside a solid one, as a status column shows them. */
export const StatusPills: Story = {
  argTypes: fixed(...ALL),
  render: () => (
    <div className={`${st.row} ${st.tightRow}`}>
      <Badge shape="pill" emphasis="high" variant="outline" >active</Badge>
      <Badge shape="pill" grade="warn" variant="outline" >ambient</Badge>
      <Badge shape="pill" grade="info" variant="outline" >hotkey</Badge>
      <Badge shape="pill" grade="danger" variant="solid" >inactive</Badge>
    </div>
  ),
};
