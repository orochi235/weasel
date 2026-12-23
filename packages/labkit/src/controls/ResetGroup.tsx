import { type PrefGroup, type PrefsSource, sourceIsAtReset } from '@weasel-js/prefs';
import { ResetControl } from '@weasel-js/ui/components/Properties';

/** The reset in the heading of a group that says `resettable`: puts every leaf beneath it back as its schema
 *  starts it, as one write, and is disabled while every one it reaches already is, or while `closes`: the reset
 *  would leave auto leaves resolving in a cycle. */
export function ResetGroup({
  group,
  path,
  source,
  closes = false,
}: {
  group: PrefGroup;
  path: string;
  source: PrefsSource;
  closes?: boolean;
}) {
  return (
    <ResetControl
      name={group.name || 'all'}
      disabled={closes || sourceIsAtReset(source, path)}
      onReset={() => source.reset([path])}
    />
  );
}
