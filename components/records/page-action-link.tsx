import Link from 'next/link'
import type { ReactNode } from 'react'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function PageActionLink({
    href,
    children,
    destructive = false,
    fullWidth = false,
    className,
    }: {
    href: string
    children: ReactNode
    destructive?: boolean
    fullWidth?: boolean
    className?: string
    }) {
    return (
        <Link
        href={href}
        prefetch={false}
        className={cn(
            buttonVariants({ variant: destructive ? 'destructive' : 'default2' }),
            fullWidth && 'w-full',
            className
        )}
        >
        {children}
        </Link>
    )
}