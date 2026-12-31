import { withConfigValueAt } from '@weasel-js/labkit/config';
import { deepEqual } from '@weasel-js/registry';
import { useLatest } from '@weasel-js/react';
import { useEffect, useMemo } from 'react';
import type { LoadedStory } from '../../story/types';
import { Fault } from '../StoryHost';
import { apartFrom } from './embedding';
import { useEnv } from './envContext';
import { ApartStory, IndexStory } from './StoryCell';
import { useVariantRows } from './useVariantRows';
import type { StoryRows, VariantRow } from './variants';

/** `story` once per value of each boolean and enum control, every other control at its default. Each row is headed one
 *  level below the story's `h2`, and named for the story as well, since every story's rows share labels. */
export function IndexVariants({ story }: { story: LoadedStory }) {
  const apart = apartFrom(story, useEnv());
  return apart ? <ApartStory story={story} apart={apart} /> : <OwnVariants story={story} />;
}

function OwnVariants({ story }: { story: LoadedStory }) {
  const rows = useVariantRows(useMemo(() => [story], [story])).get(story);
  return rows ? <StoryVariants story={story} of={rows} /> : null;
}

/** `story`'s rows, or the error its controls threw in their place. */
export function StoryVariants({ story, of }: { story: LoadedStory; of: StoryRows }) {
  return 'error' in of ? <ControlsFault error={of.error} /> : <VariantRows story={story} rows={of.rows} />;
}

function ControlsFault({ error }: { error: unknown }) {
  const onError = useLatest(useEnv().onError);
  useEffect(() => onError.current(error), [onError, error]);
  return <Fault error={error} />;
}

function VariantRows({ story, rows }: { story: LoadedStory; rows: readonly VariantRow[] }) {
  if (rows.length === 0) return null;
  return (
    <div className="fg-index-variants">
      {rows.map((row) => (
        <section key={row.path} className="fg-index-variants__row" aria-label={`${story.name}: ${row.label}`}>
          <h3 className="fg-index-variants__label">{row.label}</h3>
          <div className="fg-index-variants__cells">
            {row.values.map((v) => (
              <IndexStory
                key={String(v.value)}
                story={story}
                config={withConfigValueAt<Record<string, unknown>>({}, row.path, v.value)}
                label={v.label}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** The rows of each of `stories` that shows its variants: the first of each set of controls, among those the page
 *  embeds. Stories of one CSF file share their meta's controls, and the same rows under every story would only repeat. */
export function useFirstOfEachControlSet(stories: readonly LoadedStory[]): ReadonlyMap<LoadedStory, StoryRows> {
  const { labs } = useEnv();
  const embedded = useMemo(() => stories.filter((story) => !apartFrom(story, { labs })), [stories, labs]);
  const rows = useVariantRows(embedded);
  return useMemo(() => {
    const shown = new Map<LoadedStory, StoryRows>();
    for (const [story, own] of rows) {
      if (![...shown.values()].some((seen) => deepEqual(seen, own))) shown.set(story, own);
    }
    return shown;
  }, [rows]);
}
