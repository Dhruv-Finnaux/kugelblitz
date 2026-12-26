const DB_NAME = "kugelblitz-query-cache"
const STORE_NAME = "entries"
const DB_VERSION = 1

export const IDB_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 7 // 7 days
export const IDB_IMMUTABLE_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 30 // 30 days

const PERSISTED_PREFIXES = new Set([
  "repo-details",
  "repo-branches",
  "repo-contributors",
  "repo-commits",
  "repo-commit-detail",
  "repo-records",
  "records",
])

export interface PersistedQueryEntry {
  key: string
  queryKey: readonly unknown[]
  data: unknown
  updatedAt: number
}

export function shouldPersistQueryKey(queryKey: readonly unknown[]): boolean {
  const head = queryKey[0]
  return typeof head === "string" && PERSISTED_PREFIXES.has(head)
}

function maxAgeForKey(queryKey: readonly unknown[]): number {
  return queryKey[0] === "repo-commit-detail"
    ? IDB_IMMUTABLE_MAX_AGE_MS
    : IDB_MAX_AGE_MS
}

let dbPromise: Promise<IDBDatabase | null> | null = null

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return Promise.resolve(null)
  }
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase | null>((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION)
        req.onupgradeneeded = () => {
          const db = req.result
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: "key" })
          }
        }
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => resolve(null)
      } catch {
        resolve(null)
      }
    })
  }
  return dbPromise
}

export async function idbLoadEntries(): Promise<PersistedQueryEntry[]> {
  const db = await openDb()
  if (!db) return []

  return new Promise<PersistedQueryEntry[]>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite")
      const store = tx.objectStore(STORE_NAME)
      const req = store.getAll()

      req.onsuccess = () => {
        const now = Date.now()
        const valid: PersistedQueryEntry[] = []
        const raw = (req.result ?? []) as PersistedQueryEntry[]

        for (const entry of raw) {
          if (!entry || !Array.isArray(entry.queryKey) || !shouldPersistQueryKey(entry.queryKey)) {
            continue
          }
          if (now - entry.updatedAt > maxAgeForKey(entry.queryKey)) {
            store.delete(entry.key)
            continue
          }
          valid.push(entry)
        }
        resolve(valid)
      }
      req.onerror = () => resolve([])
    } catch {
      resolve([])
    }
  })
}

export async function idbSetEntry(entry: PersistedQueryEntry): Promise<void> {
  const db = await openDb()
  if (!db) return

  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite")
      tx.objectStore(STORE_NAME).put(entry)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function idbDeleteEntry(key: string): Promise<void> {
  const db = await openDb()
  if (!db) return

  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite")
      tx.objectStore(STORE_NAME).delete(key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function idbClearEntries(): Promise<void> {
  const db = await openDb()
  if (!db) return

  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite")
      tx.objectStore(STORE_NAME).clear()
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}
