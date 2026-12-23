import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { arrowDir, imeKey } from '@weasel-js/ui-input';
import { inlineDirection } from '../../useRovingTabIndex';
import f from '../Field/Field.module.css';
import { TokenChip } from './TokenChip';
import { useTokenDrag } from './tokenDrag';
import { TokenEdit } from './TokenEditor';
import { useTokenDraft } from './tokenDraft';
import { chipKey, useTokenFocus } from './tokenFocus';
import s from './TokenField.module.css';
import type { HoldProps } from '../Disabled';
import { useNativeHold } from '../Disabled/nativeHold';

/** Props for {@link TokenField}. Disabled or read-only, nothing is typed, edited, moved, or removed. */
export interface TokenFieldProps<T = string> extends HoldProps {
  value: readonly T[];
  /** Every add, edit, removal and move, with the whole list. */
  onChange: (next: T[]) => void;
  /** A token's text on its chip. Without it the tokens are strings, shown as they are. */
  label?: (token: T) => string;
  /** Shown while the pointer rests on a token or it has focus. */
  tooltip?: (token: T) => ReactNode;
  /** The token typed text makes, or `undefined` to refuse the text. Without it the tokens are strings, kept as typed. */
  create?: (text: string) => T | undefined;
  /** Draws the controls in a token's popover. Without it the popover holds a text field of the token's label,
   *  and the text it commits remakes the token through `create`. */
  renderEditor?: (token: T, set: (next: T) => void, index: number) => ReactNode;
  /** What is wrong with the token at `index`, if anything: its chip reads as invalid and its tooltip says why. */
  problem?: (tokens: readonly T[], index: number) => string | undefined;
  /** Tokens can be moved: dragged, or Alt+Left / Alt+Right on a focused one. */
  reorder?: boolean;
  /** Tokens cannot be removed at this many. */
  minItems?: number;
  /** Tokens cannot be added at this many. */
  maxItems?: number;
  /** Shown in the empty text field, whether or not there are tokens, to mark where a new one is typed. */
  placeholder?: string;
  /** The most characters a typed token takes, counted as an `<input>`'s `maxLength` counts them. A longer one in
   *  pasted text makes no token and stays in the field. */
  maxLength?: number;
  /** Whether the token at `index` opens no editor. It can still be moved and removed. */
  locked?: (index: number) => boolean;
  /** Names the field for assistive tech; each token is named by its label. */
  'aria-label'?: string;
  className?: string;
}

/** {@link TokenFieldProps} for tokens that are not strings, which have to be labeled and made. */
export type ItemTokenFieldProps<T> = TokenFieldProps<T> & Required<Pick<TokenFieldProps<T>, 'label' | 'create'>>;

/** Text that ends a token as it is typed. */
const SEPARATORS = new Set(['Enter', ',']);

/** Whether `next` differs from `prev` anywhere but at index `at`. */
function changedBesides<T>(prev: readonly T[], next: readonly T[], at: number): boolean {
  return prev.length !== next.length || prev.some((t, i) => i !== at && !Object.is(t, next[i]));
}

/**
 * A list edited as a row of chips that wraps, with a text field after them. Typing and pressing Enter or a comma
 * adds a token, as does each comma in pasted text and leaving the field with text in it. A click on a chip, or Enter
 * on a focused one, opens a popover that edits it; its × removes it.
 *
 * From the keyboard, Left and Right move between the chips and the field, Backspace or Delete removes a focused
 * chip, and Backspace in the empty field moves to the last chip. With `reorder`, chips are dragged into place or
 * moved with Alt+Left / Alt+Right.
 */
export function TokenField(props: TokenFieldProps): ReactNode;
export function TokenField<T>(props: ItemTokenFieldProps<T>): ReactNode;
export function TokenField<T>({
  value,
  onChange: report,
  label = String,
  tooltip,
  create = (text) => text as T,
  renderEditor,
  problem,
  reorder = false,
  minItems = 0,
  maxItems = Infinity,
  placeholder,
  maxLength,
  locked,
  'aria-label': ariaLabel,
  className, ...own
}: TokenFieldProps<T>) {
  // Held for a reason, the text field stays focusable, read-only, and described by the reason.
  const hold = useNativeHold(own);
  const disabled = hold.refuses;
  const { onChange } = hold.callbacks({ onChange: report });
  // Read-only, the chips still take focus so their values can be read.
  const reachable = hold.access.state !== 'disabled';
  const [editing, setEditing] = useState<number | null>(null);
  const [seen, setSeen] = useState(value);
  const focus = useTokenFocus();
  const movable = reorder && !disabled;
  const removable = !disabled && value.length > minItems;
  const editable = (at: number): boolean => !disabled && at < value.length && locked?.(at) !== true;
  const edit = (at: number): void => { if (editable(at)) setEditing(at); };
  // A drag begun before the field was held drops nothing.
  const { drag, ref, idOf } = useTokenDrag(value, (next, at) => { if (!movable) return; onChange(next); focus.request(at); }, edit);
  const { draft, full, commit, type, paste, composition } = useTokenDraft({ value, onChange, create, maxItems, maxLength, focusChip: focus.request, held: disabled });

  const remove = (at: number): void => {
    if (!removable) return;
    onChange(value.filter((_, i) => i !== at));
    focus.request(value.length === 1 ? 'input' : Math.max(0, at - 1));
  };
  const set = (at: number, next: T): void => { if (editable(at)) onChange(value.map((v, i) => (i === at ? next : v))); };

  const onInputKey = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (imeKey(e.nativeEvent)) return;
    const caretAtStart = e.currentTarget.selectionStart === 0 && e.currentTarget.selectionEnd === 0;
    // A comma is never text: typed into an empty field it would become the next token. Enter there is left alone.
    if (SEPARATORS.has(e.key) && (e.key !== 'Enter' || draft.trim() !== '')) {
      e.preventDefault();
      if (draft.trim() !== '') commit(true);
    } else if (value.length > 0 && caretAtStart && ((e.key === 'Backspace' && draft === '') || (!e.metaKey && !e.ctrlKey && arrowDir(e.key, { orientation: 'horizontal', dir: inlineDirection(e.currentTarget) }) === -1))) {
      e.preventDefault();
      focus.request(value.length - 1);
    }
  };
  const onChipKey = (e: KeyboardEvent<HTMLElement>, at: number): void => {
    const act = e.target === e.currentTarget && reachable ? chipKey(e, inlineDirection(e.currentTarget)) : null;
    if (act === null) return;
    e.preventDefault();
    if (act.kind === 'remove') remove(at);
    else if (act.kind === 'move') { if (movable && drag.nudge(idOf(at), at, act.by)) focus.request(at + act.by); }
    else focus.request(at + act.by >= value.length ? 'input' : Math.max(0, at + act.by));
  };

  // An editor follows its token by index, so a list change made elsewhere would move it onto another token: it closes.
  let current = editing;
  if (seen !== value) {
    setSeen(value);
    if (current !== null && changedBesides(seen, value, current)) current = null;
  }
  // The current hold, lock, and list govern an open editor: one they no longer allow closes and stays closed.
  const open = current !== null && editable(current) ? current : null;
  if (editing !== null && open === null) setEditing(null);
  return hold.wrap(
    <div
      ref={ref}
      className={[f.frame, s.field, className].filter(Boolean).join(' ')}
      role="group"
      aria-label={ariaLabel}
      data-disabled={disabled ? '' : undefined}
      onClick={(e) => { if (e.target === e.currentTarget) focus.request('input'); }}
    >
      {value.map((token, i) => (
        // Tokens have no identity beyond their position, and two may be equal.
        <TokenChip
          key={i}
          text={label(token)}
          problem={problem?.(value, i)}
          tooltip={tooltip?.(token)}
          id={idOf(i)}
          index={i}
          count={value.length}
          drag={drag.state}
          chipRef={(el) => { focus.chips.current[i] = el; }}
          onEdit={editable(i) ? () => edit(i) : undefined}
          onRemove={removable ? () => remove(i) : undefined}
          reachable={reachable}
          labelProps={{
            onKeyDown: (e) => onChipKey(e, i),
            ...(movable && { onPointerDown: drag.rowProps(idOf(i), i).onPointerDown }),
          }}
        />
      ))}
      <input
        ref={focus.input}
        type="text"
        className={s.input}
        aria-label={ariaLabel ? `Add to ${ariaLabel}` : 'Add'}
        value={draft}
        placeholder={placeholder}
        maxLength={maxLength}
        {...hold.attrs}
        disabled={hold.attrs.disabled === true || full}
        readOnly={disabled}
        onChange={(e) => type(e.target.value, (e.nativeEvent as Partial<InputEvent>).isComposing === true)}
        onPaste={paste}
        {...composition}
        onKeyDown={onInputKey}
        onBlur={() => commit(false)}
      />
      {open !== null && (
        <TokenEdit
          token={value[open]!}
          index={open}
          anchor={focus.chips.current[open] ?? null}
          label={label}
          create={create}
          maxLength={maxLength}
          renderEditor={renderEditor}
          set={(next) => set(open, next)}
          onClose={() => { setEditing(null); focus.request(open); }}
        />
      )}
    </div>
  );
}
