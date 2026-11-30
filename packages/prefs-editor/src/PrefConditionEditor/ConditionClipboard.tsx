import { useEffect, useRef, useState } from 'react';
import { copyText } from '@weasel-js/react';
import { isPrefCondition, type PrefCondition } from '@weasel-js/prefs';
import { Button } from '@weasel-js/ui';
import s from './PrefConditionEditor.module.css';

const NOTHING = 'The clipboard holds no condition.';
const UNREAD = 'The clipboard could not be read.';
const UNWRITABLE = 'The condition holds a number JSON cannot write.';

/** `value` as the JSON Copy writes, or `undefined` where it holds a number JSON would write as `null`. */
function conditionJson(value: PrefCondition): string | undefined {
  let writable = true;
  const text = JSON.stringify(value, (_, held: unknown) => {
    if (typeof held === 'number' && !Number.isFinite(held)) writable = false;
    return held;
  }, 2);
  return writable ? text : undefined;
}

/** What a status is said against: the condition as it reads, so an equal one built afresh keeps it. */
const keyOf = (value: PrefCondition | undefined): string => (value === undefined ? '' : JSON.stringify(value, (_, held: unknown) => (typeof held === 'number' && !Number.isFinite(held) ? String(held) : held)));

/**
 * Copy and Paste for a whole condition, which crosses the system clipboard as the JSON a schema holds it in: one
 * copied here pastes into another editor, and one written by hand pastes here. What a press did is said until the
 * condition changes, and a paste that reads after the condition changed, or after a later press, is dropped.
 */
export function ConditionClipboard({ clipboard, value, onPaste }: { clipboard: Clipboard; value: PrefCondition | undefined; onPaste(next: PrefCondition): void }) {
  const [said, setSaid] = useState<{ text: string; of: string } | null>(null);
  const key = keyOf(value);
  const latest = useRef(key);
  const presses = useRef(0);
  useEffect(() => { latest.current = key; }, [key]);
  // A status said for another condition is cleared as the condition changes, so changing it back does not say it again.
  const [keyed, setKeyed] = useState(key);
  if (keyed !== key) {
    setKeyed(key);
    if (said && said.of !== key) setSaid(null);
  }
  const copy = (): void => {
    if (value === undefined) return;
    const press = ++presses.current;
    setSaid(null);
    const text = conditionJson(value);
    // Said a tick after the clear, so a second identical status still changes the region's text.
    if (text === undefined) {
      queueMicrotask(() => { if (press === presses.current) setSaid({ text: UNWRITABLE, of: key }); });
      return;
    }
    void copyText(text).then((took) => {
      if (press === presses.current && latest.current === key) setSaid({ text: took ? 'Copied.' : 'The clipboard took nothing.', of: key });
    });
  };
  const paste = async (): Promise<void> => {
    const from = key;
    const press = ++presses.current;
    setSaid(null);
    const current = () => press === presses.current && latest.current === from;
    // A failure changes nothing, so it is said against the condition as it is when the read ends.
    const say = (text: string): void => { if (press === presses.current) setSaid({ text, of: latest.current }); };
    let text: string;
    try {
      text = await clipboard.readText();
    } catch {
      return say(UNREAD);
    }
    let held: unknown;
    try {
      held = JSON.parse(text);
    } catch {
      return say(NOTHING);
    }
    if (!isPrefCondition(held)) return say(NOTHING);
    if (!current()) return;
    setSaid(null);
    onPaste(held);
  };
  return (
    <div className={s.clipboard}>
      {/* Always mounted: a live region announces a change to its text, not one that arrives holding it. */}
      <span className={s.said} role="status">{said && said.of === key ? said.text : ''}</span>
      <Button variant="ghost" size="sm" aria-label="Copy condition" disabled={value === undefined} onClick={copy}>Copy</Button>
      <Button variant="ghost" size="sm" aria-label="Paste condition" onClick={() => { void paste(); }}>Paste</Button>
    </div>
  );
}
