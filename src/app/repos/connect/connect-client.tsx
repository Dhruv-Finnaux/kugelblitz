"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { format, formatDistanceToNow, formatDistanceStrict } from "date-fns"
import {
  CalendarIcon,
  ClockIcon,
  Code2Icon,
  GitForkIcon,
  LockIcon,
  SearchIcon,
  StarIcon,
} from "lucide-react"
import { toast } from "sonner"
import type { GithubRepo } from "@/lib/github"
import { cn } from "@/lib/utils"

interface ConnectReposClientProps {
  repos: GithubRepo[]
}

function repoActivityDate(repo: GithubRepo): Date {
  return new Date(repo.pushed_at ?? repo.updated_at)
}

function repoCreatedDate(repo: GithubRepo): Date | null {
  if (!repo.created_at) return null
  const d = new Date(repo.created_at)
  return Number.isNaN(d.getTime()) ? null : d
}

export function ConnectReposClient({ repos }: ConnectReposClientProps) {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [pending, startTransition] = useTransition()
  const [connecting, setConnecting] = useState<number | null>(null)
  const [now] = useState(() => Date.now())

  const timelineRange = useMemo(() => {
    const timestamps = repos
      .flatMap((r) => [repoCreatedDate(r)?.getTime(), repoActivityDate(r).getTime()])
      .filter((t): t is number => typeof t === "number" && !Number.isNaN(t))
    if (timestamps.length === 0) return null
    const min = Math.min(...timestamps)
    const max = Math.max(...timestamps)
    return { min, max, span: Math.max(max - min, 1) }
  }, [repos])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q
      ? repos.filter(
          (r) =>
            r.full_name.toLowerCase().includes(q) ||
            (r.description ?? "").toLowerCase().includes(q) ||
            (r.language ?? "").toLowerCase().includes(q),
        )
      : repos
    return [...list].sort(
      (a, b) => repoActivityDate(b).getTime() - repoActivityDate(a).getTime(),
    )
  }, [repos, query])

  const groupedByYear = useMemo(() => {
    const groups: Array<{ year: string; repos: GithubRepo[] }> = []
    for (const repo of filtered) {
      const year = String(repoActivityDate(repo).getFullYear())
      const last = groups[groups.length - 1]
      if (last && last.year === year) {
        last.repos.push(repo)
      } else {
        groups.push({ year, repos: [repo] })
      }
    }
    return groups
  }, [filtered])

  async function connect(repo: GithubRepo) {
    setConnecting(repo.id)
    try {
      const res = await fetch("/api/repos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          githubId: repo.id,
          fullName: repo.full_name,
          defaultBranch: repo.default_branch,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error ?? "Failed to connect repository")
      }
      toast.success(`Connected ${repo.full_name}`)
      startTransition(() => router.push("/repos"))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setConnecting(null)
    }
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground sm:left-3.5 sm:size-4" />
        <input
          type="search"
          placeholder="Search repositories…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-xl border bg-card py-2 pl-9 pr-3 text-xs outline-none transition-colors focus:border-primary/50 sm:py-2.5 sm:pl-10 sm:pr-4 sm:text-sm"
        />
      </div>

      {timelineRange && filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5 text-[11px] text-muted-foreground sm:gap-2 sm:px-1 sm:text-xs">
          <span>
            {filtered.length} {filtered.length === 1 ? "repository" : "repositories"} across your
            timeline
          </span>
          <span>
            {format(new Date(timelineRange.min), "MMM yyyy")} —{" "}
            {format(new Date(timelineRange.max), "MMM yyyy")}
          </span>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="flex min-h-[40vh] items-center justify-center rounded-2xl border border-dashed p-6 text-center text-xs text-muted-foreground sm:min-h-[50vh] sm:p-10 sm:text-sm">
          No repositories found.
        </div>
      ) : (
        <div className="space-y-4 sm:space-y-6">
          {groupedByYear.map((group) => (
            <section key={group.year} className="space-y-2 sm:space-y-3">
              <h2 className="font-mono text-xs font-normal text-muted-foreground sm:text-sm">
                {group.year}
              </h2>

              <ol className="relative ml-1.5 space-y-2.5 border-l border-dashed pl-4 sm:ml-2 sm:space-y-3 sm:pl-6">
                {group.repos.map((repo) => {
                  const created = repoCreatedDate(repo)
                  const lastActivity = repoActivityDate(repo)
                  const ageLabel = created
                    ? formatDistanceStrict(created, new Date(now))
                    : null
                  const startPct =
                    timelineRange && created
                      ? Math.max(
                          0,
                          Math.min(
                            100,
                            ((created.getTime() - timelineRange.min) / timelineRange.span) * 100,
                          ),
                        )
                      : 0
                  const endPct = timelineRange
                    ? Math.max(
                        startPct + 2,
                        Math.min(
                          100,
                          ((lastActivity.getTime() - timelineRange.min) / timelineRange.span) *
                            100,
                        ),
                      )
                    : 100

                  return (
                    <li key={repo.id} className="relative">
                      <span
                        aria-hidden
                        className="absolute -left-[16.5px] top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-blue-600 ring-1 ring-blue-600 sm:-left-[24.5px] sm:size-2.5"
                      />

                      <div className="space-y-2 rounded-2xl border bg-card p-3 transition-colors hover:border-foreground/20 sm:space-y-2.5 sm:p-4">
                        <div className="flex items-start justify-between gap-2.5 sm:gap-4">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                              <p className="truncate text-xs font-normal sm:text-sm">{repo.full_name}</p>
                              {repo.private && (
                                <span className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] text-muted-foreground sm:px-2">
                                  <LockIcon className="size-2.5" />
                                  Private
                                </span>
                              )}
                              {ageLabel && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-dashed px-1.5 py-0.5 text-[10px] text-muted-foreground sm:px-2">
                                  <ClockIcon className="size-2.5" />
                                  {ageLabel} old
                                </span>
                              )}
                            </div>
                            <p className="line-clamp-2 text-[11px] text-muted-foreground sm:text-xs">
                              {repo.description ?? "No description"}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => connect(repo)}
                            disabled={connecting === repo.id || pending}
                            className="shrink-0 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-normal text-white transition-colors hover:bg-blue-700 disabled:opacity-50 sm:rounded-xl sm:px-3.5 sm:py-1.5 sm:text-xs"
                          >
                            {connecting === repo.id ? "Connecting…" : "Connect"}
                          </button>
                        </div>

                        {timelineRange && (
                          <div className="space-y-1">
                            <div className="relative h-1 w-full overflow-hidden rounded-full bg-muted sm:h-1.5">
                              <div
                                className={cn(
                                  "absolute inset-y-0 rounded-full",
                                  repo.private ? "bg-amber-500/70" : "bg-primary/70",
                                )}
                                style={{
                                  left: `${startPct.toFixed(2)}%`,
                                  width: `${Math.max(endPct - startPct, 2).toFixed(2)}%`,
                                }}
                              />
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] text-muted-foreground sm:gap-2 sm:text-[11px]">
                              <span className="inline-flex items-center gap-1">
                                <CalendarIcon className="size-2.5 sm:size-3" />
                                {created
                                  ? `Created ${format(created, "MMM d, yyyy")}`
                                  : "Created date unavailable"}
                              </span>
                              <span>
                                Active {formatDistanceToNow(lastActivity, { addSuffix: true })}
                              </span>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2.5 text-[10px] text-muted-foreground sm:gap-3 sm:text-[11px]">
                          {repo.language && (
                            <span className="inline-flex items-center gap-1">
                              <Code2Icon className="size-2.5 sm:size-3" />
                              {repo.language}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <StarIcon className="size-2.5 sm:size-3" />
                            {repo.stargazers_count.toLocaleString()}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <GitForkIcon className="size-2.5 sm:size-3" />
                            {repo.forks_count.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
