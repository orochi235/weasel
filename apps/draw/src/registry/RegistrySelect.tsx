/**
 * Dropdown, or radio group, for registry-enum values: pick a string from a live registry
 * (tools, fonts, history entries, …), resolved through
 * `RegistryEnumSourcesContext`.
 *
 *   - No resolver registered for the source → a text input, so the stored
 *     value is still visible and editable.
 *   - Stored value not in the resolver's current options → a disabled
 *     "(not in registry)" option, so renames and removals don't silently
 *     rewrite state.
 */
import { createContext, useContext } from 'react';
import { Input } from '@weasel-js/ui/components/Input';
import { PropertyControl } from '@weasel-js/ui/components/Properties';
import { Select, type ListOption } from '@weasel-js/ui/components/Select';
import type {
  RegistryEnumFilter,
  RegistryEnumSources,
} from './types';
import { getOwn } from '@weasel-js/registry';

/** Sources keyed by `source` id, for every `<RegistrySelect>` underneath. */
export const RegistryEnumSourcesContext =
  createContext<RegistryEnumSources>({});

export interface RegistrySelectProps {
  value: string;
  onChange: (next: string) => void;
  /** Source id — the key into the ambient `RegistryEnumSources` map. */
  source: string;
  /** Optional filter (criteria map or predicate); passed to the resolver. */
  filter?: RegistryEnumFilter;
  /** Accessible name for the control. */
  'aria-label'?: string;
  /** Ordering of the rendered options. Defaults to `'label'` —
   *  case-insensitive alphabetical by label. `'value'` sorts by id, and
   *  `'source'` preserves whatever order the resolver returned. */
  sortBy?: 'label' | 'value' | 'source';
  /** `radio` lists every option at once, as an ordinary enum pref's `radio` does. Default `select`. */
  control?: 'select' | 'radio';
}

export function RegistrySelect({
  value,
  onChange,
  source,
  filter,
  'aria-label': ariaLabel,
  sortBy = 'label',
  control = 'select',
}: RegistrySelectProps) {
  const sources = useContext(RegistryEnumSourcesContext);
  const resolver = getOwn(sources, source);
  if (!resolver) {
    return <Input value={value} onChange={onChange} aria-label={ariaLabel} />;
  }
  const raw = resolver(filter);
  const sorted = sortBy === 'source'
    ? raw
    : [...raw].sort((a, b) => {
        const av = sortBy === 'value' ? a.value : a.label;
        const bv = sortBy === 'value' ? b.value : b.label;
        return av.localeCompare(bv, undefined, { sensitivity: 'base' });
      });
  const options: ListOption[] = sorted.map((o) => ({ value: o.value, label: o.label }));
  if (!sorted.some((o) => o.value === value)) {
    options.unshift({ value, label: `${value} (not in registry)`, disabled: true });
  }
  if (control === 'radio') {
    return (
      <PropertyControl
        kind="enum"
        control="radio"
        name={ariaLabel}
        value={value}
        options={options.map((o) => ({ value: o.value, label: o.label, ...(o.disabled ? { disabled: true } : {}) }))}
        onChange={onChange}
      />
    );
  }
  return (
    <Select<string>
      options={options}
      selectedKey={value}
      onSelectionChange={(next) => next !== null && onChange(next)}
      aria-label={ariaLabel}
    />
  );
}
