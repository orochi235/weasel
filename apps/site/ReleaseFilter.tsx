import num from '@weasel-js/theme/numeric.module.css';
import { Button } from '@weasel-js/ui/components/Button';
import { Switch } from '@weasel-js/ui/components/Switch';
import { type Filter, type Tag, TAGS } from '@shared/releases';
import { chipIcon } from './ReleaseChipIcon';
import { packageIcon, TAG_ICONS } from './releaseIcons';

/** The package chips and the tag chips, each with how many entries carry it, All, and the switch
 *  that lists fixes and internal changes. */
export function ReleaseFilter({
  filter,
  packageCounts,
  tagCounts,
  quiet,
  onVerbose,
  onTogglePackage,
  onToggleTag,
  onClear,
}: {
  filter: Filter;
  packageCounts: readonly (readonly [string, number])[];
  tagCounts: readonly (readonly [Tag, number])[];
  /** How many fixes and internal changes the package filter leaves, listed or not. */
  quiet: number;
  onVerbose: (verbose: boolean) => void;
  onTogglePackage: (name: string) => void;
  onToggleTag: (tag: Tag) => void;
  onClear: () => void;
}) {
  return (
    <>
      <div className="ckd-release-filter" role="group" aria-label="Filter by package">
        <Button size="sm" pressed={filter.packages.length === 0 && filter.tags.length === 0} onClick={onClear}>
          All
        </Button>
        {packageCounts.map(([name, count]) => (
          <Button
            key={name}
            size="sm"
            pressed={filter.packages.includes(name)}
            onClick={() => onTogglePackage(name)}
            leadingIcon={chipIcon(packageIcon(name))}
          >
            {name}
            <span className={`ckd-release-pkg-n ${num.numeric}`}>{count}</span>
          </Button>
        ))}
      </div>
      <div className="ckd-release-filter" role="group" aria-label="Filter by kind of change">
        {tagCounts.map(([tag, count]) => (
          <Button
            key={tag}
            size="sm"
            pressed={filter.tags.includes(tag)}
            onClick={() => onToggleTag(tag)}
            tooltip={TAGS[tag]}
            leadingIcon={chipIcon(TAG_ICONS[tag])}
          >
            {tag}
            <span className={`ckd-release-pkg-n ${num.numeric}`}>{count}</span>
          </Button>
        ))}
      </div>
      {quiet > 0 && filter.tags.length === 0 ? (
        <Switch className="ckd-release-verbose" isSelected={filter.verbose} onChange={onVerbose}>
          List fixes and internal changes too
          <span className={`ckd-release-pkg-n ${num.numeric}`}>{quiet}</span>
        </Switch>
      ) : null}
    </>
  );
}

/** "12 changes in core, geom · tagged fix", or nothing when unfiltered. */
export function describeFilter(filter: Filter, matched: number): string | null {
  if (filter.packages.length === 0 && filter.tags.length === 0) return null;
  const parts = [`${matched} ${matched === 1 ? 'change' : 'changes'}`];
  if (filter.packages.length) parts.push(`in ${filter.packages.join(', ')}`);
  const head = parts.join(' ');
  return filter.tags.length ? `${head} · tagged ${filter.tags.join(' or ')}` : head;
}
