import { dirname } from 'node:path';
import { isWithin, posixResolve } from './posixPath.ts';
import type ts from 'typescript';

/** A tsconfig as the prop reader compiles under it. */
export interface ProjectConfig {
  readonly options: ts.CompilerOptions;
  /** The declaration files the config includes, whose globals a file may use without importing them. */
  readonly declarations: readonly string[];
}

/** The tsconfigs a vite root's files compile under, read again once one changes on disk. */
export interface ProjectConfigs {
  /** Reads the configs again when one was edited, added, or deleted since the last read; true when it did. */
  refresh(): boolean;
  /** Marks project membership stale after a script appears or disappears. */
  filesChanged(): void;
  /**
   * The config `file` compiles under, as tsserver picks it: the root's, unless the root includes no such file and one
   * of the projects it references does.
   */
  configFor(file: string): ProjectConfig;
}

interface Project {
  config: { options: ts.CompilerOptions; declarations: string[] };
  /** Every file the config includes. */
  names: Set<string>;
  file: string;
}

interface Reading {
  stamp: string;
  top: Project | null;
  references: Project[];
  /** Files no referenced project included when last asked, so a file added since is looked for once more, not every time. */
  missed: Set<string>;
}

const DECLARATION = /\.d\.[cm]?ts$/;

/** Reads the tsconfig `findConfigFile` finds from `root`, and the projects it references; `optionsOf` completes each one's options. */
export function createProjectConfigs(
  tsm: typeof ts,
  root: string,
  optionsOf: (configured: ts.CompilerOptions) => ts.CompilerOptions,
  watchOutside?: (paths: readonly string[]) => void,
): ProjectConfigs {
  const { sys } = tsm;
  const none: ProjectConfig = { options: optionsOf({}), declarations: [] };

  /** The included files of the config at `file`, globbed afresh, with the files `watched` is to stamp. */
  const parse = (file: string, watched: string[], directories?: Set<string>) => {
    const outside = (path: string) => {
      if (!isWithin(root, path)) directories?.add(path);
    };
    const host: ts.ParseConfigHost = {
      ...sys,
      readDirectory(base, extensions, excludes, includes, depth) {
        for (const pattern of includes ?? ['**/*']) {
          const prefix = pattern.split(/[*?]/, 1)[0] ?? '';
          const explicit = !/[*?]/.test(pattern);
          const directory = explicit && (!/\.[^/]+$/.test(prefix) || sys.directoryExists(posixResolve(base, prefix)))
            ? prefix
            : prefix.endsWith('/') ? prefix : dirname(prefix);
          outside(posixResolve(base, directory));
        }
        return sys.readDirectory(base, extensions, excludes, includes, depth);
      },
    };
    const source = tsm.readJsonConfigFile(file, sys.readFile);
    const parsed = tsm.parseJsonSourceFileConfigFileContent(source, directories ? host : sys, dirname(file), undefined, file);
    watched.push(...(source.extendedSourceFiles ?? []));
    const files: unknown = parsed.raw?.files;
    const explicitFiles = Array.isArray(files) ? files.flatMap((path) => typeof path === 'string' ? [posixResolve(dirname(file), path)] : []) : [];
    for (const path of [...(source.extendedSourceFiles ?? []), file, ...explicitFiles]) {
      if (!path.split('/').includes('node_modules')) outside(dirname(path));
    }
    return parsed;
  };
  const projectAt = (file: string, watched: string[], directories: Set<string>): { project: Project; references: string[] } | null => {
    watched.push(file);
    if (!sys.fileExists(file)) return null;
    const parsed = parse(file, watched, directories);
    const project: Project = {
      config: { options: optionsOf(parsed.options), declarations: parsed.fileNames.filter((name) => DECLARATION.test(name)) },
      names: new Set(parsed.fileNames),
      file,
    };
    return { project, references: (parsed.projectReferences ?? []).map((ref) => tsm.resolveProjectReferencePath(ref)) };
  };
  const stampOf = (configFile: string | undefined, watched: readonly string[]) =>
    [configFile, ...watched.map((file) => `${file}@${sys.getModifiedTime?.(file)?.getTime() ?? -1}`)].join('\n');

  let watchedFiles: string[] = [];
  const read = (): Reading => {
    const watched: string[] = [];
    const directories = new Set<string>();
    const configFile = tsm.findConfigFile(root, sys.fileExists);
    const top = configFile ? projectAt(configFile, watched, directories) : null;
    const references: Project[] = [];
    const seen = new Set(configFile ? [configFile] : []);
    const nextLevel = [...(top?.references ?? [])];
    for (const file of nextLevel) {
      if (seen.has(file)) continue;
      seen.add(file);
      const found = projectAt(file, watched, directories);
      if (!found) continue;
      references.push(found.project);
      nextLevel.push(...found.references);
    }
    watchedFiles = watched;
    if (directories.size > 0) watchOutside?.([...directories]);
    return { stamp: stampOf(configFile, watched), top: top?.project ?? null, references, missed: new Set() };
  };
  let reading = read();
  let stale = false;

  /** Globs each referenced project's files again, keeping its config, so a service built for it stays. */
  const reglob = () => {
    if (stale) reading.missed.clear();
    stale = false;
    for (const project of reading.top ? [reading.top, ...reading.references] : reading.references) {
      const parsed = parse(project.file, []);
      project.names = new Set(parsed.fileNames);
      project.config.declarations = parsed.fileNames.filter((name) => DECLARATION.test(name));
    }
  };
  const including = (file: string) => reading.references.find((project) => project.names.has(file));

  return {
    refresh() {
      if (stampOf(tsm.findConfigFile(root, sys.fileExists), watchedFiles) === reading.stamp) return false;
      reading = read();
      stale = false;
      return true;
    },
    filesChanged() {
      stale = true;
    },
    configFor(file) {
      const refreshed = stale;
      if (stale) reglob();
      const { top, references, missed } = reading;
      if (!top) return none;
      if (references.length === 0 || top.names.has(file)) return top.config;
      let found = including(file);
      if (!found && !missed.has(file)) {
        if (!refreshed) reglob();
        found = including(file);
        if (!found) missed.add(file);
      }
      return (found ?? top).config;
    },
  };
}
