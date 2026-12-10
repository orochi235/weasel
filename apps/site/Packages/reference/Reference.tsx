import type { PackageEntry } from '@shared/packageDocs';
import type { PackageReference } from '@shared/reference';
import { Loading } from '../Loading';
import { useLoaded } from '../useLoaded';
import { ReferenceView } from './ReferenceView';
import s from './Reference.module.css';

/** What the build left where a package's reference should be when it did not write one. */
type Unbuilt = 'unbuilt';

const pending = new Map<string, Promise<PackageReference | Unbuilt>>();

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** `json` as a reference, checked as far as the page reads before it renders; throws for any other shape. */
function requireReference(json: unknown, name: string): PackageReference {
  const isModule = (m: unknown) =>
    isObject(m) && typeof m.name === 'string' && typeof m.specifier === 'string'
    && Array.isArray(m.groups) && Array.isArray(m.symbols);
  if (
    isObject(json) && typeof json.package === 'string' && typeof json.specifier === 'string'
    && Array.isArray(json.modules) && json.modules.every(isModule)
  ) return json as unknown as PackageReference;
  throw new Error(`The reference for ${name} is not a package reference`);
}

/**
 * One package's reference, as `npm run build:api` wrote it beside the site.
 * Fetched, not bundled: the reference is built after the site is.
 */
function loadReference(name: string): Promise<PackageReference | Unbuilt> {
  let load = pending.get(name);
  if (!load) {
    const fetched = async (response: Response): Promise<PackageReference | Unbuilt> => {
      if (response.status === 404) return 'unbuilt';
      if (!response.ok) throw new Error(`The reference for ${name} answered ${response.status}`);
      // A dev server with no reference to serve answers any path with the app's own page.
      if (response.headers.get('content-type')?.includes('text/html')) return 'unbuilt';
      return requireReference(await response.json(), name);
    };
    load = fetch(`${import.meta.env.BASE_URL}reference/${name}.json`).then(fetched);
    // Only a reference is remembered: reopening the page after a failure, or after `build:api`, tries again.
    const forget = () => pending.delete(name);
    load.then((value) => value === 'unbuilt' && forget(), forget);
    pending.set(name, load);
  }
  return load;
}

/** A package's API reference: a module's exports, or one export, by what follows `reference/` in the address. */
export function Reference({ pkg, rest }: { pkg: PackageEntry; rest: string }) {
  const reference = useLoaded(loadReference, pkg.name);
  return (
    <Loading value={reference} what="The reference">
      {(loaded) =>
        loaded === 'unbuilt' ? (
          <p className={s.note} role="status">
            The reference for {pkg.specifier} has not been built. <code>npm run build:api</code> writes it.
          </p>
        ) : (
          <ReferenceView reference={loaded} rest={rest} />
        )
      }
    </Loading>
  );
}
