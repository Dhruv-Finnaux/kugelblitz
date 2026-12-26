"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useRef, useState } from "react"
import { idbClearEntries } from "@/lib/idb-cache"

export function SignOutButton() {
  const formRef = useRef<HTMLFormElement>(null)
  const queryClient = useQueryClient()
  const [signingOut, setSigningOut] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (signingOut) return
    setSigningOut(true)
    try {
      queryClient.clear()
      await idbClearEntries()
    } finally {
      formRef.current?.submit()
    }
  }

  return (
    <form ref={formRef} action="/auth/logout" method="post" onSubmit={handleSubmit}>
      <button
        type="submit"
        disabled={signingOut}
        className="cursor-pointer rounded-xl border border-dashed px-4 py-2 text-sm disabled:opacity-50"
      >
        {signingOut ? "Signing out…" : "Sign out"}
      </button>
    </form>
  )
}
