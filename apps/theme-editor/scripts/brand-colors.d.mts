export const PALETTE_FILES: { readonly lego: string; readonly copic: string };
export interface LegoRow {
  name: string;
  hex: string;
}
export interface CopicRow {
  name: string;
  code: string;
  hex: string;
}
export function parseLego(html: string): LegoRow[];
export function parseCopic(all: readonly Record<string, unknown>[]): CopicRow[];
export function renderLego(rows: readonly LegoRow[]): string;
export function renderCopic(rows: readonly CopicRow[]): string;
export function decodeEntities(text: string): string;
export function copicCodeOrder(a: string, b: string): number;
export function get(url: string, init?: RequestInit, ms?: number): Promise<Response>;
export function writeTogether(files: readonly (readonly [path: string, text: string])[]): void;
