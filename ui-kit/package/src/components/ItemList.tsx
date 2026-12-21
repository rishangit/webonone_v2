import * as React from 'react'
import { MoreVertical } from 'lucide-react'
import { interactiveHoverTextClassName } from '../lib/selectionStyles'
import { cn } from '../lib/utils'
import {
  shapeImageFlushClassName,
  shapeListRowClassName,
  shapeListRowSurfaceClassName,
  shapePanelSmClassName,
} from '../lib/shape'
import { useUiTheme } from '../ui-theme/UiThemeContext'
import { themeNeedsShapeDom } from '../ui-theme/uiTheme'
import { useInsideCard } from './Card'
import { Button } from './Button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from './DropdownMenu'

/** List container — vertical padding and small gap between separate row cards */
export const itemListClassName = 'flex flex-col gap-2.5 py-4'

/** Shared row surface — glass fill, hover shadow, row padding */
export const itemListRowSurfaceClassName =
  'group flex items-start gap-3.5 glass-card item-list-row px-3.5 py-3 text-sm text-foreground'

/** Primary line in a list row (entity name, title). */
export const itemListTitleClassName =
  'text-[0.9375rem] font-semibold leading-snug tracking-tight text-foreground'

/** Secondary line — description, metadata (clamps to two lines). */
export const itemListSubtitleClassName =
  'mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground'

/** Tertiary meta (counts, refs, single-line hints). */
export const itemListMetaClassName = 'text-xs font-medium leading-none text-muted-foreground'

/** Stack title + subtitle with consistent vertical rhythm inside `ItemListContent`. */
export const itemListTextStackClassName = 'flex min-w-0 flex-1 flex-col gap-0.5'

/** Classic row — single element with small panel chamfer */
export const itemListRowClassName = cn(itemListRowSurfaceClassName, shapePanelSmClassName)

/** 3-dot menu trigger — top-right of the row */
export const itemListMenuClassName = 'shrink-0 self-start'

/** Status / verification chip — top-right of the row, before ItemListMenu */
export const itemListStatusClassName =
  'flex shrink-0 flex-col items-end gap-1 self-start text-right'

/** Leading entity image in a list row (logo, avatar, catalog thumb) — pinned to top. */
export const itemListThumbClassName = cn(
  shapeImageFlushClassName,
  'h-12 w-12 shrink-0 self-start overflow-hidden rounded-lg ring-1 ring-border/50 sm:h-14 sm:w-14',
)

/** Inner row body when image + text share one clickable area inside ItemListContent. */
export const itemListRowBodyClassName = 'flex w-full items-start gap-3.5'

/** Selected / active row — stronger border + selected surface */
export const itemListRowActiveClassName = 'border-primary bg-[var(--color-selection)]'

/** Row inside a `Card` — keep glass fill; no per-row border (see globals.css `.item-list-row-nested-in-card`) */
export const itemListRowNestedClassName = 'item-list-row-nested-in-card border-0'

/** Active row inside `Card variant="list"` — selection fill without border */
export const itemListRowNestedActiveClassName = 'border-0 bg-[var(--color-selection)]'

function ItemList({ className, ...props }: React.HTMLAttributes<HTMLUListElement>) {
  return <ul role="list" className={cn(itemListClassName, className)} {...props} />
}

function ItemListItem({ className, children, ...props }: React.LiHTMLAttributes<HTMLLIElement>) {
  const uiTheme = useUiTheme()
  const shapeDom = themeNeedsShapeDom(uiTheme)
  const nestedInCard = useInsideCard()
  const nestedSurface = nestedInCard ? itemListRowNestedClassName : undefined
  const resolvedClassName =
    nestedInCard && className?.includes('border-primary')
      ? cn(className.replace(/\bborder-primary\b/g, '').trim(), itemListRowNestedActiveClassName)
      : className

  if (!shapeDom) {
    return (
      <li
        className={cn(itemListRowClassName, resolvedClassName, nestedSurface)}
        {...props}
      >
        {children}
      </li>
    )
  }

  return (
    <li className={cn(shapeListRowClassName, resolvedClassName)} {...props}>
      <div
        className={cn(
          itemListRowSurfaceClassName,
          shapeListRowSurfaceClassName,
          nestedSurface,
        )}
      >
        {children}
      </div>
    </li>
  )
}

function ItemListContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('min-w-0 flex-1', className)} {...props} />
}

function ItemListTitle({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn(itemListTitleClassName, className)} {...props} />
}

function ItemListSubtitle({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn(itemListSubtitleClassName, className)} {...props} />
}

function ItemListTextStack({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn(itemListTextStackClassName, className)} {...props} />
}

export interface ItemListMenuProps {
  children: React.ReactNode
  /** Include the item name when possible, e.g. `Actions for ${name}` */
  ariaLabel?: string
  align?: 'start' | 'center' | 'end'
  className?: string
}

function ItemListMenu({
  children,
  ariaLabel = 'Item actions',
  align = 'end',
  className,
}: ItemListMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn('h-8 w-8 text-muted-foreground', interactiveHoverTextClassName, itemListMenuClassName, className)}
          aria-label={ariaLabel}
        >
          <MoreVertical className="h-4 w-4" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-48">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ItemListEmpty({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p role="status" className={cn('py-4 text-center text-sm text-muted-foreground', className)} {...props} />
  )
}

function ItemListStatus({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn(itemListStatusClassName, className)} {...props} />
}

export {
  ItemList,
  ItemListItem,
  ItemListContent,
  ItemListTitle,
  ItemListSubtitle,
  ItemListTextStack,
  ItemListMenu,
  ItemListStatus,
  ItemListEmpty,
}
