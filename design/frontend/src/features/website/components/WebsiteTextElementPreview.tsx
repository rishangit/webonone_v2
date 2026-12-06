import type { CSSProperties } from 'react'
import type { ElementVisualStyle, WebsiteElementCustomization } from '../utils/websiteElementCustomization'
import { themeFontFamilyStyle } from '../utils/themeFontPreview'
import { WebsiteElementCustomizationPreview } from './WebsiteElementCustomizationPreview'
import { WebsitePreviewFontLinks } from './WebsitePreviewFontLinks'

type WebsiteTextElementPreviewProps = {
  scopeId: string
  customization: WebsiteElementCustomization
  defaultHtml: string
  visual: ElementVisualStyle
  baseStyle: CSSProperties
  previewSample: string
  /** Bust preview cache when basic settings change (font, color, size, breakpoint, etc.). */
  remountKey: string
  fontStylesheetUrl?: string | null
  fontFamily?: string
}

export function WebsiteTextElementPreview({
  scopeId,
  customization,
  defaultHtml,
  visual,
  baseStyle,
  previewSample,
  remountKey,
  fontStylesheetUrl,
  fontFamily,
}: WebsiteTextElementPreviewProps) {
  const fallbackStyle = {
    ...baseStyle,
    ...themeFontFamilyStyle(fontFamily),
  }

  return (
    <>
      <WebsitePreviewFontLinks urls={[fontStylesheetUrl]} />
      <WebsiteElementCustomizationPreview
        key={remountKey}
        scopeId={scopeId}
        kind="text"
        customization={customization}
        placeholders={{ content: previewSample }}
        defaultHtml={defaultHtml}
        visual={visual}
        baseStyle={baseStyle}
        className="min-h-[2rem] whitespace-pre-wrap"
        fallback={
          <p className="truncate" style={fallbackStyle}>
            {previewSample}
          </p>
        }
      />
    </>
  )
}