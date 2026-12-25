import { useRef, useState, type ReactNode, type RefObject } from 'react';
import { useOverlayPortal } from '../../overlays/portalHost';
import { Input } from '../Input';
import { Popover, PopoverDialog } from '../Popover';
import s from './TokenField.module.css';
import { useOverlayMark } from '../../overlays/overlayOwner';

interface TokenEditorProps {
  /** The chip the popover opens against. */
  anchor: HTMLElement | null;
  /** Names the popover for assistive tech. */
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** The popover that edits one token, open while it is rendered. */
export function TokenEditor({ anchor, title, onClose, children }: TokenEditorProps) {
  const overlayMark = useOverlayMark();
  const { anchor: portalAnchor, provide, ready } = useOverlayPortal();
  const trigger: RefObject<HTMLElement | null> = { current: anchor };
  return (
    <>
      {portalAnchor}
      {ready && anchor && provide(
        <Popover
          triggerRef={trigger}
          open
          onOpenChange={(open) => { if (!open) onClose(); }}
          placement="bottom start"
          offset={4}
          className={s.popover}
          {...overlayMark}
        >
          <PopoverDialog aria-label={title} className={s.editor}>
            {children}
          </PopoverDialog>
        </Popover>,
      )}
    </>
  );
}

/** The editor a token gets without one of its own: its label as text, remade into a token as it is typed. An input
 *  method's preedit stays local until the composition ends, which commits its text once if it changed anything. */
export function TokenText({ value, maxLength, onCommit }: { value: string; maxLength?: number; onCommit: (text: string) => void }) {
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  /** The text as the composition under way found it, or `null` with none under way. */
  const composing = useRef<string | null>(null);
  // The host may change the token while it is open; the text follows unless the change is what was just typed.
  if (seen !== value) {
    setSeen(value);
    if (value !== text.trim()) setText(value);
  }
  return (
    <Input
      aria-label="Text"
      autoFocus
      value={text}
      maxLength={maxLength}
      onCompositionStart={(e) => { composing.current = e.currentTarget.value; }}
      onCompositionEnd={(e) => {
        const before = composing.current;
        composing.current = null;
        const composed = e.currentTarget.value;
        setText(composed);
        if (composed !== before) onCommit(composed.trim());
      }}
      onChange={(next) => {
        setText(next);
        if (composing.current === null) onCommit(next.trim());
      }}
    />
  );
}

/** The editor of the token at `index`: the caller's `renderEditor`, or else {@link TokenText} remaking it through
 *  `create`, in its popover. */
export function TokenEdit<T>({ token, index, anchor, label, create, maxLength, renderEditor, set, onClose }: {
  token: T;
  index: number;
  anchor: HTMLElement | null;
  label: (token: T) => string;
  create: (text: string) => T | undefined;
  maxLength?: number;
  renderEditor?: (token: T, set: (next: T) => void, index: number) => ReactNode;
  set: (next: T) => void;
  onClose: () => void;
}) {
  return (
    <TokenEditor anchor={anchor} title={`Edit ${label(token) || 'empty token'}`} onClose={onClose}>
      {renderEditor
        ? renderEditor(token, set, index)
        : <TokenText value={label(token)} maxLength={maxLength} onCommit={(text) => {
            const next = create(text);
            if (next !== undefined) set(next);
          }} />}
    </TokenEditor>
  );
}
