"use client"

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
import { CheckCircle2Icon, Loader2Icon } from "lucide-react"

type Evidence = { id: string; folder: string; name: string; size: number }

export function RepositoryRecords({ repoId }: { repoId: number }) {
  const [tabParam, setTabParam] = useQueryState("tab", { defaultValue: "todos" })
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
              tabList: "rounded-xl p-0.5",
              cursor: "rounded-[10px]",
              tab: "h-6 whitespace-nowrap rounded-[10px] px-2 text-[11px] sm:h-7 sm:px-2.5 sm:text-xs",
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
                label: `Reviews & findings (${reviewItems.length})`,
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
