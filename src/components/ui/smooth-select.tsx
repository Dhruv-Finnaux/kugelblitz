"use client"

import type { ReactNode } from "react"
import { CheckIcon, ChevronDownIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export interface SmoothSelectOption<T extends string = string> {
  value: T
  label: string
  /** Optional leading dot color class (e.g. "bg-green-600") or custom icon */
  dot?: string
  icon?: ReactNode
  description?: string
  disabled?: boolean
}

export interface SmoothSelectProps<T extends string = string> {
  value: T
  onValueChange: (value: T) => void
  options: readonly SmoothSelectOption<T>[]
  /** Optional label prefix displayed before the selected value inside the trigger */
  prefix?: string
  placeholder?: string
  ariaLabel?: string
  size?: "xs" | "sm"
  align?: "start" | "center" | "end"
  disabled?: boolean
  className?: string
  contentClassName?: string
}

/**
 * Reusable animated dropdown selector built on Radix DropdownMenu.
 * Renders in a portal with smooth fade/zoom/slide transitions so it never
 * clips inside overflow-hidden cards.
 */
export function SmoothSelect<T extends string = string>({
  value,
  onValueChange,
  options,
  prefix,
  placeholder = "Select…",
  ariaLabel,
  size = "xs",
  align = "end",
  disabled = false,
  className,
  contentClassName,
}: SmoothSelectProps<T>) {
  const selected = options.find((opt) => opt.value === value)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={disabled}>
        <button
          type="button"
          aria-label={ariaLabel}
          className={cn(
            "group inline-flex shrink-0 cursor-pointer items-center justify-between gap-1.5 rounded-xl border bg-background font-normal text-foreground outline-none transition-colors duration-150 hover:bg-accent/50 disabled:pointer-events-none disabled:opacity-50",
            size === "xs" ? "h-7 px-2.5 text-[11px]" : "h-8 px-3 text-xs",
            className,
          )}
        >
          <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
            {selected?.icon}
            {selected?.dot && (
              <span className={cn("size-1.5 shrink-0 rounded-full", selected.dot)} />
            )}
            {prefix && (
              <span className="text-muted-foreground">{prefix}</span>
            )}
            <span className="truncate">{selected?.label ?? placeholder}</span>
          </span>
          <ChevronDownIcon
            className={cn(
              "shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-data-[state=open]:rotate-180",
              size === "xs" ? "size-3" : "size-3.5",
            )}
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        sideOffset={6}
        className={cn(
          "z-50 min-w-[10rem] rounded-xl border bg-popover/95 p-1 shadow-lg backdrop-blur-sm duration-150 ease-out",
          contentClassName,
        )}
      >
        {options.map((opt) => {
          const active = opt.value === value
          return (
            <DropdownMenuItem
              key={opt.value}
              disabled={opt.disabled}
              onSelect={() => {
                if (opt.value !== value) onValueChange(opt.value)
              }}
              className={cn(
                "flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-xs transition-colors duration-100",
                active && "bg-accent/70 text-foreground",
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                {opt.icon}
                {opt.dot && (
                  <span className={cn("size-1.5 shrink-0 rounded-full", opt.dot)} />
                )}
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{opt.label}</span>
                  {opt.description && (
                    <span className="truncate text-[10px] text-muted-foreground">
                      {opt.description}
                    </span>
                  )}
                </span>
              </span>
              <CheckIcon
                className={cn(
                  "size-3.5 shrink-0 text-primary transition-opacity duration-150",
                  active ? "opacity-100" : "opacity-0",
                )}
              />
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
