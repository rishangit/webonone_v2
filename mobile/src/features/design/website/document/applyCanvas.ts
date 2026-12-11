import { updateBlockById } from '@/features/design/website/document/blockTree'
import { resolveLayoutRect } from '@/features/design/website/document/layout'
import type {
  LayoutByBreakpoint,
  WebsiteBlock,
  WebsiteBreakpoint,
  WebsiteDocumentV1,
} from '@/features/design/website/types'

const FLOW_BREAKPOINTS = ['sm', 'md', '2xl'] as const satisfies readonly WebsiteBreakpoint[]

function parentBlockId(blocks: WebsiteBlock[], blockId: string, parentId: string | null): string | null | undefined {
  for (const block of blocks) {
    if (block.id === blockId) return parentId
    const nested = parentBlockId(block.children ?? [], blockId, block.id)
    if (nested !== undefined) return nested
  }
  return undefined
}

/** Grow a block so children stay inside it. Never shrinks a size the user already set. */
function growBlock(document: WebsiteDocumentV1, blockId: string): WebsiteDocumentV1 {
  return updateBlockById(document, blockId, (block) => {
    const layout: LayoutByBreakpoint = { ...block.layout }
    for (const breakpoint of FLOW_BREAKPOINTS) {
      const current = resolveLayoutRect(layout, breakpoint)
      const items = [...block.addons, ...(block.children ?? [])]
      if (items.length === 0) continue
      let bottom = current.height
      let right = current.colSpan
      for (const item of items) {
        const rect = resolveLayoutRect(item.layout, breakpoint)
        bottom = Math.max(bottom, rect.top + rect.height)
        right = Math.max(right, rect.col + rect.colSpan - 1)
      }
      layout[breakpoint] = { ...current, colSpan: Math.max(current.colSpan, right), height: bottom }
    }
    return { ...block, layout }
  })
}

/** Grow a block and each ancestor so nested layouts are not clipped after moves/resizes. */
export function growBlockChain(document: WebsiteDocumentV1, blockId: string): WebsiteDocumentV1 {
  let next = growBlock(document, blockId)
  let parent = parentBlockId(next.blocks, blockId, null)
  while (parent) {
    next = growBlock(next, parent)
    parent = parentBlockId(next.blocks, parent, null)
  }
  return next
}