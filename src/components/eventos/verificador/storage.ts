// Minimal IndexedDB wrapper for the door verifier (D5). No dependencies.
// If IndexedDB is unavailable (private mode, old browser) every call resolves
// quietly and the screen keeps working with the in-memory list.
import type { ColaLocal, ListaLocal } from './logic'

const DB_NAME = 'clubplaza-puerta'
const DB_VERSION = 1
const STORE_LISTAS = 'listas'
const STORE_COLA = 'cola'

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('IndexedDB no disponible'))
  if (dbPromise) return dbPromise
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_LISTAS)) db.createObjectStore(STORE_LISTAS, { keyPath: 'eventoId' })
      if (!db.objectStoreNames.contains(STORE_COLA)) db.createObjectStore(STORE_COLA, { keyPath: 'eventoId' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }).catch((err) => {
    dbPromise = null
    throw err
  })
  return dbPromise
}

async function get<T>(store: string, key: string): Promise<T | undefined> {
  try {
    const db = await openDb()
    return await new Promise<T | undefined>((resolve, reject) => {
      const req = db.transaction(store, 'readonly').objectStore(store).get(key)
      req.onsuccess = () => resolve(req.result as T | undefined)
      req.onerror = () => reject(req.error)
    })
  } catch {
    return undefined
  }
}

async function put(store: string, value: unknown): Promise<void> {
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite')
      tx.objectStore(store).put(value)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } catch {
    // Storage is best effort; the in-memory copy stays valid.
  }
}

export const loadLista = (eventoId: string) => get<ListaLocal>(STORE_LISTAS, eventoId)
export const saveLista = (lista: ListaLocal) => put(STORE_LISTAS, lista)
export const loadCola = (eventoId: string) => get<ColaLocal>(STORE_COLA, eventoId)
export const saveCola = (cola: ColaLocal) => put(STORE_COLA, cola)
