import type { Project } from './model.ts'
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('kok-blueprint-editor', 1)
    request.onupgradeneeded = () =>
      request.result.createObjectStore('projects', { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
async function transaction<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await database()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('projects', mode)
      const request = run(tx.objectStore('projects'))
      tx.oncomplete = () => resolve(request.result)
      tx.onerror = () => reject(tx.error ?? request.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}
export const storeProject = (p: Project) =>
  transaction('readwrite', (store) => store.put(p))
export const listProjects = () =>
  transaction<Project[]>('readonly', (store) => store.getAll())
export const removeProject = (id: string) =>
  transaction('readwrite', (store) => store.delete(id))
