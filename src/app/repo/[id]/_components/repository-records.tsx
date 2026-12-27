"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useQueryState } from "nuqs"
import { format } from "date-fns"
import { cn } from "@/lib/utils"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { SmoothSelect } from "@/components/ui/smooth-select"
import { NextTabs } from "@/app/kugelblitz/_components/kugelblitz-tabs"
import { ScorePill } from "./commit-analysis-card"
import { TodoWorkspace } from "./todo-workspace"
import { useOptimisticRecords, useRepoRecords } from "./use-optimistic-records"
import { CheckCircle2Icon, ChevronRightIcon, Loader2Icon } from "lucide-react"

type Evidence = { id: string; folder: string; name: string; size: number }

const SEVERITY_TEXT: Record<string, string> = {
  P0: "text-red-600",
  P1: "text-red-500",
  P2: "text-amber-600",
  P3: "text-blue-600",
}

export function RepositoryRecords({ repoId }: { repoId: number }) {
  const [tabParam, setTabParam] = useQueryState("tab", { defaultValue: "todos" })
  const [expandedFindingKey, setExpandedFindingKey] = useState<string | null>(null)
  const tab: "reviews" | "testing" | "todos" =
    tabParam === "reviews" || tabParam === "testing" ? tabParam : "todos"

  const records = useRepoRecords(repoId)
  const {
    failedRecordId,
    syncNotice,
    createTodo,
    updateTodo,
    deleteTodo,
    updateFinding,
  } = useOptimisticRecords(repoId)

  const evidence = useQuery<Evidence[]>({
    queryKey: ["evidence", repoId],
    enabled: tab === "testing",
    queryFn: async () => {
      const res = await fetch(`/api/repos/${repoId}/evidence`)
      if (!res.ok) throw new Error("Unable to load evidence")
      return res.json()
    },
  })

  const allRecords = records.data ?? []
  const todoItems = allRecords.filter((item) => item.kind === "todo")
  const reviewItems = allRecords.filter(
    (item) => item.kind === "review" && item.payload.target?.kind !== "test-run",
  )
  const testingItems = allRecords.filter(
    (item) => item.kind === "review" && item.payload.target?.kind === "test-run",
  )

  const shown =
    tab === "todos" ? todoItems : tab === "testing" ? testingItems : reviewItems

  const allFindings = reviewItems.flatMap((review) =>
    (review.payload.findings ?? []).map((finding, index) => ({
      rowKey: `${review.id}:${finding.id ?? index}`,
      reviewId: review.id,
      commitSha: review.payload.target?.commit ?? "",
      commitTitle: review.payload.target?.title ?? "",
      author: review.payload.author ?? "",
      generatedAt: review.payload.generatedAt ?? "",
      finding,
    })),
  )

  return (
    <section className="w-full space-y-3 p-3.5 pb-12 sm:space-y-4 sm:p-6 sm:pb-16">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2 sm:gap-3">
          <h2 className="text-base font-normal sm:text-xl">Repository workspace</h2>
          {syncNotice === "saving" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-[11px] text-muted-foreground">
              <Loader2Icon className="size-3 animate-spin" />
              Saving…
            </span>
          )}
          {syncNotice === "saved" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-green-600/10 px-2.5 py-0.5 text-[11px] text-green-600">
              <CheckCircle2Icon className="size-3" />
              Saved
            </span>
          )}
        </div>

        <div className="max-w-full overflow-x-auto">
          <NextTabs
            value={tab}
            onValueChange={(next) => void setTabParam(next)}
            shouldPersist={false}
            delayTabs={false}
            tabsClassNames={{
              base: "flex-none p-0",
              tabList: "rounded-xl p-1",
              cursor: "rounded-[10px]",
              tab: "h-7 whitespace-nowrap rounded-[10px] px-3 text-xs sm:h-8 sm:px-3.5 sm:text-sm",
              panel: "hidden",
            }}
            tabs={[
              {
                value: "todos",
                label: `Todos (${todoItems.length})`,
                component: null,
              },
              {
                value: "reviews",
                label: `Reviews & findings (${allFindings.length})`,
                component: null,
              },
              {
                value: "testing",
                label: `Testing (${testingItems.length})`,
                component: null,
              },
            ]}
          />
        </div>
      </div>

      {records.isError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-2xl border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive"
        >
          <span>Could not load repository records.</span>
          <Button size="xs" variant="outline" onClick={() => void records.refetch()}>
            Retry
          </Button>
        </div>
      )}

      {records.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-12 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      ) : tab === "todos" ? (
        <TodoWorkspace
          repoId={repoId}
          todos={todoItems}
          failedRecordId={failedRecordId}
          onCreate={(input) => createTodo.mutate(input)}
          onUpdate={(input) => updateTodo.mutate(input)}
          onDelete={(item) => deleteTodo.mutate(item)}
        />
      ) : (
        <>
          {!records.isError && shown.length === 0 && (
            <div className="flex min-h-48 items-center justify-center rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
              No {tab} yet. Click Analyse on any commit above to generate an AI review.
            </div>
          )}

          {tab === "reviews" && allFindings.length > 0 && (
            <div className="w-full overflow-hidden rounded-2xl border bg-card">
              {/* Mobile stacked list (zero horizontal scroll) */}
              <ul className="divide-y divide-dashed sm:hidden">
                {allFindings.map(({ rowKey, reviewId, commitSha, author, finding }) => {
                  const statusValue = finding.future
                    ? "future"
                    : finding.status === "resolved"
                      ? "resolved"
                      : "open"
                  const isFailed = failedRecordId === finding.id
                  const isExpanded = expandedFindingKey === rowKey
                  return (
                    <li
                      key={rowKey}
                      className={cn(
                        "space-y-2 px-3 py-3 text-xs",
                        isFailed && "animate-shake-error bg-destructive/5",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedFindingKey(isExpanded ? null : rowKey)
                          }
                          className="flex min-w-0 flex-1 items-start gap-1.5 text-left"
                        >
                          <ChevronRightIcon
                            className={cn(
                              "mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
                              isExpanded && "rotate-90",
                            )}
                          />
                          <div className="min-w-0">
                            <p className="font-normal text-foreground">
                              <span
                                className={cn(
                                  "mr-1.5 font-mono text-[10px]",
                                  SEVERITY_TEXT[finding.severity ?? "P2"] ?? "text-muted-foreground",
                                )}
                              >
                                {finding.severity ?? "P2"}
                              </span>
                              {finding.title ?? "Finding"}
                            </p>
                            {finding.location && (
                              <code className="block truncate font-mono text-[10px] text-muted-foreground">
                                {finding.location}
                              </code>
                            )}
                          </div>
                        </button>
                        {finding.id && (
                          <SmoothSelect
                            ariaLabel={`Status of ${finding.title ?? "finding"}`}
                            value={statusValue}
                            onValueChange={(nextStatus) =>
                              updateFinding.mutate({
                                id: reviewId,
                                findingId: finding.id!,
                                status: nextStatus as "open" | "resolved" | "future",
                              })
                            }
                            options={[
                              { value: "open", label: "Open", dot: "bg-amber-500" },
                              { value: "resolved", label: "Resolved", dot: "bg-green-600" },
                              { value: "future", label: "Future", dot: "bg-blue-600" },
                            ]}
                          />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pl-5 text-[10px] text-muted-foreground">
                        {commitSha && (
                          <code className="font-mono">{commitSha.slice(0, 7)}</code>
                        )}
                        {author && <span>{author}</span>}
                      </div>
                      {isExpanded && (
                        <div className="space-y-1 pl-5 text-[11px]">
                          {finding.problem && (
                            <p className="text-foreground/90">{finding.problem}</p>
                          )}
                          {finding.impact && (
                            <p className="text-muted-foreground">
                              <span className="text-foreground/80">Impact:</span>{" "}
                              {finding.impact}
                            </p>
                          )}
                          {finding.fix && (
                            <p className="text-muted-foreground">
                              <span className="text-foreground/80">Fix:</span>{" "}
                              {finding.fix}
                            </p>
                          )}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>

              {/* Tablet & desktop table */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-dashed text-[11px] uppercase tracking-wider text-muted-foreground">
                      <th className="w-16 px-4 py-3 font-normal">Severity</th>
                      <th className="px-4 py-3 font-normal">Finding</th>
                      <th className="px-4 py-3 font-normal">Commit</th>
                      <th className="px-4 py-3 font-normal">Author</th>
                      <th className="px-4 py-3 font-normal">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-dashed">
                    {allFindings.map(
                      ({ rowKey, reviewId, commitSha, commitTitle, author, finding }) => {
                        const statusValue = finding.future
                          ? "future"
                          : finding.status === "resolved"
                            ? "resolved"
                            : "open"
                        const isFailed = failedRecordId === finding.id
                        const isExpanded = expandedFindingKey === rowKey
                        return (
                          <tr
                            key={rowKey}
                            className={cn(
                              "align-top transition-colors hover:bg-accent/20",
                              isFailed && "animate-shake-error bg-destructive/5",
                            )}
                          >
                            <td className="px-4 py-3">
                              <span
                                className={cn(
                                  "font-mono text-[11px]",
                                  SEVERITY_TEXT[finding.severity ?? "P2"] ?? "text-muted-foreground",
                                )}
                              >
                                {finding.severity ?? "P2"}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedFindingKey(isExpanded ? null : rowKey)
                                }
                                className="flex w-full items-start gap-1.5 text-left"
                              >
                                <ChevronRightIcon
                                  className={cn(
                                    "mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
                                    isExpanded && "rotate-90",
                                  )}
                                />
                                <div className="min-w-0 space-y-0.5">
                                  <p className="font-normal text-foreground">
                                    {finding.title ?? "Finding"}
                                  </p>
                                  {finding.location && (
                                    <code className="block truncate font-mono text-[10px] text-muted-foreground">
                                      {finding.location}
                                    </code>
                                  )}
                                  {isExpanded && (
                                    <div className="space-y-1 pt-1.5 text-xs">
                                      {finding.problem && (
                                        <p className="text-foreground/90">{finding.problem}</p>
                                      )}
                                      {finding.impact && (
                                        <p className="text-muted-foreground">
                                          <span className="text-foreground/80">Impact:</span>{" "}
                                          {finding.impact}
                                        </p>
                                      )}
                                      {finding.fix && (
                                        <p className="text-muted-foreground">
                                          <span className="text-foreground/80">Fix:</span>{" "}
                                          {finding.fix}
                                        </p>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </button>
                            </td>
                            <td className="px-4 py-3">
                              <div className="max-w-52 space-y-0.5">
                                {commitSha && (
                                  <code className="font-mono text-[11px] text-foreground">
                                    {commitSha.slice(0, 7)}
                                  </code>
                                )}
                                {commitTitle && (
                                  <p className="truncate text-[11px] text-muted-foreground">
                                    {commitTitle}
                                  </p>
                                )}
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                              {author || "—"}
                            </td>
                            <td className="px-4 py-3">
                              {finding.id ? (
                                <SmoothSelect
                                  ariaLabel={`Status of ${finding.title ?? "finding"}`}
                                  value={statusValue}
                                  onValueChange={(nextStatus) =>
                                    updateFinding.mutate({
                                      id: reviewId,
                                      findingId: finding.id!,
                                      status: nextStatus as "open" | "resolved" | "future",
                                    })
                                  }
                                  options={[
                                    { value: "open", label: "Open", dot: "bg-amber-500" },
                                    { value: "resolved", label: "Resolved", dot: "bg-green-600" },
                                    { value: "future", label: "Future", dot: "bg-blue-600" },
                                  ]}
                                />
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                          </tr>
                        )
                      },
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <ul className="space-y-3">
            {shown.map(({ id, payload }) => (
              <li key={String(id)} className="rounded-2xl border bg-card p-4">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-normal">
                      {payload.target?.title ?? payload.target?.commit ?? "Review"}
                    </h3>
                    <ScorePill score={payload.score} verdict={payload.verdict} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {[
                      payload.author,
                      payload.target?.commit?.slice(0, 7),
                      payload.provider && payload.model
                        ? `${payload.provider} · ${payload.model}`
                        : null,
                      payload.generatedAt
                        ? format(new Date(payload.generatedAt), "MMM d, yyyy · HH:mm")
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {payload.before && (
                    <p className="text-xs">
                      <span className="text-muted-foreground">Before:</span> {payload.before}
                    </p>
                  )}
                  {payload.after && (
                    <p className="text-xs">
                      <span className="text-muted-foreground">After:</span> {payload.after}
                    </p>
                  )}
                  {payload.findings?.map((finding, index) => {
                    const findingKey = finding.id ?? index
                    const isFailed = failedRecordId === finding.id
                    return (
                      <div
                        key={findingKey}
                        className={cn(
                          "space-y-1 rounded-xl border bg-background/60 p-3 text-xs",
                          isFailed && "animate-shake-error border-destructive",
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-normal">
                            {finding.severity} · {finding.title}
                          </span>
                          {finding.id && (
                            <SmoothSelect
                              ariaLabel={`Status of ${finding.title ?? "finding"}`}
                              value={
                                finding.future
                                  ? "future"
                                  : finding.status === "resolved"
                                    ? "resolved"
                                    : "open"
                              }
                              onValueChange={(nextStatus) =>
                                updateFinding.mutate({
                                  id,
                                  findingId: finding.id!,
                                  status: nextStatus as
                                    | "open"
                                    | "resolved"
                                    | "future",
                                })
                              }
                              options={[
                                { value: "open", label: "Open", dot: "bg-amber-500" },
                                { value: "resolved", label: "Resolved", dot: "bg-green-600" },
                                { value: "future", label: "Future", dot: "bg-blue-600" },
                              ]}
                            />
                          )}
                        </div>
                        {finding.problem && <p>{finding.problem}</p>}
                        {finding.impact && (
                          <p className="text-muted-foreground">Impact: {finding.impact}</p>
                        )}
                        {finding.fix && (
                          <p className="text-muted-foreground">Fix: {finding.fix}</p>
                        )}
                      </div>
                    )
                  })}
                  <details className="text-xs">
                    <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                      Full record JSON
                    </summary>
                    <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/40 p-2.5 font-mono text-[11px]">
                      {JSON.stringify(payload, null, 2)}
                    </pre>
                  </details>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === "testing" && (
        <div className="space-y-2 pt-2">
          <h3 className="text-sm font-normal">Test evidence</h3>
          {evidence.isError && <p role="alert">Could not load evidence.</p>}
          {evidence.data?.length === 0 && (
            <p className="text-sm text-muted-foreground">No evidence imported.</p>
          )}
          <ul className="space-y-1">
            {evidence.data?.map((file) => (
              <li key={file.id}>
                <a
                  className="text-sm underline"
                  href={`/api/repos/${repoId}/evidence?file=${file.id}`}
                >
                  {file.folder}/{file.name}
                </a>{" "}
                <span className="text-xs text-muted-foreground">
                  ({Math.ceil(file.size / 1024)} KB)
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
