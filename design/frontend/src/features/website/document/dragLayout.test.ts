import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { emptyLayoutByBreakpoint, emptyWebsiteDocument } from '../types'
import { addBlock, updateBlockById } from './blockTree'
import { resolveLayoutRect } from './layout'
import { applyPageBlockCanvasMove, shiftNestedContentLayouts } from './dragLayout'

function blockWith(
  id: string,
  layout: ReturnType<typeof emptyLayoutByBreakpoint>,
  extras?: {
    groupName?: string
    addons?: { id: string; layout: ReturnType<typeof emptyLayoutByBreakpoint> }[]
    children?: { id: string; layout: ReturnType<typeof emptyLayoutByBreakpoint>; groupName?: string }[]
  },
) {
  return {
    id,
    zIndex: 0,
    groupName: extras?.groupName,
    layout,
    addons:
      extras?.addons?.map((addon) => ({
        id: addon.id,
        type: 'text' as const,
        zIndex: 0,
        layout: addon.layout,
        props: { content: 'x' },
      })) ?? [],
    children:
      extras?.children?.map((child) => ({
        id: child.id,
        zIndex: 0,
        groupName: child.groupName,
        layout: child.layout,
        addons: [],
        children: [],
      })) ?? [],
  }
}

describe('dragLayout', () => {
  it('shifts nested blocks and addons by a delta when content uses a flattened grid', () => {
    const parent = blockWith('parent', emptyLayoutByBreakpoint({ col: 1, colSpan: 12, top: 0, height: 200 }), {
      addons: [
        {
          id: 'a1',
          layout: emptyLayoutByBreakpoint({ col: 1, colSpan: 4, top: 16, height: 40 }),
        },
      ],
      children: [
        {
          id: 'child',
          layout: emptyLayoutByBreakpoint({ col: 5, colSpan: 4, top: 32, height: 80 }),
        },
      ],
    })

    const shifted = shiftNestedContentLayouts(parent, '2xl', { col: 2, top: 24 })
    const addonRect = resolveLayoutRect(shifted.addons[0]!.layout, '2xl')
    const childRect = resolveLayoutRect(shifted.children[0]!.layout, '2xl')

    assert.equal(addonRect.col, 3)
    assert.equal(addonRect.top, 40)
    assert.equal(childRect.col, 7)
    assert.equal(childRect.top, 56)
  })

  it('moves preset group siblings together on the canvas', () => {
    let document = emptyWebsiteDocument()
    document = addBlock(document)
    const sectionId = document.blocks[0]!.id
    const left = blockWith('left', emptyLayoutByBreakpoint({ col: 1, colSpan: 6, top: 0, height: 160 }), {
      groupName: 'footer-card',
    })
    const right = blockWith('right', emptyLayoutByBreakpoint({ col: 7, colSpan: 5, top: 0, height: 160 }), {
      groupName: 'footer-card',
    })
    document = updateBlockById(document, sectionId, (section) => ({
      ...section,
      children: [left, right],
    }))

    const start = resolveLayoutRect(left.layout, '2xl')
    const next = { ...start, top: 48, col: 2 }
    const moved = applyPageBlockCanvasMove(
      document,
      left.id,
      '2xl',
      start,
      next,
      { minColSpan: 1, minHeight: 80, minRowSpan: 3 },
      true,
    )

    const movedLeft = moved.blocks[0]!.children!.find((block) => block.id === left.id)!
    const movedRight = moved.blocks[0]!.children!.find((block) => block.id === right.id)!
    assert.equal(resolveLayoutRect(movedLeft.layout, '2xl').top, 48)
    assert.equal(resolveLayoutRect(movedLeft.layout, '2xl').col, 2)
    assert.equal(resolveLayoutRect(movedRight.layout, '2xl').top, 48)
    assert.equal(resolveLayoutRect(movedRight.layout, '2xl').col, 8)
    assert.equal(resolveLayoutRect(movedRight.layout, '2xl').colSpan, 5)
  })
})