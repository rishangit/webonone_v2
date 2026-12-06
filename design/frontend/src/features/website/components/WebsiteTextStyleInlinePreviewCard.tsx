import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { EditableSectionCard } from '@webonone/ui-kit'
import type { WebsiteBreakpoint } from '../types'
import { WebsiteBreakpointSegmentedSwitch } from './WebsiteBreakpointSegmentedSwitch'

export const websiteTextStylePreviewCanvasClassName =
  'flex min-h-[140px] items-center justify-center rounded-md border border-[hsl(var(--glass-border))] bg-background p-6'

type WebsiteTextStyleBreakpointPlacement = 'belowTitle' | 'titleTrailing'

/** Preview card: optional breakpoint control; sample text inside the canvas only. */
export function WebsiteTextStyleInlinePreviewCard({
  previewBreakpoint,
  onPreviewBreakpointChange,
  breakpointPlacement = 'belowTitle',
  title,
  description,
  canEdit,
  onEdit,
  children,
}: {
  previewBreakpoint: WebsiteBreakpoint
  onPreviewBreakpointChange?: (breakpoint: WebsiteBreakpoint) => void
  /** Detail preview tab: switch on the same row as the section title, right-aligned. */
  breakpointPlacement?: WebsiteTextStyleBreakpointPlacement
  title: string
  description?: string
  canEdit?: boolean
  onEdit?: () => void
  children: ReactNode
}) {
  const { t } = useTranslation('website')
  const breakpointSwitch = onPreviewBreakpointChange ? (
    <div
      className={
        breakpointPlacement === 'titleTrailing'
          ? 'min-w-0 max-w-full self-center overflow-x-auto pb-0.5'
          : 'min-w-0 max-w-full overflow-x-auto pb-0.5'
      }
    >
      <WebsiteBreakpointSegmentedSwitch value={previewBreakpoint} onChange={onPreviewBreakpointChange} />
    </div>
  ) : null

  return (
    <EditableSectionCard
      title={title}
      description={description}
      canEdit={Boolean(canEdit && onEdit)}
      onEdit={onEdit}
      headerTrailing={breakpointPlacement === 'titleTrailing' ? breakpointSwitch : undefined}
    >
      {breakpointPlacement === 'belowTitle' && breakpointSwitch ? (
        <div className="mb-3 flex flex-col gap-2">
          <span className="text-xs font-medium text-label">{t('breakpoint')}</span>
          {breakpointSwitch}
        </div>
      ) : null}
      <div className={websiteTextStylePreviewCanvasClassName}>{children}</div>
    </EditableSectionCard>
  )
}