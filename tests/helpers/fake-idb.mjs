// An in-memory stand-in for IndexedDB, as far as the media stores use it. Set `broken` to make every transaction
// fail; `clear()` empties all stores (open connections stay valid). Keys are the rows' `id`. `handed(result)`, when
// set, sees what every request hands out.
export function fakeIndexedDB() {
  const databases = new Map();
  const fake = { broken: null, clear: () => databases.forEach(stores => stores.forEach(rows => rows.clear())) };
  fake.rows = (database, store) => databases.get(database).get(store);

  function transaction(stores, name) {
    if (fake.broken) throw fake.broken;
    const rows = stores.get(name), tx = { error: null };
    let pending = 0;
    const settle = () => setTimeout(() => { if (!pending && !tx.done) { tx.done = true; tx.oncomplete?.(); } });
    const request = work => {
      const r = { error: null };
      pending += 1;
      queueMicrotask(() => {
        pending -= 1;
        try { r.result = work(); } catch (error) { r.error = tx.error = error; tx.done = true; tx.onerror?.({ target: r }); return; }
        fake.handed?.(r.result);
        r.onsuccess?.();
        settle();
      });
      return r;
    };
    const sorted = () => [...rows.keys()].sort().map(key => rows.get(key));
    const cursor = (list, range) => {
      let at = 0;
      const wanted = list().filter(row => !range || (row.date >= range.from && row.date <= range.to));
      const r = { error: null };
      const step = () => {
        pending += 1;
        queueMicrotask(() => {
          pending -= 1;
          const value = wanted[at++];
          r.result = value ? { value: { ...value }, continue: step } : null;
          fake.handed?.(r.result?.value);
          r.onsuccess?.();
          settle();
        });
      };
      step();
      return r;
    };
    const byDate = () => sorted().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const among = range => () => byDate().filter(row => row.date >= range.from && row.date <= range.to);
    tx.objectStore = () => ({
      get: key => request(() => rows.get(key)),
      count: key => request(() => (key === undefined ? rows.size : Number(rows.has(key)))),
      getAll: () => request(sorted),
      add: row => request(() => {
        if (rows.has(row.id)) throw new DOMException("exists", "ConstraintError");
        rows.set(row.id, row);
        return row.id;
      }),
      put: row => request(() => { rows.set(row.id, row); return row.id; }),
      delete: key => request(() => { rows.delete(key); }),
      openCursor: () => cursor(sorted),
      index: () => ({ getAll: range => request(among(range)), openCursor: range => cursor(byDate, range) }),
    });
    return tx;
  }

  globalThis.IDBKeyRange = { only: value => ({ from: value, to: value }), bound: (from, to) => ({ from, to }) };
  globalThis.indexedDB = {
    open(database) {
      const request = {};
      queueMicrotask(() => {
        const fresh = !databases.has(database);
        if (fresh) databases.set(database, new Map());
        const stores = databases.get(database);
        request.result = {
          createObjectStore: name => { stores.set(name, new Map()); return { createIndex() {} }; },
          transaction: name => transaction(stores, name),
          close() {},
        };
        if (fresh) request.onupgradeneeded?.();
        request.onsuccess();
      });
      return request;
    },
  };
  return fake;
}
