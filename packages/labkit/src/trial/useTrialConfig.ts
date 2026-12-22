import { useLatest } from '@weasel-js/core';
import { useMemo, useState } from 'react';
import { useAutoReports, withAutoReports } from '../config/autoReports';
import { useOverAccess } from '../config/over';
import { useConfigSchema } from '../config/useConfigSchema';
import { useResolvedConfig } from '../config/useResolvedConfig';
import type { Instrument } from '../instrument/types';
import type { TrialRecord } from '../state/types';

/** The config trial `record` runs on, resolved against its instrument's schema, which everything in the trial reads;
 *  what the instrument reported for its auto paths, and the report; and its access to the schema it is drawn over.
 *  `record.config` is the panel's view, and reaches it through `record` on `TrialChrome`.
 *
 *  `marked.config` is `config` with the reports laid over it, as the trial actually ran: what its marks snapshot and are
 *   compared against, so a lever the instrument works out in `render` reads as the value it used. `marked.asRun` lays the
 *  last committed reports over any config, for a reader that runs outside render. */
export function useTrialConfig(instrument: Instrument, record: TrialRecord) {
  const schema = useConfigSchema(instrument, record.id);
  const { config, auto } = useResolvedConfig(schema, record.config, record.auto);
  const { reports, report } = useAutoReports(auto);
  const over = useOverAccess(schema.over);
  const ran = useMemo(() => withAutoReports(config, reports, auto), [config, reports, auto]);
  const committed = useLatest({ reports, auto });
  const [asRun] = useState(
    () =>
      (c: unknown): unknown =>
        withAutoReports(c, committed.current.reports, committed.current.auto),
  );
  return { schema, config, marked: { config: ran, asRun }, reports, reportAuto: report, over };
}
