"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import {
  idbDeleteEntry,
  idbLoadEntries,
  idbSetEntry,
  shouldPersistQueryKey,
} from "@/lib/idb-cache"

export default function ReactQueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            refetchOnWindowFocus: false,
            staleTime: 1000 * 60 * 5, // 5 min
            gcTime: 1000 * 60 * 60 * 24, // 24 h
          },
        },
      }),
  )

  useEffect(() => {
    let active = true

    // Hydrate cached repo/commit/diff queries from IndexedDB on load
    void idbLoadEntries().then((entries) => {
      if (!active) return
      for (const entry of entries) {
        const existing = client.getQueryState(entry.queryKey)
        if (!existing || existing.dataUpdatedAt < entry.updatedAt) {
          const cleanData =
            (entry.queryKey[0] === "records" || entry.queryKey[0] === "repo-records") &&
            Array.isArray(entry.data)
              ? entry.data.filter(
                  (item) =>
                    !(
                      item &&
                      typeof item === "object" &&
                      (item._optimistic || String(item.id).startsWith("temp-"))
                    ),
                )
              : entry.data
          client.setQueryData(entry.queryKey, cleanData, {
            updatedAt: entry.updatedAt,
          })
        }
      }
    })

    // Persist successful updates and remove deleted entries
    const unsubscribe = client.getQueryCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "success") {
        const { queryKey, queryHash, state } = event.query
        if (!shouldPersistQueryKey(queryKey) || state.data === undefined) return
        // Never persist optimistic/temp records into IndexedDB
        const data =
          (queryKey[0] === "records" || queryKey[0] === "repo-records") &&
          Array.isArray(state.data)
            ? state.data.filter(
                (item) =>
                  !(
                    item &&
                    typeof item === "object" &&
                    (item._optimistic || String(item.id).startsWith("temp-"))
                  ),
              )
            : state.data
        void idbSetEntry({
          key: queryHash,
          queryKey,
          data,
          updatedAt: state.dataUpdatedAt,
        })
      } else if (event.type === "removed") {
        const { queryKey, queryHash } = event.query
        if (!shouldPersistQueryKey(queryKey)) return
        void idbDeleteEntry(queryHash)
      }
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [client])

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
