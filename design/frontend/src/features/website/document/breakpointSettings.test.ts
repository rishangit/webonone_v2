import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { emptyLayoutByBreakpoint, emptyWebsiteDocument } from '../types'
import {
  applyBreakpointSettingsToAddon,
  applyBreakpointSettingsToBlock,
  applyDesignerSelectionToBreakpoints,
} from './breakpointSettings'
import { resolveLayoutRect } from './layout'
import { addBlock } from './blockTree'

describe('applyBreakpointSettingsToBlock', () => {
  it('copies resolved layout from source breakpoint to targets', () => {
    const block = {
      id: 'b1',
      zIndex: 0,
      layout: {
        ...emptyLayoutByBreakpoint({ col: 1, colSpan: 12, top: 0, height: 200 }),
        md: { col: 2, colSpan: 8, top: 16, height: 120 },
      },
      addons: [],
      children: [],
    }
    const next = applyBreakpointSettingsToBlock(block, 'md', ['sm', 'lg'])
    assert.deepEqual(resolveLayoutRect(next.layout, 'sm'), resolveLayoutRect(block.layout, 'md'))
    assert.deepEqual(resolveLayoutRect(next.layout, 'lg'), resolveLayoutRect(block.layout, 'md'))
    assert.deepEqual(resolveLayoutRect(next.layout, 'md'), resolveLayoutRect(block.layout, 'md'))
  })
})

describe('applyBreakpointSettingsToAddon', () => {
  it('copies image media and layout to selected breakpoints', () => {
    const media = { fileId: 'f1', url: 'https://example.com/a.jpg' }
    const addon = {
      id: 'a1',
      type: 'image' as const,
      zIndex: 0,
      layout: {
        ...emptyLayoutByBreakpoint({ col: 1, colSpan: 6, top: 0, height: 80 }),
        xl: { col: 3, colSpan: 4, top: 8, height: 96 },
      },
      props: { mediaByBreakpoint: { xl: media }, fit: 'cover' as const, heightMode: 'auto' as const },
    }
    const next = applyBreakpointSettingsToAddon(addon, 'xl', ['sm', 'md'])
    assert.equal(next.props.mediaByBreakpoint.sm?.fileId, 'f1')
    assert.equal(next.props.mediaByBreakpoint.md?.fileId, 'f1')
    assert.deepEqual(resolveLayoutRect(next.layout, 'sm'), resolveLayoutRect(addon.layout, 'xl'))
  })
})

describe('applyDesignerSelectionToBreakpoints', () => {
  it('updates a page block in the document', () => {
    const base = addBlock(emptyWebsiteDocument(), null)
    const blockId = base.blocks[0]!.id
    const patched = applyDesignerSelectionToBreakpoints(
      {
        ...base,
        blocks: base.blocks.map((block) =>
          block.id === blockId
            ? {
                ...block,
                layout: {
                  ...block.layout,
                  lg: { col: 4, colSpan: 4, top: 24, height: 96 },
                },
              }
            : block,
        ),
      },
      { kind: 'block', blockId },
      'lg',
      ['sm'],
    )
    const block = patched.blocks[0]!
    const fromLg = resolveLayoutRect(block.layout, 'lg')
    const onSm = resolveLayoutRect(block.layout, 'sm')
    assert.equal(onSm.col, fromLg.col)
    assert.equal(onSm.colSpan, fromLg.colSpan)
    assert.equal(onSm.top, fromLg.top)
    assert.equal(onSm.height, fromLg.height)
  })
})