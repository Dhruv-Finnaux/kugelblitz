"use client"

import { useEffect, useState, type ReactNode } from "react"
import { Spinner } from "@/components/ui/spinner"

export function SignInLink({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState(false)
  useEffect(() => {
    const reset = () => setPending(false)
    window.addEventListener("pageshow", reset)
    return () => window.removeEventListener("pageshow", reset)
  }, [])

  return (
    <a href="/auth/login" aria-busy={pending}
      onClick={(event) => {
        if (pending) { event.preventDefault(); return }
        if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) setPending(true)
      }}
      className="flex w-full cursor-pointer items-center justify-center gap-2.5 border-t border-dashed px-4 py-3 text-xs text-foreground transition-colors active:bg-muted aria-busy:cursor-wait sm:gap-3 sm:px-6 sm:py-4 sm:text-sm">
      {pending ? <span aria-hidden="true"><Spinner /></span> : children}
      <span>{pending ? "Connecting to GitHub…" : "Continue with GitHub"}</span>
    </a>
  )
}
