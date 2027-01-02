export interface PackageDir {
  name: string;
  path: string;
  dir: string;
}
export function packageDirs(root?: string): PackageDir[];
export function packagePath(name: string, root?: string): string;
export function packageDir(name: string, root?: string): string;
export function workspaceOf(path: string, nested?: ReadonlySet<string>): string | undefined;
export function workspaceNameOf(path: string, nested?: ReadonlySet<string>): string | undefined;
export function packagePathsAt(ref: string, root?: string): Map<string, string>;
