import {
  forwardRef, type ButtonHTMLAttributes, type CSSProperties, type ForwardRefExoticComponent, type ReactElement,
  type ReactNode, type Ref, type RefAttributes,
} from 'react';
import {
  buttonParts, measureButton, type ButtonFace, type ButtonLayout, type ButtonPart, type ButtonSize,
  type HeadlessComponent, type MeasureEnv,
} from '@weasel-js/ui-logic';
import { nodeRuns, nodeText, opaqueElementIn, reusableNode } from '../../nodeText';
import type { DomTarget } from '../../createDomMeasureEnv';
import s from './Button.module.css';
import { Spinner } from '../Spinner';
import { ButtonTooltip, type TooltipFields } from '../Tooltip/buttonTooltip';
import type { DisableableProps } from '../Disabled';
import { type AppearanceProps, useAppearance } from '../appearance';
import { useControlSize } from '../ControlSize';
import { shows } from '../Field/fieldSemantics';
import type { DataAttributes } from '../../nativeProps';

export type { ButtonSize } from '@weasel-js/ui-logic';

/** Visual weight of a button. Defaults to `solid`. `link` drops the
 *  control box and is styled as a hyperlink -- for an in-page navigation that
 *  is still a button, not an `<a href>`. It stays a native `<button>`, which a
 *  line lays out as one atomic box: a label that does not fit the rest of the
 *  line moves to the next one whole, where a hyperlink's text would wrap. The
 *  confirming button is `stance="confirm"` on a `solid` one. */
export type ButtonVariant = 'solid' | 'ghost' | 'link';

/** The `<button>` attributes {@link Button} writes itself, from `pressed`, `loading`, `disabled`, and its
 *  accessible name, and its content, which its parts' slots are. */
export type ButtonOwnedAttribute =
  | 'aria-pressed' | 'aria-busy' | 'aria-disabled' | 'aria-label' | 'disabled' | 'children' | 'dangerouslySetInnerHTML';

/** The native `<button>` attributes and handlers a {@link Button} passes through: every one but those it writes
 *  itself. A handler runs as given; `className` joins the button's own and `style` merges over its appearance. */
export type ButtonDomProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, ButtonOwnedAttribute> & DataAttributes;

/** What every {@link Button} takes. */
export type ButtonBase = ButtonDomProps & {
  variant?: ButtonVariant;
  /** Default: the nearest `ControlSizeScope`'s, else `'md'`. `xs` is a button's alone, for dense chrome such as a
   *  title bar: no scope sets it, so it is given here or not at all. */
  size?: ButtonSize;
  /** A button that stays down: renders `aria-pressed` and holds the active
   *  treatment while it is on. For a control that reports a state rather than
   *  firing an action -- a panel toggle, a mode switch. Left off, the button
   *  announces no pressed state at all, which is what an action button wants. */
  pressed?: boolean;
  loading?: boolean;
  /** Default `'button'`. */
  type?: 'button' | 'submit' | 'reset';
  children?: ReactNode;
} & AppearanceProps & TooltipFields & DisableableProps;

/** A button with a visible label, which names it. */
export type ButtonRegular = ButtonBase & {
  iconOnly?: false;
  'aria-label'?: string;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  /** Draws the button across all the width it is offered. */
  fullWidth?: boolean;
};

/** A button showing only its icon, its `children`, which `aria-label` has to name. It stays square with that one
 *  icon, so the options only a labeled button has are refused. */
export type ButtonIconOnly = ButtonBase & {
  iconOnly: true;
  'aria-label': string;
  leadingIcon?: never;
  trailingIcon?: never;
  fullWidth?: never;
};

/**
 * Props for {@link Button}. Setting `iconOnly` makes `aria-label` required,
 * since an icon-only button has no text for a screen reader to announce.
 */
export type ButtonProps = ButtonRegular | ButtonIconOnly;

/**
 * Standard button. `loading` swaps the leading icon for a spinner, marks the
 * button `aria-busy`, and leaves the label in place; it does not disable the
 * button, so pass `disabled` too if the click should be blocked.
 *
 * `shortcut` adds a kit tooltip reading `Name (⌘S)`, named by `aria-label` or
 * string children, the way `ActionButton` and `SegmentedBar` items show theirs;
 * `tooltip` replaces that text with any content. A disabled button with a
 * `disabledReason` keeps its tooltip, which reads `Name: reason`.
 *
 * Every other native `<button>` attribute and handler passes through ({@link ButtonDomProps}): `aria-expanded`
 * and `aria-controls` for a disclosure trigger, `tabIndex` and key handlers for a composite widget's roving focus,
 * `form`, `name`, and `value` for a submitter. `ref` forwards to the `<button>`.
 */
export const Button = forwardRef(function Button(
  props: ButtonProps,
  ref: Ref<HTMLButtonElement>,
) {
  const { holdsValue = props.pressed !== undefined, ...own } = props as ButtonProps & ValueHeld;
  const {
    variant = 'solid',
    stance,
    grade,
    emphasis,
    tint,
    pressed,
    disabled,
    loading,
    fullWidth,
    iconOnly,
    'aria-label': ariaLabel,
    type = 'button',
    className,
    style,
    children: given,
    shortcut,
    tooltip,
    disabledReason,
    size: _size,
    leadingIcon: _leadingIcon,
    trailingIcon: _trailingIcon,
    ...native
  } = own;
  const scoped = useControlSize(props.size === 'xs' ? undefined : props.size);
  const size: ButtonSize = props.size === 'xs' ? 'xs' : scoped;

  const cls = [
    s.button,
    s[`variant_${variant}`],
    s[`size_${size}`],
    fullWidth && s.fullWidth,
    pressed && s.pressed,
    iconOnly && s.iconOnly,
    loading && s.loading,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  // Read once for the face and the tooltip and again to render, so a generator must not be spent by the first read.
  const children = reusableNode(given);
  const face = buttonFaceOf({ ...props, children, size });
  const appearance = useAppearance({ stance, grade, emphasis, tint });

  return (
    <ButtonTooltip
      tip={{ tooltip, shortcut, ariaLabel, label: children }}
      disabled={disabled}
      disabledReason={disabledReason}
      holdsValue={holdsValue}
    >
      <button
        {...native}
        ref={ref}
        type={type}
        className={cls}
        {...appearance}
        style={appearance.style || style ? { ...appearance.style, ...style } : undefined}
        disabled={disabled}
        aria-busy={loading ? true : undefined}
        aria-pressed={pressed}
        aria-label={ariaLabel}
        data-words={!face.iconOnly && face.label !== undefined ? '' : undefined}
      >
        {buttonParts(face).map((part) => <ButtonPartSlot key={part} part={part} face={face} label={children} />)}
      </button>
    </ButtonTooltip>
  );
});

/** Whether a button shows a value, which a read-only scope holds as it holds a toggle. Unset, one with `pressed` does. */
interface ValueHeld {
  holdsValue?: boolean;
}

/** {@link Button} for the kit's own value controls that are not toggles, such as `CycleButton`, which a read-only scope
 *  holds too. Not exported from the package. */
export const ValueButton = Button as ForwardRefExoticComponent<ButtonProps & ValueHeld & RefAttributes<HTMLButtonElement>>;

/** What a {@link Button} with `props` shows, as the shared measure reads it: its children are the label, or the
 *  icon when `iconOnly`, and a label that is not text is measured by `labelText`, by default its text content.
 *  Children that render nothing (`null`, a boolean, `''`, an empty iterable) are no label. A generator among them
 *  reads the same wherever it is read first, here, in `domButton` or in `Button`. */
export function buttonFaceOf(
  props: ButtonProps,
  labelText: (label: ReactNode) => string = nodeText,
): ButtonFace<ReactNode> {
  const { size = 'md', iconOnly, loading, leadingIcon, trailingIcon } = props;
  const children = reusableNode(props.children);
  if (iconOnly) return { size, iconOnly: true, icon: children, loading };
  if (!shows(children)) return { size, label: undefined, leadingIcon, trailingIcon, loading };
  // A label's own runs are its text content's; a `labelText` reads other text, whose runs props cannot show.
  const runs = labelText === nodeText ? nodeRuns(children) : undefined;
  return { size, label: labelText(children), ...(runs ? { runs } : {}), leadingIcon, trailingIcon, loading };
}

/** A {@link Button} as {@link domButton} reads it: its props, and how to read its label's text. */
export type DomButtonState = ButtonProps & {
  /** The text a label renders, where its React node does not hold it, as a component rendering a translation does
   *  not. Absent, the label is measured by its text content, and `measure` throws on a label holding a component. */
  labelText?(label: ReactNode): string;
  /** The label's drawn width in px, where its props cannot tell it: a font, weight or spacing a class sets. Absent,
   *  the label is measured from its text, a bold or italic run (`<b>`, `<em>`, an inline `fontWeight`) in its own
   *  font. */
  labelWidth?(label: ReactNode): number;
};

/** The slot before a label: it hands the button the label's baseline, as `measureButton` gives it. */
const leadSlot = (face: ButtonFace<ReactNode>, slot: string) => (face.label === undefined ? slot : `${slot} ${s.lead}`);

/** Beside a visible label, which names the button, an icon is decoration and is left out of the name, a titled svg
 *  included. With no label it stays exposed, since it may then be the button's only name. */
const decorative = (face: ButtonFace<ReactNode>): true | undefined => (face.label === undefined ? undefined : true);

/** One part of a button as the DOM draws it: a slot `Button.module.css` lays out from the tokens `measureButton`
 *  reads. */
function ButtonPartSlot(
  { part, face, label }: { part: ButtonPart; face: ButtonFace<ReactNode>; label: ReactNode },
): ReactNode {
  switch (part) {
    case 'spinner': return face.iconOnly ? <Spinner /> : <span className={leadSlot(face, s.spinnerSlot)}><Spinner /></span>;
    case 'icon': return <span className={s.iconSlot}>{face.icon}</span>;
    case 'leading': return <span className={leadSlot(face, s.iconSlot)} aria-hidden={decorative(face)}>{face.leadingIcon}</span>;
    case 'trailing': return <span className={s.iconSlot} aria-hidden={decorative(face)}>{face.trailingIcon}</span>;
    case 'label': return <span className={s.label}>{label}</span>;
  }
}

/** A `style` property, kebab-cased, that sizes a button or one of its parts. */
const SIZING_STYLE = new RegExp(
  '^(?:(?:min-|max-)?(?:width|height|inline-size|block-size)|padding(?:-.+)?|font(?:-.+)?|line-height|letter-spacing'
  + '|word-spacing|text-transform|(?:row-|column-)?gap|display|box-sizing|writing-mode'
  + '|border(?:-(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?(?:-(?:width|style))?'
  + '|--btn-(?:height|padx|fontsize|fontweight))$',
);

const kebab = (key: string): string => (key.startsWith('--') ? key : key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`));

/** `env` as the drawn button reads it under `style`: a `--wzl-*` token the style sets is the button's own. Throws on a
 *  style that sizes the button some other way, whose CSS value (a percentage, a `calc()`, a `var()`) a state cannot
 *  resolve. */
function styledEnv(style: CSSProperties | undefined, env: MeasureEnv): MeasureEnv {
  const tokens = new Map<string, string>();
  for (const [key, value] of Object.entries(style ?? {}) as [string, unknown][]) {
    if (value == null || value === '') continue;
    const name = kebab(key);
    if (name.startsWith('--wzl-')) tokens.set(name, String(value));
    else if (SIZING_STYLE.test(name)) {
      throw new Error(`domButton.measure: \`style.${key}\` sizes the button, which measure cannot read from a state; pass a fixed width as the constraints, or set a \`--wzl-button-*\` token`);
    }
  }
  if (tokens.size === 0) return env;
  return {
    token: (name) => tokens.get(name) ?? env.token(name),
    text: (text, font) => env.text(text, font),
    family: env.family && (() => env.family?.()),
    direction: env.direction && (() => env.direction!()),
  };
}

/**
 * {@link Button} on the measure/draw contract a HUD button implements too: `measure` is `@weasel-js/ui-logic`'s
 * `measureButton` (pass `createDomMeasureEnv(el)` for any element in the themed root), and `draw` renders the button.
 * A `link` button is inline text with no box of its own, so `measure` throws on one. It throws too on a label holding a
 * component, such as one rendering a translation, whose text it cannot see: pass the label's text as `labelText`. An
 * unsized button is `md` on both sides: `measure` cannot read a `ControlSizeScope`, so `draw` does not either.
 *
 * A `style` measures as the drawn button reads it: a `--wzl-*` token it sets (`--wzl-button-h`,
 * `--wzl-button-pad-x`) is the button's own theme, and one that leaves the box alone (a margin, a color) changes
 * nothing. One that sizes the button some other way (a width or height, padding, border, font, line height,
 * spacing, `display`, `--btn-height` and the other sizing knobs) makes `measure` throw, naming it: give a fixed
 * width as the constraints instead. Sizing set by a `className` cannot be seen at all.
 */
export const domButton: HeadlessComponent<DomButtonState, ButtonLayout, DomTarget<HTMLButtonElement>, ReactElement> = {
  measure: (state, c, env) => {
    if (state.variant === 'link') {
      throw new Error('domButton.measure: a `link` Button is sized by the text around it, not the button tokens');
    }
    // `.fullWidth` draws the button across all the width it is offered; an icon-only one stays square.
    const fills = state.fullWidth && !state.iconOnly && Number.isFinite(c.maxWidth);
    const children = reusableNode(state.children);
    const opaque = state.iconOnly || state.labelText ? undefined : opaqueElementIn(children);
    if (opaque !== undefined) {
      throw new Error(`domButton.measure: the label holds <${opaque}>, whose rendered text it cannot read; pass that text as \`labelText\``);
    }
    const styled = styledEnv(state.style, env);
    const read = buttonFaceOf({ ...state, children }, state.labelText);
    const face = state.labelWidth && read.label !== undefined ? { ...read, labelWidth: state.labelWidth(children) } : read;
    return measureButton(face, fills ? { ...c, minWidth: Math.max(c.minWidth, c.maxWidth) } : c, styled);
  },
  draw: ({ labelText: _text, labelWidth: _width, ...props }, target) => <Button {...props} ref={target.ref} size={props.size ?? 'md'} />,
};
