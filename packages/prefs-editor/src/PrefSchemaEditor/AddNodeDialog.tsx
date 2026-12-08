import { useState } from 'react';
import { Button, Dialog, Input, Select } from '@weasel-js/ui';
import { type ChildMap, keyFromName, keyProblem, type KindChoice } from '@weasel-js/prefs/edit';
import s from './PrefSchemaEditor.module.css';

/** What a new node is called, and for a pref, the kind picker's value for what it is. */
export interface NewNode {
  key: string;
  name: string;
  kind?: string;
}

export interface AddNodeDialogProps {
  /** `'pref'` asks for a kind as well; a group or a section needs none, and its name may stay empty. */
  what: 'pref' | 'group' | 'section' | null;
  /** The ids the new node may not take, as `keysTakenAt` gives them for where it goes. */
  taken: ChildMap;
  /** Whether the id may be a dotted path, as a pref's is where sections nest. */
  dottedKey?: boolean;
  /** Whether a pref of the kind picker's value `kind` holds a value: one that holds none may take a dotted id around
   *  or inside another pref's. Default: every kind holds one. */
  holds?(kind: string): boolean;
  /** What a new pref may be: each kind, and each type by name. */
  kinds: readonly KindChoice[];
  onAdd(node: NewNode): void;
  onClose(): void;
}

/** Asks for the least a new pref, group or section needs before it exists: a name, the id it is keyed by, and a pref's kind.
 *  The id follows the name until it is typed into. */
export function AddNodeDialog({ what, taken, dottedKey, holds, kinds, onAdd, onClose }: AddNodeDialogProps) {
  return (
    <Dialog open={what !== null} onOpenChange={(open) => { if (!open) onClose(); }}
      title={`Add ${what ?? 'pref'}`}>
      {what && (
        <AddNodeForm key={what} what={what} taken={taken} dottedKey={dottedKey} holds={holds} kinds={kinds}
          onAdd={onAdd} onClose={onClose} />
      )}
    </Dialog>
  );
}

function AddNodeForm({ what, taken, dottedKey, holds, kinds, onAdd, onClose }: Omit<AddNodeDialogProps, 'what'> & { what: 'pref' | 'group' | 'section' }) {
  const [name, setName] = useState('');
  const [typedKey, setTypedKey] = useState<string | null>(null);
  const [kind, setKind] = useState<string | null>(null);
  const key = typedKey ?? keyFromName(name);
  const problem = keyProblem(taken, key, dottedKey, undefined, kind === null || (holds?.(kind) ?? true));
  const missing = what === 'pref' && (name.trim() === '' || kind === null);
  const ready = problem === null && !missing;
  // Only once something has been typed: an empty form is not yet wrong.
  const shownProblem = typedKey !== null || name !== '' ? problem : null;

  return (
    <form className={s.addForm} onSubmit={(e) => {
      e.preventDefault();
      if (!ready) return;
      onAdd({ key, name: name.trim(), ...(kind !== null ? { kind } : {}) });
    }}>
      <Input label="Name" value={name} onChange={setName} autoFocus required={what === 'pref'}
        description={what === 'pref' ? undefined : `Optional: a ${what} with no name shows no heading.`} />
      <Input label="Key" value={key} onChange={setTypedKey} required className={s.symbol}
        invalid={shownProblem !== null} errorMessage={shownProblem ?? undefined} />
      {what === 'pref' && (
        <Select label="Kind" placeholder="Choose a kind" selectedKey={kind} onSelectionChange={(k) => setKind(String(k))}
          options={kinds} required />
      )}
      <div className={s.addActions}>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button stance="confirm" type="submit" disabled={!ready}>Add</Button>
      </div>
    </form>
  );
}
