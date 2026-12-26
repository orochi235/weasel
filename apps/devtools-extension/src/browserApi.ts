/**
 * The slice of the WebExtensions API this extension calls, typed by hand, and
 * one accessor that reads it from `browser` where there is one and `chrome`
 * otherwise.
 */

export interface ExtEvent<A extends unknown[]> {
  addListener(listener: (...args: A) => void): void;
  removeListener(listener: (...args: A) => void): void;
}

/** A `runtime.Port`, as far as this extension uses one. */
export interface PortLike {
  readonly name: string;
  readonly sender?: { tab?: { id?: number }; frameId?: number };
  postMessage(message: unknown): void;
  disconnect(): void;
  readonly onMessage: ExtEvent<[message: unknown, port: PortLike]>;
  readonly onDisconnect: ExtEvent<[port: PortLike]>;
}

/** One `scripting.executeScript` call: every frame of a tab, or the frames `frameIds` names. */
export interface Injection {
  target: { tabId: number; allFrames?: boolean; frameIds?: number[] };
  files?: string[];
  func?: () => unknown;
  world?: 'MAIN' | 'ISOLATED';
}

export interface InjectionResult {
  frameId?: number;
  result?: unknown;
}

export interface ExtensionApi {
  runtime: {
    /** Undefined in a content script orphaned by its extension's reload or removal. */
    readonly id?: string;
    connect(info: { name: string }): PortLike;
    readonly onConnect: ExtEvent<[port: PortLike]>;
    sendMessage(message: unknown): Promise<unknown>;
    readonly onMessage: ExtEvent<[message: unknown, sender: PortLike['sender'], respond: (r?: unknown) => void]>;
    readonly onInstalled?: ExtEvent<[]>;
  };
  tabs?: {
    sendMessage(tabId: number, message: unknown): Promise<unknown> | void;
    query(info: { active?: boolean; currentWindow?: boolean }): Promise<{ id?: number }[]>;
    readonly onUpdated: ExtEvent<[tabId: number, info: { status?: string }]>;
    readonly onRemoved?: ExtEvent<[tabId: number]>;
  };
  scripting?: {
    executeScript(injection: Injection): Promise<InjectionResult[] | undefined>;
  };
  webNavigation?: {
    /** Null where the tab is gone. */
    getAllFrames(details: { tabId: number }): Promise<{ frameId: number }[] | null>;
  };
  action?: {
    setBadgeText(details: { tabId: number; text: string }): Promise<void> | void;
  };
  devtools?: {
    inspectedWindow: {
      readonly tabId: number;
    };
    panels: {
      create(title: string, iconPath: string, pagePath: string, callback?: (panel: unknown) => void): unknown;
    };
    network: { readonly onNavigated: ExtEvent<[url: string]> };
  };
}

/** The extension API of whichever browser this runs in. */
export function extensionApi(): ExtensionApi {
  const g = globalThis as { browser?: ExtensionApi; chrome?: ExtensionApi };
  const api = g.browser ?? g.chrome;
  if (!api) throw new Error('weasel devtools: no extension API in this context');
  return api;
}
