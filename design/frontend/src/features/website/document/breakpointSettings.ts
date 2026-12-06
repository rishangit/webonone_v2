import { resolveMenuSettings, updateMenuBreakpointSettings } from '../addons/menu/menuItemUtils'
import type { MediaRef } from '../types'
import {
  WEBSITE_BREAKPOINTS,
  type DesignerSelection,
  type LayoutByBreakpoint,
  type WebsiteAddon,
  type WebsiteBlock,
  type WebsiteBreakpoint,
  type WebsiteDocumentV1,
} from '../types'
import { updateAddon, updateBlockById, findBlock } from './blockTree'
import {
  ADDON_LAYOUT_LIMITS,
  CONTENT_BLOCK_LAYOUT_LIMITS,
  resolveLayoutRect,
  writeLayoutRect,
  type LayoutLimits,
} from './layout'
import {
  findBlockInTree,
  findSliderHostContext,
  resolveSliderDisplaySettings,
  updateSliderDisplaySettings,
  updateTemplateAddon,
  updateTemplateBlock,
} from './slider'

function uniqueTargets(
  source: WebsiteBreakpoint,
  targets: WebsiteBreakpoint[],
): WebsiteBreakpoint[] {
  const seen = new Set<WebsiteBreakpoint>()
  const next: WebsiteBreakpoint[] = []
  for (const bp of targets) {
    if (bp === source || seen.has(bp)) continue
    seen.add(bp)
    next.push(bp)
  }
  return next
}

function copyLayoutToBreakpoints(
  layout: LayoutByBreakpoint,
  source: WebsiteBreakpoint,
  targets: WebsiteBreakpoint[],
  limits: LayoutLimits,
): LayoutByBreakpoint {
  const rect = resolveLayoutRect(layout, source)
  let next = layout
  for (const bp of targets) {
    next = writeLayoutRect(next, bp, rect, limits)
  }
  return next
}

function resolveImageMediaAtBreakpoint(
  mediaByBreakpoint: Partial<Record<WebsiteBreakpoint, MediaRef>>,
  breakpoint: WebsiteBreakpoint,
): MediaRef | undefined {
  return (
    mediaByBreakpoint[breakpoint] ??
    mediaByBreakpoint['2xl'] ??
    mediaByBreakpoint.xl ??
    mediaByBreakpoint.lg ??
    mediaByBreakpoint.md ??
    mediaByBreakpoint.sm
  )
}

export function applyBreakpointSettingsToBlock(
  block: WebsiteBlock,
  source: WebsiteBreakpoint,
  targets: WebsiteBreakpoint[],
): WebsiteBlock {
  const filtered = uniqueTargets(source, targets)
  if (filtered.length === 0) return block
  return {
    ...block,
    layout: copyLayoutToBreakpoints(block.layout, source, filtered, CONTENT_BLOCK_LAYOUT_LIMITS),
  }
}

export function applyBreakpointSettingsToAddon(
  addon: WebsiteAddon,
  source: WebsiteBreakpoint,
  targets: WebsiteBreakpoint[],
): WebsiteAddon {
  const filtered = uniqueTargets(source, targets)
  if (filtered.length === 0) return addon

  let next: WebsiteAddon = {
    ...addon,
    layout: copyLayoutToBreakpoints(addon.layout, source, filtered, ADDON_LAYOUT_LIMITS),
  }

  if (next.type === 'image') {
    const media = resolveImageMediaAtBreakpoint(next.props.mediaByBreakpoint, source)
    if (media) {
      const mediaByBreakpoint = { ...next.props.mediaByBreakpoint }
      for (const bp of filtered) {
        mediaByBreakpoint[bp] = media
      }
      next = { ...next, props: { ...next.props, mediaByBreakpoint } }
    }
  }

  if (next.type === 'menu') {
    let props = next.props
    const snapshot = resolveMenuSettings(props, source)
    for (const bp of filtered) {
      props = updateMenuBreakpointSettings(props, bp, snapshot)
    }
    next = { ...next, props }
  }

  if (next.type === 'slider') {
    let props = next.props
    const snapshot = resolveSliderDisplaySettings(props, source)
    for (const bp of filtered) {
      props = updateSliderDisplaySettings(props, bp, snapshot)
    }
    next = { ...next, props }
  }

  return next
}

export function applyDesignerSelectionToBreakpoints(
  document: WebsiteDocumentV1,
  selection: Exclude<DesignerSelection, { kind: 'container' }>,
  source: WebsiteBreakpoint,
  targets: WebsiteBreakpoint[],
): WebsiteDocumentV1 {
  const filtered = uniqueTargets(source, targets)
  if (filtered.length === 0) return document

  if (selection.kind === 'block') {
    return updateBlockById(document, selection.blockId, (block) =>
      applyBreakpointSettingsToBlock(block, source, filtered),
    )
  }

  if (selection.kind === 'addon') {
    const host = findBlock(document, selection.blockId)
    const addon = host?.addons.find((item) => item.id === selection.addonId)
    if (!addon) return document
    return updateAddon(
      document,
      selection.blockId,
      applyBreakpointSettingsToAddon(addon, source, filtered),
    )
  }

  if (selection.kind === 'templateBlock') {
    return updateTemplateBlock(
      document,
      selection.hostBlockId,
      selection.sliderAddonId,
      selection.templateBlockId,
      (block) => applyBreakpointSettingsToBlock(block, source, filtered),
    )
  }

  const ctx = findSliderHostContext(document, selection.hostBlockId, selection.sliderAddonId)
  if (!ctx) return document
  const templateBlock = findBlockInTree(ctx.slideTemplate, selection.templateBlockId)
  const addon = templateBlock?.addons.find((item) => item.id === selection.templateAddonId)
  if (!addon) return document
  return updateTemplateAddon(
    document,
    selection.hostBlockId,
    selection.sliderAddonId,
    selection.templateBlockId,
    applyBreakpointSettingsToAddon(addon, source, filtered),
  )
}

export function breakpointOptions(): WebsiteBreakpoint[] {
  return [...WEBSITE_BREAKPOINTS]
}