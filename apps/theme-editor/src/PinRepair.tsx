import { useState } from 'react';
import { isByAxis, serializeTokenValue, type ThemeDefinition, type TokenValue } from '@weasel-js/theme';
import type { ThemeReferenceError } from '@weasel-js/theme/engine';
import { Button } from '@weasel-js/ui/components/Button';
import { Input } from '@weasel-js/ui/components/Input';
import styles from './ThemeEditor.module.css';
import { removePin, setPin, textTypeOf, tokenValueFromText } from './theme/model';

export interface PinRepairProps {
  readonly draft: ThemeDefinition;
  /** The reference the engine could not follow, naming the tokens at fault; null for any other failure, which marks no pin. */
  readonly fault: Pick<ThemeReferenceError, 'scope' | 'members'> | null;
  readonly onChange: (next: ThemeDefinition, key: string, label?: string) => void;
}

const isList = (v: unknown): v is readonly (string | number)[] =>
  Array.isArray(v) && v.every((x) => typeof x === 'string' || typeof x === 'number');

/** A token value as text and back, through the app's one conversion from typed text: a number stays one, a pin
 *  declared a number becomes one, and a list keeps its type's spelling. */
function edit(value: unknown, type: unknown): { text: string; parse: (text: string) => TokenValue } | null {
  if (typeof value !== 'string' && typeof value !== 'number' && !isList(value)) return null;
  const declared = typeof type === 'string' ? type : undefined;
  return { text: serializeTokenValue(textTypeOf(type, value), value), parse: (text) => tokenValueFromText(declared, text, value) };
}

/** A pin's value, bare or under `value`, as text; null for one that varies by axis or holds no token value. */
function plain(pin: unknown): { text: string; write: (text: string) => unknown } | null {
  const bare = edit(pin, undefined);
  if (bare) return { text: bare.text, write: bare.parse };
  const obj = pin as { value?: unknown; type?: unknown } | null;
  const inner = isByAxis(pin) ? null : edit(obj?.value, obj?.type);
  return inner && { text: inner.text, write: (text) => ({ ...(pin as object), value: inner.parse(text) }) };
}

/** Whether the pin on `token` is at fault: the owner of the dangling reference, or a member of the cycle. A semantic
 *  at fault is not a pin, though it may share a pin's name. */
const atFault = (token: string, fault: PinRepairProps['fault']): boolean => fault?.scope === 'token' && fault.members.includes(token);

interface Typing {
  readonly text: string;
  readonly write: (text: string) => unknown;
  /** The pin the edit began on, as JSON. */
  readonly began: string;
}

/**
 * A pin's field. The typed text stays local and is written once, when the edit settles on Enter or blur, converted
 * against the value the edit began from: a half-typed value (`{nop` on the way to `{nope}`, `0.` on the way to `0.5`)
 * would otherwise reach the draft, which may derive and close this screen under the typing, and every keystroke would be
 * a history step. Escape puts the pin's text back, and an unchanged field writes nothing. Leaving for the row's own
 * Remove drops the typing, so Remove removes the pin.
 */
function PinField({ token, pin, value, onWrite }: { token: string; pin: unknown; value: NonNullable<ReturnType<typeof plain>>; onWrite: (pin: unknown) => void }) {
  const [typing, setTyping] = useState<Typing | null>(null);
  // Typing only holds while the pin is still the one it began on: an undo, or any other write, shows the pin again.
  const live = typing !== null && typing.began === JSON.stringify(pin) ? typing : null;
  const settle = () => {
    setTyping(null);
    if (live && live.text !== value.text) onWrite(live.write(live.text));
  };
  return (
    <Input
      aria-label={token}
      value={live?.text ?? value.text}
      onChange={(text) => setTyping({ text, write: live?.write ?? value.write, began: live?.began ?? JSON.stringify(pin) })}
      onKeyDown={(e) => {
        if (e.key === 'Enter') settle();
        else if (e.key === 'Escape') setTyping(null);
      }}
      onBlur={(e) => {
        if ((e.relatedTarget as HTMLElement | null)?.dataset?.pinRemove === token) setTyping(null);
        else settle();
      }}
    />
  );
}

/**
 * The pins of a draft that does not derive, each editable in place, so one bad
 * reference can be fixed or dropped without discarding every other edit. The
 * pins the error names come first. No derived theme is needed to draw this,
 * which is the point: the layers proper cannot open without one.
 */
export function PinRepair({ draft, fault, onChange }: PinRepairProps) {
  const rows = Object.entries(draft.pins ?? {})
    .map(([token, pin]) => {
      const value = plain(pin);
      return { token, pin, value, byAxis: isByAxis(pin), suspect: atFault(token, fault) };
    })
    .sort((a, b) => Number(b.suspect) - Number(a.suspect));
  if (rows.length === 0) return null;
  return (
    <section aria-label="Pins" className={styles.repair}>
      <p>Fix or remove the pin at fault to keep the rest of this draft.</p>
      <ul className={styles.repairRows}>
        {rows.map(({ token, pin, value, byAxis, suspect }) => (
          <li key={token} className={styles.repairRow} data-suspect={suspect ? '' : undefined}>
            <span className={styles.repairToken}>{token}</span>
            {value === null ? (
              <span className={styles.repairNote}>{byAxis ? 'varies by axis' : 'not editable here'}</span>
            ) : (
              <PinField
                token={token}
                pin={pin}
                value={value}
                onWrite={(next) => onChange(setPin(draft, token, next as never), `pin:${token}`, `Edit ${token}`)}
              />
            )}
            {suspect && <span className={styles.repairNote}>named in the error</span>}
            <Button
              size="sm"
              data-pin-remove={token}
              // Keeps focus in a field being typed in, which a press would blur and so settle, maybe closing this screen
              // before the click lands. Where focus does move here, by Tab, the field drops its typing instead.
              onMouseDown={(e) => e.preventDefault()}
              aria-label={`Remove pin ${token}`} onClick={() => onChange(removePin(draft, token), `unpin:${token}`, `Reset ${token}`)}>
              Remove
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
