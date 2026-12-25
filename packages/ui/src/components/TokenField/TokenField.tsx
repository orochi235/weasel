import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useLatest } from '@weasel-js/react';
import { imeKey } from '@weasel-js/ui-input';
import { type EntryId, useEntryIds } from '../../entryIds';
import { inlineDirection } from '../../useRovingTabIndex';
import f from '../Field/Field.module.css';
import { useOpenToken } from './openToken';
import { TokenChip } from './TokenChip';
import { useTokenDrag } from './tokenDrag';
import { TokenEdit } from './TokenEditor';
import { useTokenDraft } from './tokenDraft';
import { chipKey, fieldKey, useTokenFocus } from './tokenFocus';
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
  /** The most characters a token takes, counted as an `<input>`'s `maxLength` counts them. Typing stops there; a
   *  longer one pasted, dropped or composed makes no token and stays in the field. */
  maxLength?: number;
  /** Whether the token at `index` opens no editor. It can still be moved and removed. */
  locked?: (index: number) => boolean;
  /** Names the field for assistive tech; each token is named by its label. */
  'aria-label'?: string;
  className?: string;
}

/** {@link TokenFieldProps} for tokens that are not strings, which have to be labeled and made. */
export type ItemTokenFieldProps<T> = TokenFieldProps<T> & Required<Pick<TokenFieldProps<T>, 'label' | 'create'>>;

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
  const focus = useTokenFocus();
  // Each chip's slot, which an open editor anchors to: unlike the badge, it is not replaced as removal comes and goes.
  const slots = useRef<(HTMLElement | null)[]>([]);
  // Each token's id, carried through the field's own edits and the host's changes, so an open editor follows its token.
  const { entries, write } = useEntryIds<T>(value, onChange);
  const { ids } = entries;
  const movable = reorder && !disabled;
  const removable = !disabled && value.length > minItems;
  const editable = (at: number): boolean => !disabled && at < value.length && locked?.(at) !== true;
  const { open, id: openId, edit, close } = useOpenToken(entries, editable);
  // A drag begun before the field was held drops nothing.
  const { drag, ref, idOf } = useTokenDrag(value, (move, at) => { if (!movable) return; write(move(value), move(ids)); focus.request(at); }, edit, !movable);
  const append = (made: T[]): void => write([...value, ...made], [...ids, ...made.map(() => null)]);
  const { draft, full, commit, type, blur, composition } = useTokenDraft({
    value, append, create, maxItems, maxLength, focusChip: focus.request, held: disabled, input: focus.input,
  });

  const remove = (at: number): void => {
    if (!removable) return;
    write(value.filter((_, i) => i !== at), ids.filter((_, i) => i !== at));
    focus.request(value.length === 1 ? 'input' : Math.max(0, at - 1));
  };
  // An editor may call its setter long after the render that gave it, on a list, a hold or a lock that has changed
  // since: it writes into the list as it is now, and only while its token is still there and still editable.
  const latest = useLatest({ entries, write, editable });
  const set = (id: EntryId, next: T): void => {
    const { entries: now, write: report, editable: allows } = latest.current;
    const at = now.ids.indexOf(id);
    if (at >= 0 && allows(at)) report(now.value.map((v, i) => (i === at ? next : v)), now.ids);
  };

  const onInputKey = (e: KeyboardEvent<HTMLInputElement>): void => {
    const act = imeKey(e.nativeEvent) ? null : fieldKey(e, draft, inlineDirection(e.currentTarget));
    if (act === null || (act === 'back' && value.length === 0)) return;
    // Held, Enter adds nothing, so it stays with the form around the field.
    if (act === 'add' && disabled) return;
    e.preventDefault();
    if (act === 'add') commit(true);
    else if (act === 'back') focus.request(value.length - 1);
  };
  const onChipKey = (e: KeyboardEvent<HTMLElement>, at: number): void => {
    const act = e.target === e.currentTarget && reachable ? chipKey(e, inlineDirection(e.currentTarget)) : null;
    if (act === null) return;
    // Full, the text field is disabled, so there is nowhere past the last chip: the key is left alone.
    if (act.kind === 'focus' && at + act.by >= value.length && full) return;
    e.preventDefault();
    if (act.kind === 'remove') remove(at);
    else if (act.kind === 'move') { if (movable && drag.nudge(idOf(at), at, act.by)) focus.request(at + act.by); }
    else focus.request(at + act.by >= value.length ? 'input' : Math.max(0, at + act.by));
  };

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
        <TokenChip
          key={ids[i]}
          text={label(token)}
          problem={problem?.(value, i)}
          tooltip={tooltip?.(token)}
          id={idOf(i)}
          index={i}
          count={value.length}
          drag={drag.state}
          chipRef={(el) => { focus.chips.current[i] = el; }}
          slotRef={(el) => { slots.current[i] = el; }}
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
        {...hold.attrs}
        disabled={hold.attrs.disabled === true || full}
        readOnly={disabled}
        onChange={(e) => {
          const native = e.nativeEvent as Partial<InputEvent>;
          type(e.target.value, { preedit: native.isComposing === true, typed: native.inputType === 'insertText', caret: e.target.selectionStart });
        }}
        {...composition}
        onKeyDown={onInputKey}
        onBlur={blur}
      />
      {open !== null && openId !== null && (
        <TokenEdit
          token={value[open]!}
          index={open}
          anchor={slots.current[open] ?? null}
          label={label}
          create={create}
          maxLength={maxLength}
          renderEditor={renderEditor}
          set={(next) => set(openId, next)}
          onClose={() => { close(); focus.request(open); }}
        />
      )}
    </div>
  );
}
