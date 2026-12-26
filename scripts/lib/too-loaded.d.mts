export declare const TOO_LOADED_EXIT: 75;
export declare function exitCodes<T extends { kill(signal: 'SIGTERM'): unknown }>(children: readonly T[], exited: (child: T) => Promise<number>): Promise<number[]>;
