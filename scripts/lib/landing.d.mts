export function unnameableShell(changed: string[]): string | undefined;
export function pushTested(
  git: (...args: string[]) => string,
  options?: { move?: string; remote?: string; main?: string },
): string;
export function holdAt(git: (...args: string[]) => string, dir: string, opts?: { move?: string }): string;
