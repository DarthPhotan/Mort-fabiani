// Stockage local (IndexedDB). Rien ne quitte l'appareil.
const open = new Promise((resolve, reject) => {
  const req = indexedDB.open('mort-a-fabiani', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('plays', { keyPath: 'id' });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

async function run(mode, action) {
  const db = await open;
  return new Promise((resolve, reject) => {
    const tx = db.transaction('plays', mode);
    const req = action(tx.objectStore('plays'));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export const allPlays = () => run('readonly', (s) => s.getAll());
export const getPlay = (id) => run('readonly', (s) => s.get(id));
export const savePlay = (play) => run('readwrite', (s) => s.put(play));
export const deletePlay = (id) => run('readwrite', (s) => s.delete(id));
