import { useCallback, useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useHover } from 'react-aria';
import { useKitSetting } from '@weasel-js/react';
import { Focusable } from '../../Tooltip/Focusable';
import { inlineMarkdownText } from '../../InlineMarkdown';
import { nodeText } from '../../../nodeText';
import { Tooltip, TooltipTrigger } from '../../Tooltip';
import { drawn } from '../../MotifFrame/root';
import { HELP_ICON, useRowHelp } from './rowHelp';
import s from './PropertyHelp.module.css';
import row from '../Properties.module.css';
import type {} from '../../../kitSettings';

/** Props for `<PropertyHelp>`. */
export interface PropertyHelpProps {
  /** What the help is about; a string names the button `About <label>`. */
  label: ReactNode;
  description?: string;
  /** What the setting reads when it is auto; the tooltip's last line, after the word
   *  `auto` drawn as an auto row's readout draws it. */
  autoValue?: ReactNode;
  /** Why the setting is disabled: a line of its own after the description. */
  disabledReason?: string;
  /**
   * A selector for the ancestor that is the help's row (`'tr'`), with the control the help is about in it.
   * Given, the ⓘ takes no focus, by Tab or by a click: the row's first control outside the ⓘ's own parent is
   * described by the help's text, and the tooltip opens when the keyboard brings focus to a control in the
   * row. Hovering the ⓘ opens it either way.
   */
  within?: string;
  /**
   * The label the help is about, drawn by the help. With `within`, hovering it opens the tooltip and no ⓘ is
   * drawn, unless the kit setting `help.icon` asks for one beside it.
   */
  children?: ReactNode;
}

/** A row label's `description` in a tooltip, shown off the label itself or off an ⓘ beside it. Exported
 *  for surfaces that draw a params label outside a `<PropertyRow>`. With no
 *  `within` it stands alone: a tooltip trigger has to be interactive to be
 *  keyboard-reachable, so it is a real button and a tab stop. */
export function PropertyHelp(props: PropertyHelpProps) {
  return <RowPropertyHelp {...props} textId={useId()} />;
}

/** {@link PropertyHelp} whose hidden text takes the id its row chose, for other controls to be described by. The
 *  package does not export it. */
export function RowPropertyHelp({ textId, label, description, autoValue, disabledReason, within, children, note }: PropertyHelpProps & {
  textId: string;
  /** Said in the hidden text alone: the row's owner shows it itself. */
  note?: string;
}) {
  const name = typeof label === 'string' ? label : 'this setting';
  const cue = useRef<HTMLElement | null>(null);
  // Held as state too, so the hidden text is added once the cue is mounted: a server render has no place for it.
  const [cueEl, setCueEl] = useState<HTMLElement | null>(null);
  const attach = useCallback((el: HTMLElement | null) => {
    cue.current = el;
    setCueEl(el);
  }, []);
  const help = useRowHelp(cue, within, textId);
  const inRow = within !== undefined;
  const icon = useKitSetting('help.icon') ?? HELP_ICON;
  const { hoverProps } = useHover({ onHoverChange: help.hover });
  // With only a note there is nothing the reader cannot see already, so no tooltip opens and no ⓘ is drawn.
  const tells = !!description || !!disabledReason || drawn(autoValue) || note === undefined;
  const bare = inRow && drawn(children) && (!icon || !tells);
  const { open, setOpen } = help;
  const host = inRow && cueEl ? textHostOf(cueEl) : null;
  useEffect(() => {
    const doc = cueEl?.ownerDocument;
    if (!bare || !open || !doc) return;
    // React Aria dismisses on Escape only for a trigger it holds a ref to, and the label is not one.
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
    };
    doc.addEventListener('keydown', onKeyDown, true);
    return () => doc.removeEventListener('keydown', onKeyDown, true);
  }, [bare, open, setOpen, cueEl]);
  const tip = (
    <Tooltip {...(bare ? { triggerRef: cue } : {})}>
      {description}
      {disabledReason && <span className={description ? `${s.reason} ${s.autoAfter}` : s.reason}>{disabledReason}</span>}
      {drawn(autoValue) && (
        <span className={description || disabledReason ? `${s.auto} ${s.autoAfter}` : s.auto}>
          <em className={row.autoWord}>auto</em> {autoValue}
        </span>
      )}
    </Tooltip>
  );
  // Outside the row: inside it would be part of a <label>'s text, and so of the control's name. The auto value goes
  // in as its text, since the tooltip already mounts the node.
  const text =
    host &&
    createPortal(
      <span id={textId} hidden>
        {description && inlineMarkdownText(description)}
        {disabledReason && <> {disabledReason}</>}
        {drawn(autoValue) && ` auto ${nodeText(autoValue)}`.trimEnd()}
        {note && ` ${note}`}
      </span>,
      host,
    );
  if (bare) {
    // The label stays in the accessible tree, so the control it names keeps its name; the keyboard reaches the
    // help through the row's control, which the text describes.
    return (
      <TooltipTrigger delay={0} open={help.open && tells} onOpenChange={help.setOpen} keepEscape>
        <span ref={attach} className={s.label} {...hoverProps}>
          {children}
        </span>
        {text}
        {tip}
      </TooltipTrigger>
    );
  }
  const stop = (e: MouseEvent): void => {
    // The wrapping <label> would otherwise actuate the row's control.
    e.preventDefault();
    e.stopPropagation();
  };
  return (
    // In a row the pointer is followed here, not by the trigger, whose hover exit would end a wait for focus.
    <TooltipTrigger delay={0} {...(inRow ? { open: help.open, onOpenChange: help.setOpen, keepEscape: true, trigger: 'focus' as const } : {})}>
      {children}
      <Focusable excludeFromTabOrder={inRow}>
        {inRow ? (
          // Not a <button>: that is a labelable element, and as the first one in a row's <label> it would be
          // the control the label names, in place of the row's own.
          <span
            {...hoverProps}
            ref={attach}
            role="img"
            aria-hidden
            className={s.help}
            onClick={stop}
            onMouseDown={(e) => {
              // A press would otherwise move focus here, off the control the reader was on.
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            ⓘ
          </span>
        ) : (
          <button
            type="button"
            className={s.help}
            aria-label={`About ${name}`}
            onClick={stop}
            onMouseDown={(e) => e.stopPropagation()}
          >
            ⓘ
          </button>
        )}
      </Focusable>
      {text}
      {tip}
    </TooltipTrigger>
  );
}

/** Where in-row help puts its hidden text: the shadow root or the body of the document `cue` is in, so the
 *  control's `aria-describedby` reaches it. */
function textHostOf(cue: HTMLElement): Element | DocumentFragment {
  const root = cue.getRootNode();
  return root.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? (root as DocumentFragment) : cue.ownerDocument.body;
}
