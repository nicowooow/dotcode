/** Almacén clave-valor en IndexedDB, para lo que no cabe en localStorage. */

let database: Promise<IDBDatabase> | undefined;

function openDatabase() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("dotcode", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("values");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return database;
}

export async function readValue<T>(key: string): Promise<T | undefined> {
  const store = (await openDatabase()).transaction("values").objectStore("values");
  return new Promise((resolve, reject) => {
    const request = store.get(key);
    request.onsuccess = () => resolve(request.result as T | undefined);
    request.onerror = () => reject(request.error);
  });
}

/** Guarda un valor; con undefined lo borra. */
export async function writeValue(key: string, value: unknown): Promise<void> {
  const transaction = (await openDatabase()).transaction("values", "readwrite");
  const store = transaction.objectStore("values");
  if (value === undefined) store.delete(key);
  else store.put(value, key);
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}
