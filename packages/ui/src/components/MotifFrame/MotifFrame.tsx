import { createContext, type ReactNode, useContext, useId, useLayoutEffect, useRef } from 'react';
import { useAppearance } from '../appearance';
import { Disabled } from '../Disabled';
import { CarriedFocus } from './carryFocus';
import s from './MotifFrame.module.css';
import { divider } from './motifs/divider';
import { rule } from './motifs/rule';
import { sheet } from './motifs/sheet';
import { drawn } from './root';
import type { FrameKind, Motif, MotifFrameProps, RootProps } from './types';
import { getOwn } from '@weasel-js/registry';

const BUILT_IN: Readonly<Record<FrameKind, Motif>> = { panel: sheet(), group: rule(), subpanel: divider() };

/** Only what a `<DefaultMotif>` named, so a frame's `fallback` can sit between it and the built-in motif. */
const MotifContext = createContext<Readonly<Partial<Record<FrameKind, Motif>>>>({});

/** The motifs a `<DefaultMotif named>` above defines, for a frame asked for one by name. */
const NamedMotifContext = createContext<Readonly<Record<string, Motif>>>({});

/** Props for `<DefaultMotif>`: the motif for each kind of frame, where it changes. */
export type DefaultMotifProps = Partial<Record<FrameKind, Motif>> & {
  /** Motifs a frame below can ask for by name, as a schema's group does with its `motif`. A name defined further
   *  up and again here takes this one. */
  named?: Readonly<Record<string, Motif>>;
  children: ReactNode;
};

/**
 * Names the motif each kind of `<MotifFrame>` below draws in when it is given
 * none — `panel` for `PropertyPanel`s, `group` for `PropertyGroup`s and plain
 * frames, `subpanel` for `Subpanel`s. A kind left out keeps the motif from
 * further up. It is how an app sets a theme's frames in that theme's look, as
 * `titlebar()` for groups under a desktop theme, without turning every
 * subpanel into a window too.
 *
 * A component with a look of its own passes it as the frame's `fallback`, so
 * only a motif an app names here replaces it.
 *
 * A `PropertyPanel` keeps its colors and title type, from the `--wzl-panel-*`
 * slots, in whatever motif it draws in; the motif decides only its geometry.
 * A `<MotifFrame kind="panel">` of its own takes a frame's slots, as any other does.
 */
export function DefaultMotif({ children, named, ...kinds }: DefaultMotifProps) {
  const outer = useContext(MotifContext);
  const outerNamed = useContext(NamedMotifContext);
  const frames = <MotifContext.Provider value={over(outer, kinds)}>{children}</MotifContext.Provider>;
  return <NamedMotifContext.Provider value={named ? over(outerNamed, named) : outerNamed}>{frames}</NamedMotifContext.Provider>;
}

/** `outer` with each motif `inner` gives laid over it; a key given as `undefined` keeps the outer motif. */
function over<T extends Readonly<Record<string, Motif | undefined>>>(outer: T, inner: { readonly [K in keyof T]?: Motif }): T {
  const given = Object.entries(inner).filter(([, motif]) => motif !== undefined);
  return Object.fromEntries([...Object.entries(outer), ...given]) as T;
}

/**
 * A titled frame around anything, drawn in a motif: `rule` (a title between
 * two rules, a group's default), `stereo` (a label bar along one edge), `notch` (the
 * title cut into the border), `tab`, `plaque` (the tint fills the frame) or
 * `titlebar` (a strip across the top), `sheet` (a raised sheet titled along the
 * top, a panel's default), `divider` (a title and a rule, a subpanel's default) or
 * `well` (a sunken well, a settings form's groups). A `<DefaultMotif>` above changes the default for each `kind`.
 *
 * Every motif colors itself from the same appearance props, so a theme that
 * recolors one recolors all of them. The root is a `group` named by its title.
 */
export function MotifFrame({
  title,
  motif,
  kind = 'group',
  fallback,
  role = 'group',
  inline,
  note,
  level,
  leading,
  actions,
  twisty,
  twistyAt,
  attrs,
  hidden,
  disabled,
  children,
  className,
  stance,
  grade,
  emphasis,
  tint,
  onContextMenu,
}: MotifFrameProps) {
  const titleId = useId();
  const appearance = useAppearance({ stance, grade, emphasis, tint });
  const inherited = useContext(MotifContext);
  const named = useContext(NamedMotifContext);
  // A twisty moved to the heading's other end is a new element in every motif; this carries focus across the move.
  const carryRef = useRef(false);
  const twistyShown = !hidden && drawn(twisty);
  // A twisty that went away for good leaves nothing to carry focus to, so a later one does not take it.
  useLayoutEffect(() => {
    if (!twistyShown) carryRef.current = false;
  });
  if (hidden) return null;
  const asked = typeof motif === 'string' ? getOwn(named, motif) : motif;
  const chosen = asked ?? inherited[kind] ?? fallback ?? BUILT_IN[kind];
  const root: RootProps = {
    ...attrs,
    ...appearance,
    className: [s.frame, className].filter(Boolean).join(' '),
    ...(drawn(title) ? { role, 'aria-labelledby': titleId } : {}),
    ...(disabled ? { 'data-disabled': '' } : {}),
    'data-motif': chosen.id,
    ...(onContextMenu ? { onContextMenu } : {}),
  };
  const shownTitle = disabled && drawn(title) ? <span className={s.titleDisabled}>{title}</span> : title;
  // A scope, not `inert` on the root, so the heading's controls stay live: one of them may turn the frame back on.
  const body = <Disabled when={disabled === true}>{children}</Disabled>;
  // An undrawn twisty stays undrawn, so a motif's `headed()` answers as before.
  const carried = twistyShown ? <CarriedFocus carryRef={carryRef}>{twisty}</CarriedFocus> : twisty;
  return chosen.render({ heading: { title: shownTitle, titleId, inline, note: drawn(note) ? <div data-wzl-frame-note="">{note}</div> : note, level, twisty: carried, twistyAt, leading, actions }, body, root });
}