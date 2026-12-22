/** The major whose releases open the Releases page. Every release before it is listed on a page
 *  of its own, so opening the default page fetches none of that history. */
export const CURRENT_MAJOR = 2;

/** The major of a release version, `1` for `1.9.4`; undefined for text that is not one, "Unreleased" included. */
export function majorOf(version: string): number | undefined {
  const major = /^(0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[\da-z-]+(?:\.[\da-z-]+)*)?(?:\+[\da-z-]+(?:\.[\da-z-]+)*)?$/i.exec(version);
  return major === null ? undefined : Number(major[1]);
}

/** Whether `version` belongs on the older releases page. "Unreleased" never does. */
export function isOlderRelease(version: string): boolean {
  const major = majorOf(version);
  return major !== undefined && major < CURRENT_MAJOR;
}
