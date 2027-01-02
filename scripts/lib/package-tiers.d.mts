export const TIERS: string[];
export const SCOPE: string;
export const EXTENSION_POINTS: string[];
export const FAMILIES: Record<string, Record<string, string[]>>;
export interface TieredPackage {
  dir: string;
  family?: string | undefined;
  tier: string | undefined;
  deps: string[];
}
export function readPackages(root?: string): Map<string, TieredPackage>;
export function closureOf(packages: Map<string, TieredPackage>): (name: string) => Set<string>;
export function tierProblems(packages: Map<string, TieredPackage>): string[];
export function familyProblems(packages: Map<string, TieredPackage>, families?: Record<string, Record<string, string[]>>): string[];
