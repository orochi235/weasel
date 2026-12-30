import {
  forwardRef, useState,
  type CSSProperties, type FocusEvent, type HTMLAttributes, type MouseEvent, type ReactNode, type Ref, type RefObject,
} from 'react';
import { mergeProps } from 'react-aria';
import s from './Badge.module.css';
import { SHAPES, type BadgeShapeParams } from './shapes';
import { withDefaults } from './shapes/params';
import type { BadgeBase, BadgeBaseParams } from './bases';
import { EFFECTS, type BadgeEffectSpec } from './effects';
import { BadgeDeco } from './BadgeDeco';
import { useCrawlPhase } from './useCrawlPhase';
import { insetSource, resolveCompose } from './composeSpec';
import { axesIn, liftPadding } from './paddingSides';
import { useInsets } from './useInsets';
import type { BadgeInsets, BadgeShape, BadgeVariant, BadgeSize } from './types';
import { useSvgBox } from './useSvgBox';
import { useFocusOwner } from './useFocusOwner';
import { useResolvedPadding } from './useResolvedPadding';
import { useObjectRef } from 'react-aria';
import { BadgeRemove, BadgeTarget } from './BadgeLabel';
import { BadgeRoot } from './BadgeRoot';
import { badgeRoles, useUnnamedImageWarning } from './badgeRoles';
import { registryEntry } from './registryEntry';
import { type AppearanceProps, useAppearance } from '../appearance';
import type { EdgeCap } from './bases/edgeProfiles';
import { PowerlineSlotContext } from '../Powerline/slot';
import { usePowerlineProps } from './powerlineProps';

/** What {@link Badge} takes whatever its shape: every prop of {@link BadgeProps}
 *  but `shape`, `shapeParams`, `base`, `baseParams`, and the DOM attributes it passes through. */
export interface BadgeOwnProps extends AppearanceProps {
  variant?: BadgeVariant;
  size?: BadgeSize;
  /** "Edge bloat": offset every base perimeter sample outward by N CSS px along the normal
   *  before any compose effects run. Negative values shrink the silhouette. */
  bloat?: number;
  /** Padding in place of the size's own, a number of px or a CSS padding. The shape's insets add to each side it
   *  sets, as they add to the size's padding, so the label stays clear of the outline. */
  padding?: number | string;
  /**
   * For CSS-rendered shapes (pill, plain) that fragment across line wraps, controls how the
   * background/border behaves at each break.
   * - `'slice'` (default): decoration is severed at the break (looks like one continuous badge cut by the line).
   * - `'clone'`: each fragment paints its own complete decoration (looks like two separate badges).
   */
  breakStyle?: 'slice' | 'clone';
  /** When set, perimeter-pattern shapes (beavis, cloud, postage, scalloped) continuously shift their pattern. */
  crawl?: boolean | number;
  /** Compose-mode: with a `base`, the least the label is padded by on each side in place of that base's own, which a
   *  base whose outline dips into its box still grows. `badgeShapeComposition` gives a composed shape's, so a badge
   *  replaying it is padded as the named shape is. Without a `base` the shape's own insets apply and this is unread. */
  insets?: BadgeInsets;
  /** Compose-mode: layered effects applied around / over the base. With a `base`, these are its effects; without one,
   *  on a shape that composes itself from a base, they layer over the shape's own effects. A shape that composes
   *  nothing (pill, plain, and the shapes that draw their own outline) has no base for them to apply to. */
  effects?: BadgeEffectSpec[];
  /** Inside a `Powerline`: the cap on this badge's end edge, which the next segment's start edge adopts. A badge
   *  reports the edge it draws: on `base="powerline"` that is `baseParams.rightEdge`, else this cap, which it then
   *  draws; on any other registered `base` it is flat, since that outline has no cap. */
  endCap?: EdgeCap;
  onClick?: () => void;
  onRemove?: () => void;
  removeLabel?: string;
  href?: string;
  as?: 'span' | 'button' | 'a';
  children: ReactNode;
  className?: string;
  /** Optional style overrides merged with the badge's own style. Useful for setting CSS
   *  custom properties. */
  style?: CSSProperties;
  'aria-label'?: string;
  /**
   * Tooltip content. Wraps the badge in a kit tooltip trigger. A tooltip
   * trigger must be focusable and carry a role that announces its
   * description, so a badge that is neither a button nor a link joins the tab
   * order as `role="img"`, named by `aria-label` or else by its label's text.
   * On a badge with `onRemove`, the label is the trigger rather than the root.
   */
  tooltip?: ReactNode;
  /** Attributes for the element that takes the badge's action and focus: the label of a removable badge that has
   *  an action, or else the root. Handlers that must see a press or a key on that element itself. Its `role` wins
   *  over a tooltip badge's default `img`; the badge's own `aria-label`, `aria-labelledby` and `style` win over its. */
  labelProps?: HTMLAttributes<HTMLElement>;
}

/** DOM attributes a badge passes through to its root element, e.g. the ones
 *  `Focusable` supplies when a badge sits under a `TooltipTrigger`. */
export type BadgeDomProps = Omit<
  HTMLAttributes<HTMLElement>,
  keyof BadgeOwnProps | 'onClick' | 'children' | 'className' | 'style'
>;

/**
 * A badge's `shape` and `shapeParams`, discriminated on `shape` so the params are typed to that shape's own. A shape
 * with params names itself: with no `shape` the badge is a pill, which takes none. A `shape` held as any
 * {@link BadgeShape} may go without params.
 */
export type BadgeShapeProps =
  | { [S in BadgeShape]: S extends 'pill' ? { shape?: S; shapeParams?: BadgeShapeParams[S] } : { shape: S; shapeParams?: BadgeShapeParams[S] } }[BadgeShape]
  | { shape?: BadgeShape; shapeParams?: undefined };

/**
 * Compose-mode: `base` is the outline underneath the badge content, and when set it overrides `shape`. `baseParams`
 * is typed to that base's own params, and goes only with a `base`. A `base` held as any {@link BadgeBase} may go
 * without params. Should `baseParams` reach a badge whose `base` the registry does not hold, it sets keys over the
 * params of the base its shape composes itself from, as `effects` layer over the shape's.
 */
export type BadgeBaseProps =
  | { [B in BadgeBase]: { base: B; baseParams?: BadgeBaseParams[B] } }[BadgeBase]
  | { base?: BadgeBase; baseParams?: undefined };

/** Props for {@link Badge}: its own, the DOM attributes it passes through, its shape and its base. */
export type BadgeProps = BadgeOwnProps & BadgeDomProps & BadgeShapeProps & BadgeBaseProps;

function handlersOf(props: HTMLAttributes<HTMLElement> | undefined): HTMLAttributes<HTMLElement> {
  return Object.fromEntries(Object.entries(props ?? {}).filter(([name]) => /^on[A-Z]/.test(name)));
}

/** The break a badge's `style` sets, else its `breakStyle` prop. */
const breakOf = (style: CSSProperties | undefined, breakStyle: 'slice' | 'clone' | undefined) =>
  style?.boxDecorationBreak ?? style?.WebkitBoxDecorationBreak ?? breakStyle;

function badgeStyle(
  appearance: CSSProperties | undefined, insets: { top: number; right: number; bottom: number; left: number },
  padding: number | string | undefined, brk: CSSProperties['boxDecorationBreak'],
  labelStyle: CSSProperties | undefined, override: CSSProperties | undefined,
  writingMode: string, direction: string,
): CSSProperties {
  return {
    ...appearance,
    ['--badge-inset-top' as never]: `${insets.top}px`,
    ['--badge-inset-right' as never]: `${insets.right}px`,
    ['--badge-inset-bottom' as never]: `${insets.bottom}px`,
    ['--badge-inset-left' as never]: `${insets.left}px`,
    ...liftPadding(labelStyle, padding, writingMode, direction, override, true),
    // One break on both properties, the style's over the prop's: the two are aliases, and given apart, which one a
    // browser keeps depends on the order it applies them.
    ...(brk !== undefined && { boxDecorationBreak: brk, WebkitBoxDecorationBreak: brk }),
  };
}

/**
 * The physical padding each logical side of a split pill or plain badge's label reaches over, in its resolved
 * writing mode and direction, as references to the stylesheet's per-side properties so a size or inset change
 * still follows without a render.
 */
function hitSides(writingMode: string, direction: string): CSSProperties {
  const { block, inline } = axesIn(writingMode, direction);
  return {
    ['--_side-is' as never]: `var(--_pad-${inline[0]})`,
    ['--_side-ie' as never]: `var(--_pad-${inline[1]})`,
    ['--_side-bs' as never]: `var(--_pad-${block[0]})`,
    ['--_side-be' as never]: `var(--_pad-${block[1]})`,
  };
}

/** The module that draws `shape`, or pill's for a shape the registry does not hold, and its params with defaults. */
function resolveShape(shape: BadgeShape, shapeParams: unknown) {
  const known = registryEntry(SHAPES, shape);
  const shapeModule = known ?? SHAPES.pill;
  const params = withDefaults<Record<string, unknown>>(shapeModule.defaults ?? {}, shapeParams as Record<string, unknown> | undefined);
  return { shapeModule, resolvedShape: known ? shape : 'pill', params };
}

type ArtProps = Pick<BadgeProps, 'shape' | 'shapeParams' | 'base' | 'baseParams' | 'effects' | 'insets' | 'bloat' | 'crawl'> & {
  variant: BadgeVariant;
};

function useBadgeArt(
  { shape = 'pill', shapeParams, base, baseParams, effects, insets: insetsProp, bloat, crawl, variant }: ArtProps,
  rootRef: RefObject<HTMLElement | null>, focused: boolean,
) {
  const { shapeModule, resolvedShape, params } = resolveShape(shape, shapeParams);
  // Compose-mode: explicit `base` prop wins; otherwise the shape may declare its own `compose()` spec, which the
  // `effects` and `baseParams` props add to.
  const compose = resolveCompose(shapeModule, params, { base, baseParams, effects });
  const { base: composeBase, baseParams: composeBaseParams, effects: resolvedEffects } = compose;
  const crawls = composeBase && resolvedEffects?.some((effect) => registryEntry(EFFECTS, effect.type)?.crawls);
  const phase = useCrawlPhase(crawls ? crawl : undefined, rootRef);
  // The SVG and the content are held as nodes, not refs, so a remount under them (a tooltip coming or going, a change
  // of root element) is watched in place of the node it replaced.
  const [deco, setDeco] = useState<SVGSVGElement | null>(null);
  // A shape that builds its own outline is drawn for the box too: its focus ring and its fit are in CSS px.
  const box = useSvgBox(deco, composeBase ?? shapeModule.build);

  const [content, setContent] = useState<HTMLSpanElement | null>(null);
  const insets = useInsets<unknown>(
    insetSource(shapeModule, params, composeBase, compose.fromProp, insetsProp),
    composeBase ? composeBaseParams : params,
    content,
    composeBase ? { effects: resolvedEffects, bloat: bloat ?? 0 } : undefined,
  );
  const decoSvg = (
    <BadgeDeco
      svgRef={setDeco}
      compose={compose}
      shapeModule={shapeModule}
      params={params}
      box={box}
      bloat={bloat ?? 0}
      variant={variant}
      focused={focused}
      phase={phase}
    />
  );

  return { shape: compose.fromProp ? 'compose' : resolvedShape, resolvedShape, insets, decoSvg, setContent };
}

/**
 * A small labelled chip. Renders as a `<span>`, or as a `<button>`/`<a>` when
 * given `onClick`/`href` — override with `as`.
 *
 * With `onRemove` the root is always a `<span>`, since neither a button nor a
 * link may hold the remove button. The label inside it takes the action
 * instead, as a `role="button"` element or an `<a>`, along with `aria-label`
 * and the tooltip, and the remove button sits beside it.
 *
 * Beyond the built-in {@link BadgeShape} silhouettes, a badge can be composed:
 * `base` picks the underlying outline and `effects` layer perimeter treatments
 * over it, which stack additively. `bloat` pushes the whole silhouette outward
 * along its normals before effects run, and `crawl` animates perimeter
 * patterns.
 *
 * `ref` and any other DOM attributes forward to the root element.
 */
export const Badge = forwardRef(function Badge(props: BadgeProps, ref: Ref<HTMLElement>) {
  const {
    shape = 'pill',
    stance,
    grade,
    emphasis,
    tint,
    variant = 'outline',
    size = 'sm',
    onClick,
    onRemove,
    removeLabel,
    href,
    children,
    className,
    shapeParams,
    bloat,
    padding,
    style: styleOverride,
    breakStyle,
    crawl,
    base,
    baseParams,
    effects,
    insets: insetsProp,
    tooltip, labelProps,
    as: _as,
    'aria-label': _ariaLabel,
    onFocus,
    onBlur,
    ...domProps
  } = usePowerlineProps(props);
  const roles = badgeRoles(props, labelProps, domProps);
  const { element, split, focus: focusAttrs } = roles;
  useUnnamedImageWarning(roles);
  const [focused, setFocusOwner] = useFocusOwner();

  const rootRef = useObjectRef(ref);
  // Unsplit, the root is the element that takes the action, so it carries what the label would.
  const own = split ? undefined : labelProps;
  const cls = [s.badge, className, own?.className].filter(Boolean).join(' ');
  const rootClick = own?.onClick === undefined ? onClick : (e: MouseEvent<HTMLElement>) => {
    own.onClick!(e);
    if (!e.defaultPrevented) onClick?.();
  };
  const appearance = useAppearance({ stance, grade, emphasis, tint });

  const { shape: drawnShape, resolvedShape, insets, decoSvg, setContent } = useBadgeArt(
    { shape, shapeParams, base, baseParams, effects, insets: insetsProp, bloat, crawl, variant }, rootRef, focused,
  );
  // Unsplit, the label's style is the root's, under the badge's own, so its padding lifts like any other.
  const brk = breakOf(styleOverride, undefined) ?? breakOf(own?.style, breakStyle);
  // A split pill or plain label's hit area maps the root's physical padding onto its logical sides.
  const hitArea = split && drawnShape !== 'compose' && (resolvedShape === 'pill' || resolvedShape === 'plain');
  const powerline = base === 'powerline';
  const resolved = useResolvedPadding(rootRef, padding, own?.style, hitArea || powerline || Boolean(onRemove), styleOverride);
  const style = {
    ...badgeStyle(appearance.style, insets, resolved.padding, brk, resolved.style, resolved.override, resolved.writingMode, resolved.direction),
    ...(hitArea && hitSides(resolved.writingMode, resolved.direction)),
  };

  const commonProps = {
    ...domProps,
    ...own,
    ...mergeProps(handlersOf(own), handlersOf(domProps)),
    ...appearance,
    role: split ? domProps.role : focusAttrs.role,
    className: cls,
    style,
    'data-writing-mode': onRemove ? resolved.writingMode : undefined,
    'data-direction': powerline ? resolved.direction : undefined,
    'data-shape': drawnShape,
    'data-variant': variant,
    'data-size': size,
    // What the break resolves to, so the label's hit area follows one a class or stylesheet sets. Until the root
    // has laid out, what the props and style say.
    'data-break': resolved.decorationBreak ?? brk,
    'data-focused': focused ? 'true' : undefined,
    onFocus: (e: FocusEvent<HTMLElement>) => { if (!split && e.target === e.currentTarget) setFocusOwner(e.currentTarget); own?.onFocus?.(e); onFocus?.(e); },
    onBlur: (e: FocusEvent<HTMLElement>) => { if (!split && e.target === e.currentTarget) setFocusOwner(null); own?.onBlur?.(e); onBlur?.(e); },
    'aria-label': split ? undefined : focusAttrs['aria-label'],
    'aria-labelledby': split ? undefined : focusAttrs['aria-labelledby'],
  };

  const inner = (
    <>
      {decoSvg}
      <PowerlineSlotContext.Provider value={null}>
        <span ref={setContent} className={s.content}>
          {split ? (
            <BadgeTarget element={element} href={href} onClick={onClick} focus={focusAttrs} tooltip={tooltip} onFocusChange={setFocusOwner} extra={labelProps}>
              {children}
            </BadgeTarget>
          ) : <span>{children}</span>}
          {onRemove && <BadgeRemove label={removeLabel} onRemove={onRemove} />}
        </span>
      </PowerlineSlotContext.Provider>
    </>
  );

  return (
    <BadgeRoot element={element} split={split} rootProps={commonProps} rootRef={rootRef} href={href} onClick={rootClick} tooltip={tooltip}>
      {inner}
    </BadgeRoot>
  );
});
