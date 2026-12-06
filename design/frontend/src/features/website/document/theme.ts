import type { CSSProperties } from 'react'
import { collectMenuTextStyleIds } from '../addons/menu/menuItemUtils'
import type {
  WebsiteAddon,
  WebsiteBlock,
  WebsiteBreakpoint,
  WebsiteButtonStyle,
  WebsiteDocumentV1,
  WebsiteTextStyle,
  WebsiteTheme,
} from '../types'
import { stylePaletteId, themeSlotValue } from '../utils/websitePalette'

function styleColor(
  theme: WebsiteTheme | null,
  paletteId: string | null | undefined,
  index: number | null | undefined,
  fallback: string,
): string {
  if (!theme || index == null) return fallback
  return themeSlotValue(theme, stylePaletteId(theme, paletteId), index, fallback)
}

function textStyleFontPaletteId(style: WebsiteTextStyle): string | null | undefined {
  return style.fontColorPaletteId ?? style.colorPaletteId
}

export function fallbackTextSize(sizeByBreakpoint?: WebsiteTextStyle['sizeByBreakpoint']): number {
  return (
    sizeByBreakpoint?.md ??
    sizeByBreakpoint?.lg ??
    sizeByBreakpoint?.sm ??
    sizeByBreakpoint?.xl ??
    sizeByBreakpoint?.['2xl'] ??
    16
  )
}

export type TextSizeSource = Pick<WebsiteTextStyle, 'size'> & {
  sizeByBreakpoint?: WebsiteTextStyle['sizeByBreakpoint']
}

export function resolveFontSize(style: TextSizeSource | undefined, breakpoint?: WebsiteBreakpoint): number {
  if (!style) return 16
  if (breakpoint != null && style.sizeByBreakpoint?.[breakpoint] != null) {
    return style.sizeByBreakpoint[breakpoint] as number
  }
  return style.size ?? 16
}

export function textStyleSnapshot(
  theme: WebsiteTheme | null,
  style: WebsiteTextStyle | undefined,
  breakpoint?: WebsiteBreakpoint,
) {
  const font = theme?.fonts.find((item) => item.id === style?.fontId)
  return {
    fontFamily: font?.family ?? 'inherit',
    googleFontUrl: font?.googleFontUrl || undefined,
    size: resolveFontSize(style, breakpoint),
    color:
      style?.colorIndex == null
        ? 'transparent'
        : styleColor(
            theme,
            textStyleFontPaletteId(style),
            style.colorIndex,
            theme?.bodyTextColor ?? '#111827',
          ),
  }
}

export function textStyleAtIndex(
  theme: WebsiteTheme | null | undefined,
  index: number | null | undefined,
  styleId?: string | null,
): WebsiteTextStyle | undefined {
  return styleAtIndex(theme?.textStyles, index, styleId)
}

export function buttonStyleAtIndex(
  theme: WebsiteTheme | null | undefined,
  index: number | null | undefined,
  styleId?: string | null,
): WebsiteButtonStyle | undefined {
  return styleAtIndex(theme?.buttonStyles, index, styleId)
}

function styleAtIndex<T extends { id: string }>(
  styles: T[] | undefined,
  index: number | null | undefined,
  styleId?: string | null,
): T | undefined {
  const list = styles ?? []
  if (index != null && Number.isInteger(index) && index >= 0 && index < list.length) {
    return list[index]
  }
  if (!styleId) return undefined
  return list.find((item) => item.id === styleId)
}

export function resolveTextStyle(
  theme: WebsiteTheme | null,
  style: WebsiteTextStyle | undefined,
  breakpoint?: WebsiteBreakpoint,
) {
  return textStyleSnapshot(theme, style, breakpoint)
}

/** Tight label metrics for website button addons — optical vertical centering. */
export function buttonLabelTypography(): CSSProperties {
  return {
    lineHeight: 1,
    textBoxTrim: 'cap alphabetic',
    textBoxEdge: 'cap alphabetic',
  } as unknown as CSSProperties
}

function buttonColorPaletteId(
  style: WebsiteButtonStyle,
  role: 'background' | 'text' | 'border',
  labelStyle?: WebsiteTextStyle,
): string | null | undefined {
  if (role === 'background') return style.backgroundColorPaletteId ?? style.colorPaletteId
  if (role === 'border') return style.borderColorPaletteId ?? style.colorPaletteId
  return (
    style.textColorPaletteId ??
    labelStyle?.fontColorPaletteId ??
    labelStyle?.colorPaletteId ??
    style.colorPaletteId
  )
}

export function resolveButtonStyle(theme: WebsiteTheme | null, style: WebsiteButtonStyle | undefined) {
  const labelStyle = theme?.textStyles.find((item) => item.id === style?.textStyleId)
  const labelSnap = textStyleSnapshot(theme, labelStyle)
  const labelTextColor =
    (labelStyle?.colorIndex ?? style?.textColorIndex) == null
      ? 'transparent'
      : styleColor(
          theme,
          style ? buttonColorPaletteId(style, 'text', labelStyle) : null,
          labelStyle?.colorIndex ?? style?.textColorIndex ?? null,
          '#ffffff',
        )
  return {
    ...buttonLabelTypography(),
    background:
      style?.backgroundColorIndex == null
        ? 'transparent'
        : styleColor(
            theme,
            buttonColorPaletteId(style, 'background'),
            style.backgroundColorIndex,
            '#111827',
          ),
    textColor: labelTextColor,
    borderColor:
      style?.borderColorIndex == null
        ? 'transparent'
        : styleColor(theme, buttonColorPaletteId(style, 'border'), style.borderColorIndex, 'transparent'),
    borderWidth: style?.borderWidth ?? 0,
    radius: style?.radius ?? 6,
    fontFamily: labelSnap.fontFamily,
    googleFontUrl: labelSnap.googleFontUrl,
    fontSize: labelSnap.size,
  }
}

function snapshotBlock(block: WebsiteBlock, theme: WebsiteTheme | null): WebsiteBlock {
  return {
    ...block,
    addons: block.addons.map((addon) => snapshotAddon(addon, theme)),
    children: (block.children ?? []).map((child) => snapshotBlock(child, theme)),
  }
}

export function snapshotDocument(document: WebsiteDocumentV1, theme: WebsiteTheme | null): WebsiteDocumentV1 {
  return {
    ...document,
    blocks: document.blocks.map((block) => snapshotBlock(block, theme)),
  }
}

function snapshotAddon(addon: WebsiteAddon, theme: WebsiteTheme | null): WebsiteAddon {
  if (addon.type === 'text') {
    const style = textStyleAtIndex(theme, addon.props.textStyleIndex, addon.props.textStyleId)
    const styles = theme?.textStyles ?? []
    const resolvedIndex = style ? styles.findIndex((item) => item.id === style.id) : -1
    const textProps = { ...addon.props }
    delete textProps.fontSizeByBreakpoint
    return {
      ...addon,
      props: {
        ...textProps,
        textStyleId: style?.id ?? addon.props.textStyleId,
        textStyleIndex: resolvedIndex >= 0 ? resolvedIndex : (addon.props.textStyleIndex ?? null),
        snapshot: textStyleSnapshot(theme, style),
      },
    }
  }
  if (addon.type === 'button') {
    const button = buttonStyleAtIndex(theme, addon.props.buttonStyleIndex, addon.props.buttonStyleId)
    const styles = theme?.buttonStyles ?? []
    const resolvedIndex = button ? styles.findIndex((item) => item.id === button.id) : -1
    const snap = resolveButtonStyle(theme, button)
    return {
      ...addon,
      props: {
        ...addon.props,
        buttonStyleId: button?.id ?? addon.props.buttonStyleId,
        buttonStyleIndex: resolvedIndex >= 0 ? resolvedIndex : (addon.props.buttonStyleIndex ?? null),
        snapshot: {
          background: snap.background,
          textColor: snap.textColor,
          borderColor: snap.borderColor,
          borderWidth: snap.borderWidth,
          radius: snap.radius,
          fontFamily: snap.fontFamily,
          googleFontUrl: snap.googleFontUrl,
          fontSize: snap.fontSize,
        },
      },
    }
  }
  return addon
}

function collectBlockGoogleFontUrls(
  block: WebsiteBlock,
  theme: WebsiteTheme | null,
  urls: Set<string>,
): void {
  for (const addon of block.addons) {
    if (addon.type === 'text' && addon.props.snapshot.googleFontUrl) {
      urls.add(addon.props.snapshot.googleFontUrl)
    }
    if (addon.type === 'button' && addon.props.snapshot.googleFontUrl) {
      urls.add(addon.props.snapshot.googleFontUrl)
    }
    if (addon.type === 'menu') {
      for (const textStyleId of collectMenuTextStyleIds(addon.props.items)) {
        const style = theme?.textStyles.find((item) => item.id === textStyleId)
        const snap = textStyleSnapshot(theme, style)
        if (snap.googleFontUrl) urls.add(snap.googleFontUrl)
      }
    }
  }
  for (const child of block.children ?? []) {
    collectBlockGoogleFontUrls(child, theme, urls)
  }
}

export function collectGoogleFontUrls(theme: WebsiteTheme | null, document?: WebsiteDocumentV1): string[] {
  const urls = new Set<string>()
  for (const font of theme?.fonts ?? []) {
    if (font.googleFontUrl) urls.add(font.googleFontUrl)
  }
  for (const block of document?.blocks ?? []) {
    collectBlockGoogleFontUrls(block, theme, urls)
  }
  return [...urls]
}
