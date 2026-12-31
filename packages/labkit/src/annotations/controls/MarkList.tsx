import { Button, CLOSE_BUTTON_PROPS } from '@weasel-js/ui/components/Button';
import { Input } from '@weasel-js/ui/components/Input';
import { useMarkGesture } from '../markModel/markGesture';
import type { AnnotationMeaning } from '../types';
import { useAnnotations } from './AnnotationsContext';

/** Props for `<MarkList>`. */
export interface MarkListProps {
  /** The instrument's vocabulary. Omitted, rows carry no status control —
   *  a host that declared none owns what a mark means. */
  meaning?: AnnotationMeaning;
  /** The live config, for answering staleness. */
  config: unknown;
}

/** Every mark on this trial's targets: what it says, and whether it still
 *  describes the picture under it.
 *
 *  Reads the store through the hook, which re-renders on every mutation — so a
 *  mark drawn on a pane appears here without anything wiring the two. */
export function MarkList({ meaning, config }: MarkListProps) {
  const marks = useAnnotations();
  const all = marks.query();
  const statuses = meaning?.statuses ?? [];
  // A burst of typing in one field is one undo step, as the palette's restyles are.
  const gesture = useMarkGesture('mark-list');

  if (all.length === 0) {
    return <div className="lk-mark-list__empty">No marks yet</div>;
  }

  return (
    <ul className="lk-mark-list">
      {all.map((a) => {
        const stale = marks.isStale(a, config);
        return (
          <li className="lk-mark-list__row" key={a.id}>
            <div className="lk-mark-list__head">
              <span className="lk-mark-list__kind">{a.kind}</span>
              <span className="lk-mark-list__target">{a.target}</span>
              {stale ? <span className="lk-mark-list__stale">stale</span> : null}
              <Button
                {...CLOSE_BUTTON_PROPS}
                className="lk-mark-list__drop"
                aria-label={`Remove ${a.kind} on ${a.target}`}
                onClick={() => marks.remove(a.id)}
              />
            </div>
            <Input
              aria-label={`Title of ${a.kind} on ${a.target}`}
              value={a.title ?? ''}
              placeholder="Untitled"
              onChange={(next) =>
                marks.update(a.id, { title: next }, { coalesceKey: gesture('title', a.id) })
              }
            />
            {statuses.length > 0 ? (
              // A native select: it carries role, name and keyboard operability
              // for free, and a sidebar row is not the place to rebuild them.
              <select
                className="lk-mark-list__status"
                aria-label={`Status of ${a.kind} on ${a.target}`}
                value={a.status ?? ''}
                // "—" clears the status, so a cleared mark reads as one that never had one.
                onChange={(e) => marks.update(a.id, { status: e.target.value || undefined })}
              >
                <option value="">—</option>
                {/* A status the vocabulary no longer has still shows, and "—" can clear it. */}
                {a.status !== undefined && !statuses.some((s) => s.id === a.status) ? (
                  <option value={a.status}>{a.status}</option>
                ) : null}
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
