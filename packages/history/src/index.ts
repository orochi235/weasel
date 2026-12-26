export { createHistory, touchedIdsOf, withoutSerializedOps, HistoryRestoreError } from './history';
/** @internal */
export { _heldOpsInternal } from './history';
/** @internal */
export { _journalUnclosedInternal, _ownJournalInternal, _standingForInternal } from './journal';
export { commitJournalsWithin } from './journal';
export type {
  HistoryRecovery,
  HistoryRestoreReport,
  RebuildContext,
  RebuildOp,
  RestoreOptions,
  UnresolvableOp,
  UnresolvedOp,
  History,
  CreateHistoryOptions,
  HistoryEntry,
  EvictedEntry,
  SerializedOp,
  SerializedRun,
  SerializedHistoryEntry,
  SerializedHistory,
  SerializeOptions,
  HistoryLogger,
  HistorySelection,
  HistorySession,
  HistoryBranch,
  HistoryStep,
  RecordEntryOptions,
} from './history';
export type { Op, ReplayMemory } from './op';
export { createSwapOp } from './createSwapOp';
export type { SwapArgs, SwapOpOptions } from './createSwapOp';
export type { Journal, BeginJournalOptions } from './journal';
