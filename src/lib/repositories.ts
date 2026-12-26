import { and, desc, eq, isNull, sql } from "drizzle-orm"
import { db } from "./db"
import { repositories, repositoryRecords } from "@/db/schema"

export interface Repository {
  id: number
  userId: number
  githubId: number
  fullName: string
  defaultBranch: string | null
  connectedAt: string
}

export interface RepositoryWithStats extends Repository {
  openTodos: number
  doneTodos: number
  reviewCount: number
  lastRecordAt: string | null
}

const repoColumns = {
  id: repositories.id,
  userId: repositories.userId,
  githubId: repositories.githubId,
  fullName: repositories.fullName,
  defaultBranch: repositories.defaultBranch,
  connectedAt: repositories.connectedAt,
}

export async function getUserRepositories(userId: number): Promise<Repository[]> {
  return db
    .select(repoColumns)
    .from(repositories)
    .where(and(eq(repositories.userId, userId), isNull(repositories.disconnectedAt)))
    .orderBy(desc(repositories.connectedAt))
}

export async function getUserRepositoriesWithStats(
  userId: number,
): Promise<RepositoryWithStats[]> {
  const repos = await getUserRepositories(userId)
  if (repos.length === 0) return []

  const counts = await db
    .select({
      repositoryId: repositoryRecords.repositoryId,
      openTodos: sql<number>`count(*) filter (where ${repositoryRecords.kind} = 'todo' and coalesce(${repositoryRecords.payload}->>'status', 'todo') <> 'done')::int`,
      doneTodos: sql<number>`count(*) filter (where ${repositoryRecords.kind} = 'todo' and ${repositoryRecords.payload}->>'status' = 'done')::int`,
      reviewCount: sql<number>`count(*) filter (where ${repositoryRecords.kind} = 'review')::int`,
      lastRecordAt: sql<string | null>`max(${repositoryRecords.updatedAt})::text`,
    })
    .from(repositoryRecords)
    .where(
      sql`${repositoryRecords.repositoryId} in (${sql.join(
        repos.map((r) => sql`${r.id}`),
        sql`, `,
      )})`,
    )
    .groupBy(repositoryRecords.repositoryId)

  const byRepo = new Map(counts.map((c) => [Number(c.repositoryId), c]))
  return repos.map((repo) => {
    const stat = byRepo.get(repo.id)
    return {
      ...repo,
      openTodos: stat?.openTodos ?? 0,
      doneTodos: stat?.doneTodos ?? 0,
      reviewCount: stat?.reviewCount ?? 0,
      lastRecordAt: stat?.lastRecordAt ?? null,
    }
  })
}

export async function connectRepository(
  userId: number,
  githubId: number,
  fullName: string,
  defaultBranch: string | null,
): Promise<Repository> {
  return db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: repositories.id })
      .from(repositories)
      .where(and(eq(repositories.userId, userId), eq(repositories.githubId, githubId)))

    if (existing.length > 0) {
      const [updated] = await tx
        .update(repositories)
        .set({ fullName, defaultBranch, disconnectedAt: null })
        .where(and(eq(repositories.userId, userId), eq(repositories.githubId, githubId)))
        .returning(repoColumns)
      return updated
    }

    const [inserted] = await tx
      .insert(repositories)
      .values({ userId, githubId, fullName, defaultBranch })
      .returning(repoColumns)
    return inserted
  })
}

export async function disconnectRepository(userId: number, repoId: number): Promise<void> {
  await db
    .update(repositories)
    .set({ disconnectedAt: sql`now()` })
    .where(and(eq(repositories.id, repoId), eq(repositories.userId, userId)))
}

export async function getRepository(userId: number, repoId: number): Promise<Repository | null> {
  const rows = await db
    .select(repoColumns)
    .from(repositories)
    .where(
      and(
        eq(repositories.id, repoId),
        eq(repositories.userId, userId),
        isNull(repositories.disconnectedAt),
      ),
    )
  return rows[0] ?? null
}
