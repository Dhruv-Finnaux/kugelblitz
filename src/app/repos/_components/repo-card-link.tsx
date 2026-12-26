"use client"

import Link from "next/link"
import { format } from "date-fns"
import { useQueryClient } from "@tanstack/react-query"
import {
  ArrowUpRightIcon,
  CheckCircle2Icon,
  GitBranchIcon,
  ListTodoIcon,
  SparklesIcon,
} from "lucide-react"
import type { RepositoryWithStats } from "@/lib/repositories"

async function prefetchJson(url: string) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Prefetch failed: ${url}`)
  return res.json()
}

export function ReposTable({ repos }: { repos: RepositoryWithStats[] }) {
  const queryClient = useQueryClient()

  const prefetchRepo = (repoId: number) => {
    void queryClient.prefetchQuery({
      queryKey: ["repo-details", repoId],
      queryFn: () => prefetchJson(`/api/repos/${repoId}/details`),
      staleTime: 60_000,
    })
    void queryClient.prefetchQuery({
      queryKey: ["repo-branches", repoId],
      queryFn: () => prefetchJson(`/api/repos/${repoId}/branches`),
      staleTime: 60_000,
    })
    void queryClient.prefetchQuery({
      queryKey: ["records", repoId],
      queryFn: () => prefetchJson(`/api/repos/${repoId}/records`),
      staleTime: 30_000,
    })
  }

  return (
    <div className="w-full overflow-x-auto rounded-2xl border bg-card">
      <table className="w-full min-w-[520px] border-collapse text-left text-xs sm:min-w-[680px] sm:text-sm">
        <thead>
          <tr className="border-b border-dashed text-[10px] uppercase tracking-wider text-muted-foreground sm:text-[11px]">
            <th className="px-3 py-2.5 font-normal sm:px-5 sm:py-3">Repository</th>
            <th className="px-2.5 py-2.5 font-normal sm:px-4 sm:py-3">Branch</th>
            <th className="px-2.5 py-2.5 font-normal sm:px-4 sm:py-3">Reviews</th>
            <th className="px-2.5 py-2.5 font-normal sm:px-4 sm:py-3">Todos</th>
            <th className="px-2.5 py-2.5 font-normal sm:px-4 sm:py-3">Connected</th>
            <th className="w-10 px-2.5 py-2.5 text-right font-normal sm:w-12 sm:px-4 sm:py-3">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-dashed">
          {repos.map((repo) => {
            const slashIdx = repo.fullName.indexOf("/")
            const owner = slashIdx > 0 ? repo.fullName.slice(0, slashIdx) : ""
            const name = slashIdx > 0 ? repo.fullName.slice(slashIdx + 1) : repo.fullName

            return (
              <tr
                key={repo.id}
                onMouseEnter={() => prefetchRepo(repo.id)}
                className="group transition-colors hover:bg-accent/30"
              >
                <td className="px-3 py-2.5 sm:px-5 sm:py-3.5">
                  <Link
                    href={`/repo/${repo.id}`}
                    onFocus={() => prefetchRepo(repo.id)}
                    className="flex min-w-0 items-center gap-2 outline-none sm:gap-3"
                  >
                    <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-foreground/5 text-foreground/80 sm:size-8">
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        className="sm:size-4"
                        aria-hidden
                      >
                        <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
                      </svg>
                    </div>
                    <span className="truncate font-normal text-foreground">
                      {owner && (
                        <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline sm:text-xs">
                          {owner} /{" "}
                        </span>
                      )}
                      {name}
                    </span>
                  </Link>
                </td>

                <td className="px-2.5 py-2.5 sm:px-4 sm:py-3.5">
                  {repo.defaultBranch ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-dashed px-2 py-0.5 font-mono text-[10px] text-muted-foreground sm:px-2.5 sm:text-[11px]">
                      <GitBranchIcon className="size-2.5 sm:size-3" />
                      {repo.defaultBranch}
                    </span>
                  ) : (
                    <span className="text-[11px] text-muted-foreground sm:text-xs">—</span>
                  )}
                </td>

                <td className="px-2.5 py-2.5 sm:px-4 sm:py-3.5">
                  {repo.reviewCount > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] text-foreground sm:px-2.5 sm:text-xs">
                      <SparklesIcon className="size-2.5 text-muted-foreground sm:size-3" />
                      {repo.reviewCount}
                    </span>
                  ) : (
                    <span className="text-[11px] text-muted-foreground sm:text-xs">—</span>
                  )}
                </td>

                <td className="px-2.5 py-2.5 sm:px-4 sm:py-3.5">
                  {repo.openTodos === 0 && repo.doneTodos === 0 ? (
                    <span className="text-[11px] text-muted-foreground sm:text-xs">—</span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1 text-[10px] sm:gap-1.5 sm:text-[11px]">
                      {repo.openTodos > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-amber-600 dark:text-amber-400 sm:px-2">
                          <ListTodoIcon className="size-2.5 sm:size-3" />
                          {repo.openTodos} open
                        </span>
                      )}
                      {repo.doneTodos > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-green-600/30 bg-green-600/10 px-1.5 py-0.5 text-green-600 dark:text-green-400 sm:px-2">
                          <CheckCircle2Icon className="size-2.5 sm:size-3" />
                          {repo.doneTodos} done
                        </span>
                      )}
                    </div>
                  )}
                </td>

                <td className="whitespace-nowrap px-2.5 py-2.5 text-[11px] text-muted-foreground sm:px-4 sm:py-3.5 sm:text-xs">
                  {format(new Date(repo.connectedAt), "MMM d, yyyy")}
                </td>

                <td className="px-2.5 py-2.5 text-right sm:px-4 sm:py-3.5">
                  <Link
                    href={`/repo/${repo.id}`}
                    aria-label={`Open ${repo.fullName}`}
                    className="inline-flex items-center justify-center rounded-lg p-1 text-muted-foreground transition-colors group-hover:text-foreground sm:p-1.5"
                  >
                    <ArrowUpRightIcon className="size-3.5 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 sm:size-4" />
                  </Link>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
