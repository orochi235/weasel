import type { PackageEntry } from '@shared/packageDocs';
import { type PackageReference, isPackageReference } from '@shared/reference';
import { Loading } from '../Loading';
import { useLoaded } from '../useLoaded';
import { ReferenceView } from './ReferenceView';
import s from './Reference.module.css';

/** What the build left where a package's reference should be when it did not write one. */
type Unbuilt = 'unbuilt';

/** The loads in flight. A settled one is forgotten, so each opening fetches again and the HTTP cache decides
 *  what is fresh: `build:api` replaces a reference in place. */
const pending = new Map<string, Promise<PackageReference | Unbuilt>>();
/** Each package's last reference to load, drawn while the next fetch of it runs, so following a link inside
 *  the reference does not flash its loading state. A fetch that fails or finds it unbuilt drops it. */
const lastLoaded = new Map<string, PackageReference>();

/** `json` as `name`'s reference; throws for any other shape, or another package's reference. */
function requireReference(json: unknown, name: string): PackageReference {
  if (!isPackageReference(json)) throw new Error(`The reference for ${name} is not a package reference`);
  if (json.package !== name) throw new Error(`The reference for ${name} is ${json.package}'s`);
  return json;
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
    pending.set(name, load);
    load.then(
      (value) => {
        pending.delete(name);
        if (value === 'unbuilt') lastLoaded.delete(name);
        else lastLoaded.set(name, value);
      },
      () => {
        pending.delete(name);
        lastLoaded.delete(name);
      },
    );
  }
  return load;
}

/** A package's API reference: a module's exports, or one export, by what follows `reference/` in the address. */
export function Reference({ pkg, rest }: { pkg: PackageEntry; rest: string }) {
  const loading = useLoaded(loadReference, pkg.name);
  const reference = loading ?? lastLoaded.get(pkg.name) ?? null;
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
