import type { CSSProperties, DragEvent as ReactDragEvent, MouseEvent, ReactNode } from 'react'
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
  interactiveHoverClassName,
  navItemActiveClassName,
} from '@webonone/ui-kit'
import {
  GalleryHorizontal,
  ImageIcon,
  List,
  ListTree,
  MoreVertical,
  MousePointerClick,
  Type,
  ChevronDown,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react'
import { useTreeHoverReporter } from '../../document/canvasHighlight'
import { placementFromPointer, type TreeDropPlacement } from '../../document/treeDrop'
import type { DesignerSelection, WebsiteAddon } from '../../types'

/** Clickable label strip — vertical rhythm lives on `TreeRowLayout`. */
export const TREE_NAV_ITEM = cn(
  'flex min-h-0 min-w-0 w-full items-center gap-1.5 ui-shape-control py-0 pl-1 pr-2 text-sm font-medium text-label transition-colors',
  interactiveHoverClassName,
)

/** Shared row height for parents, children, and spacer column under the chevron. */
export const TREE_ROW_PY_CLASS = 'py-0.5'
export const TREE_ROW_STACK_CLASS = 'flex flex-col gap-0'
export const TREE_TOGGLE_COLUMN_CLASS = 'w-3.5 shrink-0'
export const TREE_TOGGLE_COLUMN_HEIGHT_CLASS = 'min-h-4 self-stretch'
/** Horizontal inset per tree depth (toggle column is separate at every row). */
export const TREE_ROW_BASE_PADDING_PX = 6
export const TREE_DEPTH_STEP_PX = 16

export function treeDepthPaddingStyle(depth: number): CSSProperties {
  return { paddingLeft: TREE_ROW_BASE_PADDING_PX + Math.max(0, depth) * TREE_DEPTH_STEP_PX }
}

/** Chevron column + nav row; matches `DatasetPropertyTreeSelect` depth stepping. */
export function TreeRowLayout({
  depth,
  toggle,
  children,
  className,
}: {
  depth: number
  /** Omit for a fixed-width spacer so add-on rows line up with block rows. */
  toggle?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn('flex items-center gap-0.5', TREE_ROW_PY_CLASS, className)}
      style={treeDepthPaddingStyle(depth)}
    >
      {toggle ?? <span className={cn(TREE_TOGGLE_COLUMN_CLASS, TREE_TOGGLE_COLUMN_HEIGHT_CLASS)} aria-hidden />}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

export const ADDON_ICONS: Record<WebsiteAddon['type'], LucideIcon> = {
  image: ImageIcon,
  slider: GalleryHorizontal,
  list: List,
  text: Type,
  button: MousePointerClick,
  menu: ListTree,
}

export function TreeExpandToggle({
  open,
  expandLabel,
  collapseLabel,
  onToggle,
}: {
  open: boolean
  expandLabel: string
  collapseLabel: string
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      className={cn(
        'flex h-4 items-center justify-center text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
        TREE_TOGGLE_COLUMN_CLASS,
      )}
      aria-expanded={open}
      aria-label={open ? collapseLabel : expandLabel}
      onClick={onToggle}
    >
      {open ? <ChevronDown className="h-3 w-3" aria-hidden /> : <ChevronRight className="h-3 w-3" aria-hidden />}
    </button>
  )
}

/** Line between rows, or a border when the drop will land inside a block. */
export function TreeDropFrame({
  placement,
  nestable = false,
  onDragHover,
  onDrop,
  children,
}: {
  placement: TreeDropPlacement | null
  /** Block rows accept a middle “drop inside” zone. Add-on rows only reorder. */
  nestable?: boolean
  onDragHover?: (placement: TreeDropPlacement) => void
  onDrop?: (placement: TreeDropPlacement) => void
  children: ReactNode
}) {
  function zoneFrom(event: ReactDragEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5
    return placementFromPointer(ratio, nestable)
  }

  const listening = Boolean(onDragHover || onDrop)

  return (
    <div
      className={cn('relative', placement === 'inside' && 'rounded-md ring-2 ring-inset ring-primary')}
      onDragOver={
        listening
          ? (event) => {
              event.preventDefault()
              event.stopPropagation()
              event.dataTransfer.dropEffect = 'move'
              onDragHover?.(zoneFrom(event))
            }
          : undefined
      }
      onDrop={
        onDrop
          ? (event) => {
              event.preventDefault()
              event.stopPropagation()
              onDrop(zoneFrom(event))
            }
          : undefined
      }
    >
      {placement === 'before' ? (
        <span
          className="pointer-events-none absolute inset-x-2 top-0 z-10 h-0.5 -translate-y-1/2 bg-primary"
          aria-hidden
        />
      ) : null}
      {placement === 'after' ? (
        <span
          className="pointer-events-none absolute inset-x-2 bottom-0 z-10 h-0.5 translate-y-1/2 bg-primary"
          aria-hidden
        />
      ) : null}
      {children}
    </div>
  )
}

export function TreeRowMenu({ ariaLabel, children }: { ariaLabel: string; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-4 w-4 shrink-0 text-muted-foreground hover:text-foreground"
          aria-label={ariaLabel}
          onClick={(event) => event.stopPropagation()}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <MoreVertical className="h-3.5 w-3.5" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48" onClick={(event) => event.stopPropagation()}>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function TreeNavRow({
  treeId,
  icon: Icon,
  label,
  subtitle,
  hoverTarget,
  active,
  draggable,
  menu,
  onSelect,
  onDragStart,
  onDragEnd,
}: {
  treeId: string
  icon: LucideIcon
  label: string
  /** Element type — UI kit tooltip on hover (not shown as a second line). */
  subtitle?: string
  /** Canvas element to outline while this row is hovered. */
  hoverTarget?: DesignerSelection
  active?: boolean
  draggable?: boolean
  menu?: ReactNode
  onSelect: () => void
  onDragStart?: () => void
  onDragEnd?: () => void
}) {
  const reportHover = useTreeHoverReporter()
  const row = (
    <div
      data-tree-id={treeId}
      role="button"
      tabIndex={0}
      draggable={draggable}
      className={cn(TREE_NAV_ITEM, active && navItemActiveClassName)}
      aria-current={active ? 'page' : undefined}
      onMouseEnter={() => {
        if (hoverTarget) reportHover?.(hoverTarget)
      }}
      onMouseLeave={(event: MouseEvent<HTMLDivElement>) => {
        const next = event.relatedTarget
        if (next instanceof Element && next.closest('[data-tree-id]')) return
        reportHover?.(null)
      }}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect()
        }
      }}
      onDragStart={(event) => {
        event.stopPropagation()
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('text/plain', treeId)
        onDragStart?.()
      }}
      onDragEnd={onDragEnd}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 truncate text-left">{label}</span>
      {menu}
    </div>
  )

  if (!subtitle) {
    return row
  }

  return (
    <Tooltip delayDuration={300}>
      <TooltipTrigger asChild>{row}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={6}>
        {subtitle}
      </TooltipContent>
    </Tooltip>
  )
}
