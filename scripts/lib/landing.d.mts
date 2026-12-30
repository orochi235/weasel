export function unnameableShell(changed: string[]): string | undefined;
export function pushTested(
  git: (...args: string[]) => string,
  options?: { move?: string; remote?: string; main?: string },
): string;
