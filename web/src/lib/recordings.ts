export interface Take {
  id: number;
  owner: string;
  task: number;
  blob: Blob;
  seconds: number;
}

const DB_NAME = 'palier-recordings';
const STORE = 'takes';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true }).createIndex('owner', 'owner');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = run(db.transaction(STORE, mode).objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export const addTake = (take: Omit<Take, 'id'>) => withStore('readwrite', (store) => store.add(take));

export const listTakes = (owner: string) =>
  withStore<Take[]>('readonly', (store) => store.index('owner').getAll(owner));

/** Moves a draft's recordings onto the attempt that was just submitted. */
export async function reassignTakes(from: string, to: string) {
  for (const take of await listTakes(from)) {
    await withStore('readwrite', (store) => store.put({ ...take, owner: to }));
  }
}

export const recordingOwner = (userId: string, id: string) => `${userId}:${id}`;

export async function deleteUserRecordings(userId: string) {
  const all = await withStore<Take[]>('readonly', (store) => store.getAll());
  for (const take of all.filter((item) => item.owner.startsWith(`${userId}:`))) {
    await withStore('readwrite', (store) => store.delete(take.id));
  }
}
