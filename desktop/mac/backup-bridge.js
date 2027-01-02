/* Life Ledger for Mac: the local window's backup bridge (injected by the app, local window only).
   `chunks` has the Android bridge's methods, so the page runs one flow for both. Bytes cross as they are, and a
   "uri" or handle is a number the app gave out, never a path. */
(() => {
  const invoke = (command, args, options) => window.__TAURI__.core.invoke(command, args, options);
  const lengths = new Map();
  window.LifeLedgerDesktopBridge = {
    saveBackupJson: payload => invoke("save_backup_json", { payload }),
    openBackupJson: () => invoke("open_backup_json"),
    chunks: {
      rawBytes: true,
      async pickImport() {
        const picked = await invoke("backup_pick_import");
        if (!picked.cancelled) lengths.set(picked.uri, picked.length);
        return picked;
      },
      pickExport: fileName => invoke("backup_pick_export", { fileName }),
      documentLength: async uri => ({ length: lengths.get(uri) }),
      openWrite: async uri => ({ handle: uri }), // the save dialog already opened it
      writeChunk: (handle, bytes) => invoke("backup_write_chunk", bytes, { headers: { "X-Life-Ledger-Handle": String(handle) } }),
      closeWrite: (handle, crc) => invoke("backup_close_write", { handle, crc }),
      abortWrite: handle => invoke("backup_abort_write", { handle }),
      openRead: uri => invoke("backup_open_read", { uri }),
      async readChunk(handle, maxBytes) {
        // An ArrayBuffer, or an array of numbers when Tauri falls back to postMessage.
        const data = new Uint8Array(await invoke("backup_read_chunk", { handle, maxBytes }));
        return { done: !data.length, data };
      },
      closeRead: handle => invoke("backup_close_read", { handle }),
      dropImport: uri => { lengths.delete(uri); return invoke("backup_drop_import", { uri }); },
    },
  };
})();
