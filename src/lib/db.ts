import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import * as schema from "@/db/schema"

let _pool: Pool | null = null
let _db: ReturnType<typeof drizzle<typeof schema>> | null = null

function normalizeDatabaseUrl(raw: string): string {
  try {
    const url = new URL(raw)
    const mode = url.searchParams.get("sslmode")
    if (
      !url.searchParams.has("uselibpqcompat") &&
      (mode === "require" || mode === "prefer" || mode === "verify-ca")
    ) {
      url.searchParams.set("sslmode", "verify-full")
      return url.toString()
    }
  } catch {
    // Leave non-URL connection strings unchanged
  }
  return raw
}

export function getPool(): Pool {
  if (!_pool) {
    const url = process.env.DATABASE_URL
    if (!url) throw new Error("DATABASE_URL is not set")
    _pool = new Pool({
      connectionString: normalizeDatabaseUrl(url),
    })
  }
  return _pool
}

export function getDb() {
  if (!_db) {
    _db = drizzle(getPool(), { schema })
  }
  return _db
}

export const db = new Proxy({} as ReturnType<typeof drizzle<typeof schema>>, {
  get(_target, prop) {
    const instance = getDb()
    const value = Reflect.get(instance, prop, instance)
    return typeof value === "function" ? value.bind(instance) : value
  },
})
