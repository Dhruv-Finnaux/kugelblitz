import { cache } from "react"
import { cookies } from "next/headers"
import { connection } from "next/server"
import { eq, sql } from "drizzle-orm"
import { db } from "./db"
import { users } from "@/db/schema"
import {
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
  signSessionToken,
  verifySessionToken,
} from "./session"
import type { GithubUser } from "./github"

export interface SessionUser {
  /** Internal DB user id (from our users table) */
  id: number
  githubId: number
  githubLogin: string
  avatarUrl: string | null
}

/**
 * Authoritative session lookup — verifies the HMAC-signed cookie AND confirms
 * the user still exists in Postgres. Deduplicated per request with React cache().
 * Use this for API routes, mutations, and any security-sensitive writes.
 */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  await connection()
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  const payload = await verifySessionToken(token)
  if (!payload) return null

  const rows = await db
    .select({
      id: users.id,
      githubId: users.githubId,
      githubLogin: users.githubLogin,
      avatarUrl: users.avatarUrl,
    })
    .from(users)
    .where(eq(users.id, payload.userId))
    .limit(1)

  if (rows.length === 0) return null
  return rows[0]
})

/**
 * Fast read-only session helper for UI page shells. Trusts the HMAC-signed
 * session cookie when profile metadata is embedded, avoiding a Postgres
 * round-trip on every navigation. Falls back to getSession() for older cookies.
 */
export const getSessionRead = cache(async (): Promise<SessionUser | null> => {
  await connection()
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  const payload = await verifySessionToken(token)
  if (!payload) return null

  if (typeof payload.githubLogin === "string") {
    return {
      id: payload.userId,
      githubId: payload.githubId,
      githubLogin: payload.githubLogin,
      avatarUrl: payload.avatarUrl ?? null,
    }
  }

  return getSession()
})

/**
 * Upserts a GitHub user into the `users` table on sign-in.
 */
export async function upsertGithubUser(githubUser: GithubUser): Promise<SessionUser> {
  const rows = await db
    .insert(users)
    .values({
      githubId: githubUser.id,
      githubLogin: githubUser.login,
      avatarUrl: githubUser.avatar_url ?? null,
    })
    .onConflictDoUpdate({
      target: users.githubId,
      set: {
        githubLogin: githubUser.login,
        avatarUrl: githubUser.avatar_url ?? null,
        updatedAt: sql`now()`,
      },
    })
    .returning({
      id: users.id,
      githubId: users.githubId,
      githubLogin: users.githubLogin,
      avatarUrl: users.avatarUrl,
    })

  if (rows.length === 0) {
    throw new Error("Failed to upsert user record")
  }
  return rows[0]
}

/**
 * Signs a session token for the given user (embedding profile metadata for fast read paths).
 */
export async function createSessionCookie(user: {
  id: number
  githubId: number
  githubLogin?: string
  avatarUrl?: string | null
}): Promise<string> {
  return signSessionToken({
    userId: user.id,
    githubId: user.githubId,
    githubLogin: user.githubLogin,
    avatarUrl: user.avatarUrl ?? null,
  })
}

export async function setSessionCookie(user: {
  id: number
  githubId: number
  githubLogin?: string
  avatarUrl?: string | null
}): Promise<void> {
  const cookieStore = await cookies()
  const token = await createSessionCookie(user)
  cookieStore.set(SESSION_COOKIE_NAME, token, sessionCookieOptions())
}

/**
 * Sign out the current user by clearing the session cookie.
 */
export async function signOut(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(SESSION_COOKIE_NAME)
}
