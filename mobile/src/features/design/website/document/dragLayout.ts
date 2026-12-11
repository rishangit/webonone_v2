import { findBlock, findBlockPath, updateBlockById } from '@/features/design/website/document/blockTree'
import { findBlockPathInTree } from '@/features/design/website/document/contentTreeModel'
import {
  ADDON_LAYOUT_LIMITS,
  clampRect,
  CONTENT_BLOCK_LAYOUT_LIMITS,
  resolveLayoutRect,
  writeLayoutRect,
  type LayoutLimits,
} from '@/features/design/website/document/layout'
import { findSliderHostContext, updateTemplateBlock } from '@/features/design/website/document/slider'
import type { LayoutRect, WebsiteBlock, WebsiteBreakpoint, WebsiteDocumentV1 } from '@/features/design/website/types'

export function layoutMoveDelta(start: LayoutRect, next: LayoutRect): { col: number; top: number } {
  return {
    col: next.col - start.col,
    top: next.top - start.top,
  }
}

export function offsetLayoutAtBreakpoint(
  layout: WebsiteBlock['layout'],
  breakpoint: WebsiteBreakpoint,
  delta: { col: number; top: number },
  limits: LayoutLimits,
): WebsiteBlock['layout'] {
  if (delta.col === 0 && delta.top === 0) return layout
  const rect = resolveLayoutRect(layout, breakpoint)
  const next = clampRect(
    {
      col: rect.col + delta.col,
      colSpan: rect.colSpan,
      top: rect.top + delta.top,
      height: rect.height,
    },
    limits,
  )
  return writeLayoutRect(layout, breakpoint, next, limits)
}

/** Shift nested blocks and add-ons under a moved parent by the same grid delta. */
export function shiftNestedContentLayouts(
  block: WebsiteBlock,
  breakpoint: WebsiteBreakpoint,
  delta: { col: number; top: number },
): WebsiteBlock {
  if (delta.col === 0 && delta.top === 0) return block
  return {
    ...block,
    addons: block.addons.map((addon) => ({
      ...addon,
      layout: offsetLayoutAtBreakpoint(addon.layout, breakpoint, delta, ADDON_LAYOUT_LIMITS),
    })),
    children: (block.children ?? []).map((child) =>
      shiftNestedContentLayouts(
        {
          ...child,
          layout: offsetLayoutAtBreakpoint(child.layout, breakpoint, delta, CONTENT_BLOCK_LAYOUT_LIMITS),
        },
        breakpoint,
        delta,
      ),
    ),
  }
}

function siblingList(
  document: WebsiteDocumentV1,
  blockId: string,
): { siblings: WebsiteBlock[] } | null {
  const path = findBlockPath(document, blockId)
  if (path.length === 0) return null
  if (path.length === 1) return { siblings: document.blocks }
  const parentId = path.at(-2)!.id
  const parent = findBlock(document, parentId)
  if (!parent) return null
  return { siblings: parent.children ?? [] }
}

function offsetPageGroupSiblings(
  document: WebsiteDocumentV1,
  blockId: string,
  groupName: string,
  breakpoint: WebsiteBreakpoint,
  delta: { col: number; top: number },
  limits: LayoutLimits,
): WebsiteDocumentV1 {
  const ctx = siblingList(document, blockId)
  if (!ctx) return document
  let next = document
  for (const sibling of ctx.siblings) {
    if (sibling.id === blockId) continue
    if (sibling.groupName?.trim() !== groupName) continue
    next = updateBlockById(next, sibling.id, (item) => ({
      ...item,
      layout: offsetLayoutAtBreakpoint(item.layout, breakpoint, delta, limits),
    }))
  }
  return next
}

export function applyPageBlockCanvasMove(
  document: WebsiteDocumentV1,
  blockId: string,
  breakpoint: WebsiteBreakpoint,
  startRect: LayoutRect,
  nextRect: LayoutRect,
  limits: LayoutLimits,
  move: boolean,
): WebsiteDocumentV1 {
  const next = updateBlockById(document, blockId, (item) => ({
    ...item,
    layout: writeLayoutRect(item.layout, breakpoint, nextRect, limits),
  }))
  if (!move) return next
  const groupName = findBlock(next, blockId)?.groupName?.trim()
  if (!groupName) return next
  return offsetPageGroupSiblings(
    next,
    blockId,
    groupName,
    breakpoint,
    layoutMoveDelta(startRect, nextRect),
    limits,
  )
}

export function applyTemplateBlockCanvasMove(
  document: WebsiteDocumentV1,
  hostBlockId: string,
  sliderAddonId: string,
  templateBlockId: string,
  breakpoint: WebsiteBreakpoint,
  startRect: LayoutRect,
  nextRect: LayoutRect,
  limits: LayoutLimits,
  move: boolean,
): WebsiteDocumentV1 {
  let next = updateTemplateBlock(document, hostBlockId, sliderAddonId, templateBlockId, (item) => ({
    ...item,
    layout: writeLayoutRect(item.layout, breakpoint, nextRect, limits),
  }))

  if (!move) return next

  const ctx = findSliderHostContext(next, hostBlockId, sliderAddonId)
  if (!ctx) return next
  const path = findBlockPathInTree(ctx.slideTemplate, templateBlockId)
  const groupName = path.at(-1)?.groupName?.trim()
  const parent = path.length > 1 ? path.at(-2) : null
  if (!groupName || !parent) return next

  const delta = layoutMoveDelta(startRect, nextRect)
  for (const sibling of parent.children ?? []) {
    if (sibling.id === templateBlockId) continue
    if (sibling.groupName?.trim() !== groupName) continue
    next = updateTemplateBlock(next, hostBlockId, sliderAddonId, sibling.id, (item) => ({
      ...item,
      layout: offsetLayoutAtBreakpoint(item.layout, breakpoint, delta, limits),
    }))
  }
  return next
}