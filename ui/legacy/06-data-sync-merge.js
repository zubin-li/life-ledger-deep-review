// The sync engine lives in core/sync.js; these are the conflict-record helpers the backup dialog uses.
const { clearSyncConflictRecord, clearSyncConflictStorageBlock, conflictRecoveryDownloadName,
  conflictRecoveryStorageFallbackActive, readSyncConflictRecord, syncConflictRecordPendingRemote } = LifeLedgerCore.sync;
