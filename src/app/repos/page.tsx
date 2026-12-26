import Link from "next/link"
import { getSessionRead } from "@/lib/auth"
import { redirect } from "next/navigation"
import { getUserRepositoriesWithStats } from "@/lib/repositories"
import { Nav } from "@/components/nav"
import type { Metadata } from "next"
import { Suspense } from "react"
import { LoadingIndicatorView } from "@/components/loading-indicator-view"
import { EmptyState } from "@/components/empty-state"
import { ReposTable } from "./_components/repo-card-link"

export const metadata: Metadata = { title: "Repositories – Kugelblitz" }

export default function ReposPage() {
  return (
    <Suspense fallback={<LoadingIndicatorView />}>
      <ReposContent />
    </Suspense>
  )
}

async function ReposContent() {
  const session = await getSessionRead()
  if (!session) redirect("/login")

  const repos = await getUserRepositoriesWithStats(session.id)

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <Nav user={session} />
      <div className="flex-1 overflow-y-auto pt-20">
        <div className="w-full space-y-6 px-6 py-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-normal">Connected Repositories</h1>
                <span className="rounded-full border border-dashed px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                  {repos.length}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Repositories you have linked to your Kugelblitz account.
              </p>
            </div>
            <Link
              href="/repos/connect"
              className="inline-flex w-fit cursor-pointer items-center justify-start gap-2 rounded-xl border border-dashed bg-background px-4 py-2 text-sm font-normal text-foreground"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                aria-hidden
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
              Connect repository
            </Link>
          </div>

          {repos.length === 0 ? (
            <EmptyState
              title="No repositories yet"
              description="Connect a GitHub repository to explore its activity."
            />
          ) : (
            <ReposTable repos={repos} />
          )}
        </div>
      </div>
    </div>
  )
}
