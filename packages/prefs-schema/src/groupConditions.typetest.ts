import { resolvePrefGroupConditions } from './groupConditions';
import type { PrefGroup, PrefSection } from './groups';

const schema = { name: 'App', showIf: { from: 'group', path: 'on' }, children: {} } as const satisfies PrefGroup;
const resolved = resolvePrefGroupConditions(schema);
// @ts-expect-error the resolver removes `from`, so the result no longer promises it
resolved.showIf.from.toUpperCase();
const group: PrefGroup = resolved;
declare const section: PrefSection;
const members: PrefSection['members'] = resolvePrefGroupConditions(section).members;
void group; void members;
