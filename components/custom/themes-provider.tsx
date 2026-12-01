// Written by Claude

"use client"

import { ThemeProvider as NextThemesProvider } from "next-themes"
import type { ComponentProps } from "react"

export function ThemeProvider(props: ComponentProps<typeof NextThemesProvider>) {
    // The server renders a runnable script; on the client it's marked as data
    const scriptProps = typeof window === "undefined"
        ? undefined
        : ({ type: "application/json" } as const)

    return <NextThemesProvider {...props} scriptProps={scriptProps} />
}