/** Runs every release in turn, then throws what any threw: the one error, or an `AggregateError` under `message`. */
export function releaseAll(releases: Iterable<() => void>, message: string): void {
  const errors: unknown[] = [];
  for (const release of releases) {
    try {
      release();
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) throw new AggregateError(errors, message);
}
