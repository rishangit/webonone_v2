import type { CSSProperties } from 'react'
import type {
  LayoutByBreakpoint,
  LayoutRect,
  WebsiteBreakpoint,
  WebsiteDesignerKind,
  WebsiteDocumentV1,
} from '../types'
import { WEBSITE_BREAKPOINTS } from '../types'

export const MIN_CONTENT_BLOCK_COL_SPAN = 1
export const MIN_CONTENT_BLOCK_HEIGHT = 80
export const DEFAULT_CONTENT_BLOCK_COL_SPAN = 4
export const DEFAULT_CONTENT_BLOCK_HEIGHT = 160

export const ROW_HEIGHT = 8
export const MIN_CHROME_CONTAINER_ROW_SPAN = 2
export const MIN_PAGE_CONTAINER_ROW_SPAN = 5
export const MIN_CHROME_CONTAINER_HEIGHT = ROW_HEIGHT * MIN_CHROME_CONTAINER_ROW_SPAN
export const MIN_PAGE_CONTAINER_HEIGHT = ROW_HEIGHT * MIN_PAGE_CONTAINER_ROW_SPAN
export const MIN_CONTENT_BLOCK_ROW_SPAN = 3
export const MIN_ADDON_ROW_SPAN = 1

export function minContainerHeightForDesignerKind(kind?: WebsiteDesignerKind): number {
  return kind === 'headers' || kind === 'footers' ? MIN_CHROME_CONTAINER_HEIGHT : MIN_PAGE_CONTAINER_HEIGHT
}

export function minContainerRowSpanForDesignerKind(kind?: WebsiteDesignerKind): number {
  return kind === 'headers' || kind === 'footers' ? MIN_CHROME_CONTAINER_ROW_SPAN : MIN_PAGE_CONTAINER_ROW_SPAN
}

export const CONTENT_BLOCK_LAYOUT_LIMITS = {
  minColSpan: MIN_CONTENT_BLOCK_COL_SPAN,
  minHeight: MIN_CONTENT_BLOCK_HEIGHT,
  minRowSpan: MIN_CONTENT_BLOCK_ROW_SPAN,
} as const

export const ADDON_LAYOUT_LIMITS = {
  minColSpan: 1,
  minHeight: 24,
  minRowSpan: MIN_ADDON_ROW_SPAN,
} as const

export type LayoutLimits = {
  minColSpan: number
  minHeight: number
  minRowSpan: number
}

export function snapToRow(px: number): number {
  return Math.round(px / ROW_HEIGHT) * ROW_HEIGHT
}

export function snapRowSpan(heightPx: number, minRows: number): number {
  return Math.max(minRows, Math.round(heightPx / ROW_HEIGHT)) * ROW_HEIGHT
}

/** 1-based row index from the top edge of the parent grid (matches 1-based column indexing). */
export function layoutRowFromTop(topPx: number): number {
  return Math.max(1, Math.round(topPx / ROW_HEIGHT) + 1)
}

export function layoutRowSpanFromHeight(heightPx: number, minRowSpan = 1): number {
  return Math.max(minRowSpan, Math.round(heightPx / ROW_HEIGHT))
}

export function layoutTopFromRow(row: number): number {
  const safe = Math.max(1, Math.round(row))
  return (safe - 1) * ROW_HEIGHT
}

export function layoutHeightFromRowSpan(rowSpan: number, minRowSpan: number, minHeightPx: number): number {
  const rows = Math.max(minRowSpan, Math.round(rowSpan))
  return Math.max(minHeightPx, rows * ROW_HEIGHT)
}

/** Build a clamped layout rect from 1-based grid coordinates relative to the parent. */
export function rectFromGridCells(
  cells: { col: number; row: number; colSpan: number; rowSpan: number },
  limits: LayoutLimits = ADDON_LAYOUT_LIMITS,
): LayoutRect {
  return clampRect(
    {
      col: cells.col,
      colSpan: cells.colSpan,
      top: layoutTopFromRow(cells.row),
      height: layoutHeightFromRowSpan(cells.rowSpan, limits.minRowSpan, limits.minHeight),
    },
    limits,
  )
}

export function resolveContainerHeight(
  container: WebsiteDocumentV1['container'],
  breakpoint: WebsiteBreakpoint,
): number {
  const specific = container.heightByBreakpoint?.[breakpoint]
  return specific != null && Number.isFinite(specific) ? specific : container.height
}

/** Stores height for one size. Other sizes keep the heights they already have. */
export function writeContainerHeight(
  container: WebsiteDocumentV1['container'],
  breakpoint: WebsiteBreakpoint,
  height: number,
): WebsiteDocumentV1['container'] {
  const safeHeight = Number.isFinite(height) ? Math.max(ROW_HEIGHT, height) : container.height
  return {
    ...container,
    heightByBreakpoint: {
      ...container.heightByBreakpoint,
      [breakpoint]: safeHeight,
    },
  }
}

export function resolveLayoutRect(layout: LayoutByBreakpoint, breakpoint: WebsiteBreakpoint): LayoutRect {
  const start = WEBSITE_BREAKPOINTS.indexOf(breakpoint)
  for (let i = start; i < WEBSITE_BREAKPOINTS.length; i += 1) {
    const key = WEBSITE_BREAKPOINTS[i]
    const rect = layout[key]
    if (rect) return rect
  }
  return layout['2xl']
}

export function writeLayoutRect(
  layout: LayoutByBreakpoint,
  breakpoint: WebsiteBreakpoint,
  rect: LayoutRect,
  limits: LayoutLimits = ADDON_LAYOUT_LIMITS,
): LayoutByBreakpoint {
  const next = clampRect(rect, limits)
  if (breakpoint === '2xl') {
    return { ...layout, '2xl': next }
  }
  return { ...layout, [breakpoint]: next }
}

export function clampRect(rect: LayoutRect, limits: LayoutLimits = ADDON_LAYOUT_LIMITS): LayoutRect {
  const colSpan = Math.min(12, Math.max(limits.minColSpan, Math.round(rect.colSpan)))
  const col = Math.min(13 - colSpan, Math.max(1, Math.round(rect.col)))
  const top = Math.max(0, snapToRow(rect.top))
  const height = Math.max(limits.minHeight, snapRowSpan(rect.height, limits.minRowSpan))
  return { col, colSpan, top, height }
}

export function rectToStyle(rect: LayoutRect): CSSProperties {
  return {
    position: 'absolute',
    boxSizing: 'border-box',
    left: `${((rect.col - 1) / 12) * 100}%`,
    width: `${(rect.colSpan / 12) * 100}%`,
    top: `${rect.top}px`,
    height: `${rect.height}px`,
  }
}

/** Lowest pixel edge of any block — used so live header/footer do not keep empty designer canvas. */
export function documentContentHeight(
  document: WebsiteDocumentV1,
  breakpoint: WebsiteBreakpoint,
): number {
  let bottom = 0
  for (const block of document.blocks) {
    const rect = resolveLayoutRect(block.layout, breakpoint)
    bottom = Math.max(bottom, rect.top + rect.height)
  }
  return bottom
}

export function pointerToRect(
  start: LayoutRect,
  deltaX: number,
  deltaY: number,
  canvasWidth: number,
  handle: ResizeHandle | 'move',
  limits: LayoutLimits = ADDON_LAYOUT_LIMITS,
): LayoutRect {
  const colWidth = canvasWidth / 12
  const minWidth = colWidth * limits.minColSpan
  const startLeft = (start.col - 1) * colWidth
  const startWidth = start.colSpan * colWidth
  let left = startLeft
  let top = start.top
  let width = startWidth
  let height = start.height

  if (handle === 'move') {
    left = startLeft + deltaX
    top = start.top + deltaY
  } else {
    if (handle.includes('w')) left = startLeft + deltaX
    if (handle.includes('e')) width = startWidth + deltaX
    if (handle.includes('w')) width = startWidth - deltaX
    if (handle.includes('n')) top = start.top + deltaY
    if (handle.includes('s')) height = start.height + deltaY
    if (handle.includes('n')) height = start.height - deltaY
  }

  width = Math.max(minWidth, width)
  height = Math.max(limits.minHeight, height)
  const col = Math.round(left / colWidth) + 1
  const colSpan = Math.round(width / colWidth)
  return clampRect({ col, colSpan, top, height }, limits)
}

const MIN_PINCH_SPAN = 24

export type PinchSpans = {
  spanX: number
  spanY: number
  distance: number
}

export function pinchSpansFromPoints(
  a: { x: number; y: number },
  b: { x: number; y: number },
): PinchSpans {
  const spanX = Math.abs(a.x - b.x)
  const spanY = Math.abs(a.y - b.y)
  return { spanX, spanY, distance: Math.hypot(spanX, spanY) }
}

/** Map two-finger spread to width/height scale (axis-aware; tiny spans use overall distance). */
export function pinchScaleFromSpans(start: PinchSpans, current: PinchSpans): { scaleX: number; scaleY: number } {
  const distScale = start.distance > MIN_PINCH_SPAN ? current.distance / start.distance : 1
  const scaleX = start.spanX > MIN_PINCH_SPAN ? current.spanX / start.spanX : distScale
  const scaleY = start.spanY > MIN_PINCH_SPAN ? current.spanY / start.spanY : distScale
  return {
    scaleX: Math.min(8, Math.max(0.2, Number.isFinite(scaleX) ? scaleX : 1)),
    scaleY: Math.min(8, Math.max(0.2, Number.isFinite(scaleY) ? scaleY : 1)),
  }
}

/** Two-finger resize — scale from the element's center, then snap to the 12-col / row grid. */
export function pinchToRect(
  start: LayoutRect,
  scaleX: number,
  scaleY: number,
  canvasWidth: number,
  limits: LayoutLimits = ADDON_LAYOUT_LIMITS,
): LayoutRect {
  const colWidth = canvasWidth / 12
  const minWidth = colWidth * limits.minColSpan
  const startLeft = (start.col - 1) * colWidth
  const startWidth = start.colSpan * colWidth
  const width = Math.max(minWidth, startWidth * scaleX)
  const height = Math.max(limits.minHeight, start.height * scaleY)
  const left = startLeft + startWidth / 2 - width / 2
  const top = start.top + start.height / 2 - height / 2
  const col = Math.round(left / colWidth) + 1
  const colSpan = Math.round(width / colWidth)
  return clampRect({ col, colSpan, top, height }, limits)
}

export type ResizeHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'
export const RESIZE_HANDLES: ResizeHandle[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']

export function resizeHandleClassName(handle: ResizeHandle, kind: 'block' | 'addon' = 'block'): string {
  const edgeHover = kind === 'addon' ? 'hover:bg-accent/40' : 'hover:bg-primary/40'
  const cornerHover = kind === 'addon' ? 'hover:bg-accent/70' : 'hover:bg-primary/70'
  const hover = handle.length === 1 ? edgeHover : cornerHover
  const base = `pointer-events-auto absolute z-[30] box-border min-w-0 border-0 bg-transparent p-0 ${hover}`
  if (handle === 'n') return `${base} left-0 right-0 top-0 h-4 w-auto cursor-ns-resize`
  if (handle === 's') return `${base} bottom-0 left-0 right-0 h-4 w-auto cursor-ns-resize`
  if (handle === 'e') return `${base} bottom-0 right-0 top-0 h-auto w-4 cursor-ew-resize`
  if (handle === 'w') return `${base} bottom-0 left-0 top-0 h-auto w-4 cursor-ew-resize`
  if (handle === 'ne') return `${base} right-0 top-0 h-5 w-5 cursor-nesw-resize rounded-bl`
  if (handle === 'nw') return `${base} left-0 top-0 h-5 w-5 cursor-nwse-resize rounded-br`
  if (handle === 'se') return `${base} bottom-0 right-0 h-5 w-5 cursor-nwse-resize rounded-tl`
  return `${base} bottom-0 left-0 h-5 w-5 cursor-nesw-resize rounded-tr`
}
