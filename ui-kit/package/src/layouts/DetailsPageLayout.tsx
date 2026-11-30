import type { ReactNode } from 'react'
import { cn } from '../lib/utils'

/** 3-column details grid (stacks at `lg` breakpoint). */
export const detailsPageGridClassName = 'grid grid-cols-1 items-start gap-3 lg:grid-cols-3'

/** Left column stack (`lg:col-span-2`). */
export const detailsPageMainColumnClassName = 'flex flex-col gap-3 lg:col-span-2'

/** Right column stack (`lg:col-span-1`). */
export const detailsPageSideColumnClassName = 'flex flex-col gap-3 lg:col-span-1'

/** Full-width column stack inside the details grid. */
export const detailsPageColumnClassName = 'flex flex-col gap-3'

interface DetailsPageGridProps {
  children: ReactNode
  className?: string
}

function DetailsPageGrid({ children, className }: DetailsPageGridProps) {
  return <div className={cn(detailsPageGridClassName, className)}>{children}</div>
}

interface DetailsPageColumnProps {
  children: ReactNode
  className?: string
  variant?: 'main' | 'side'
}

function DetailsPageColumn({ children, className, variant }: DetailsPageColumnProps) {
  const variantClass =
    variant === 'main'
      ? detailsPageMainColumnClassName
      : variant === 'side'
        ? detailsPageSideColumnClassName
        : detailsPageColumnClassName
  return <div className={cn(variantClass, className)}>{children}</div>
}

export { DetailsPageGrid, DetailsPageColumn }
export type { DetailsPageGridProps, DetailsPageColumnProps }