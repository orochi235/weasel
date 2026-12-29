import { useContext, useLayoutEffect, useRef, useState, type ContextType, type KeyboardEvent, type ReactNode, type Ref, type RefObject } from 'react';
import { ComboBoxStateContext, Input as RACInput, Button as RACButton, type Key } from 'react-aria-components';
import { imeKey } from '@weasel-js/ui-input';
import { Caret } from '../Caret';
import type { RacHold } from '../Disabled/racHold';
import f from '../Field/Field.module.css';
import { isHeldKey, keyIn } from '../heldItem';
import s from './ComboBox.module.css';

/**
 * The input and its trigger. Split out so it can read `ComboBoxStateContext`,
 * which only exists below `RACComboBox`.
 */
export function ComboBoxFrame({
  inputRef,
  placeholder,
  controlledInput,
  missingText,
  userInput,
  dismissed,
  loading,
  pickRef,
  repickRef,
  held,
  failed,
  manual,
  holdAttrs,
  onCommitOption,
  onCommitText,
  children,
}: {
  inputRef?: Ref<HTMLInputElement>;
  placeholder?: string;
  controlledInput: boolean;
  missingText: RefObject<string | undefined>;
  userInput: RefObject<boolean>;
  dismissed: RefObject<boolean>;
  loading?: boolean;
  /** Set from an Enter or Tab on a highlighted option until React Aria's handler has run. */
  pickRef: RefObject<boolean>;
  /** The selected option an Enter or Tab chose again. React Aria reports that only when both `selectedKey` and `inputValue`
   *  are controlled, and clears this when it does; still set after its handler, the commit is ours to make. */
  repickRef: RefObject<Key | null>;
  /** Read-only, or disabled for a reason: React Aria refuses every change, so the kit commits nothing either. */
  held: boolean;
  /** A load has failed: the list may stand open on an empty collection, to show the error. */
  failed: boolean;
  /** `menuTrigger='manual'`: the list opens only from the button or the arrows. */
  manual: boolean;
  /** What the input says of its hold. */
  holdAttrs: RacHold<object>['focus'];
  onCommitOption?: (key: Key) => void;
  onCommitText?: (text: string) => void;
  children?: (kept: string | undefined) => ReactNode;
}) {
  const state = useContext(ComboBoxStateContext);
  // A hold arriving with the list open shuts it, by a toggle rather than React Aria's close, which would commit the
  // selection or the typed text. Nothing reopens it when the hold lifts.
  useLayoutEffect(() => {
    if (held && state?.isOpen) state.toggle(null, 'manual');
  });
  const retainedText = useRetainedText(state, controlledInput, missingText);
  // React Aria opens the list only as the text changes or a non-empty collection lands, so a load failing after the
  // user stops typing would show its error at the next keystroke. Its arrival opens the list instead.
  const wasFailed = useRef(failed);
  useLayoutEffect(() => {
    const arrived = failed && !wasFailed.current;
    wasFailed.current = failed;
    if (arrived && !dismissed.current && !held && !manual && state?.isFocused && !state.isOpen) state.open(null, 'input');
  });

  const { onKeyDownCapture, settled } = comboBoxKeyboard(state, {
    pickRef, repickRef, held, dismissed, onCommitOption, onCommitText,
  });

  return (
    <div className={`${f.frame} ${s.frame}`}>
      <RACInput
        ref={inputRef}
        {...holdAttrs}
        placeholder={placeholder}
        aria-busy={loading || undefined}
        onChangeCapture={() => {
          userInput.current = true;
          dismissed.current = false;
          queueMicrotask(() => { userInput.current = false; });
        }}
        onKeyDownCapture={onKeyDownCapture}
        onKeyDown={settled}
      />
      {children?.(retainedText)}
      <RACButton
        className={s.openButton}
        aria-label="Show options"
        onPressStart={(e) => { if (e.pointerType !== 'touch' && state?.isOpen) dismissed.current = true; }}
        onPress={(e) => { if (e.pointerType === 'touch' && state?.isOpen) dismissed.current = true; }}
      >
        <Caret />
      </RACButton>
    </div>
  );
}

interface ComboBoxKeyboard {
  pickRef: RefObject<boolean>;
  repickRef: RefObject<Key | null>;
  held: boolean;
  dismissed: RefObject<boolean>;
  onCommitOption?: (key: Key) => void;
  onCommitText?: (text: string) => void;
}

function comboBoxKeyboard(state: ComboBoxState | null, {
  pickRef, repickRef, held, dismissed, onCommitOption, onCommitText,
}: ComboBoxKeyboard) {
  // Capture, not bubble: React Aria's own Enter handler runs on the way up and
  // clears the focused key, so by then there is no way to tell an option
  // commit from a text one.
  const onKeyDownCapture = (e: KeyboardEvent<HTMLInputElement>) => {
    pickRef.current = false;
    if (imeKey(e.nativeEvent)) {
      // Safari ends a composition with an Enter whose isComposing is false, which React Aria would take as a commit.
      if (e.key === 'Enter') e.stopPropagation();
      return;
    }
    if (e.key === 'Escape' && state?.isOpen) dismissed.current = true;
    // React Aria commits on Tab as it does on Enter, and only on a plain press of either, never a repeat.
    if ((e.key !== 'Enter' && e.key !== 'Tab') || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (held) return;
    const open = state?.isOpen ? state : null;
    const focused = open?.selectionManager.focusedKey ?? null;
    if (open && focused != null) {
      // React Aria's commit would select a held option, or clear the selection and close the list. Tab still moves on.
      if (optionIsHeld(open, focused)) {
        if (e.key === 'Enter') e.preventDefault();
        e.stopPropagation();
        return;
      }
      // A row that runs an action or follows a link: React Aria does that and selects nothing.
      if (!picksOption(open, held, focused)) return;
      pickRef.current = true;
      if (open.selectionManager.isSelected(focused)) repickRef.current = focused;
      return;
    }
    // React Aria commits on a Tab only while the list is open.
    if (e.key === 'Tab' && !open) return;
    const text = e.currentTarget.value;
    if (text !== '') onCommitText?.(text);
  };
  const settled = () => {
    pickRef.current = false;
    const repick = repickRef.current;
    repickRef.current = null;
    if (repick != null) {
      dismissed.current = true;
      onCommitOption?.(repick);
    }
  };

  return { onKeyDownCapture, settled };
}

function useRetainedText(state: ComboBoxState | null, controlled: boolean, missing: RefObject<string | undefined>) {
  const [known, setKnown] = useState<{ key: Key; text: string } | null>(null);
  // The value survives removal from the collection, unlike React Aria's selected key.
  const key = state?.value as Key | null | undefined;
  const selectedText = state?.selectedItem?.textValue;
  const text = selectedText === undefined && known?.key === key ? known?.text : undefined;
  useLayoutEffect(() => {
    if (key == null) {
      if (known !== null) setKnown(null);
    } else if (selectedText !== undefined) {
      if (known?.key !== key || known.text !== selectedText) setKnown({ key, text: selectedText });
    } else if (known !== null && known.key !== key) {
      setKnown(null);
    }
    missing.current = text;
    if (!controlled && text && state && !state.isFocused && state.inputValue === '') state.setInputValue(text);
  });
  return text;
}

/** React Aria's state for a combo box, as its context hands it out. */
export type ComboBoxState = NonNullable<ContextType<typeof ComboBoxStateContext>>;

function optionIsHeld(state: ComboBoxState, key: Key): boolean {
  return state.disabledKeys.has(key) || isHeldKey(state.collection, key);
}

/**
 * Whether choosing the row at `key` picks an option: the control is not held, and the row is not held, an action or a
 * link. Both the keyboard's commit and a press in the list ask it.
 */
export function picksOption(state: ComboBoxState | null, held: boolean, key: Key | null): boolean {
  if (held || state === null || key === null || optionIsHeld(state, key)) return false;
  const row = state.collection.getItem(key)?.props as { onAction?: unknown; href?: unknown } | undefined;
  return !row?.onAction && !row?.href;
}

/** The key of the list row `target` is in, or null. */
export function rowKeyAt(state: ComboBoxState | null, target: EventTarget | null): Key | null {
  const key = target instanceof Element ? target.closest('[data-key]')?.getAttribute('data-key') : null;
  return key == null || state === null ? null : keyIn(state.collection, key);
}
