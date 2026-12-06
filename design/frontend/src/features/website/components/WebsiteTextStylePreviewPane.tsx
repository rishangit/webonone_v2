import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@webonone/ui-kit'
import type { WebsiteBreakpoint } from '../types'
import { WebsiteBreakpointSegmentedSwitch } from './WebsiteBreakpointSegmentedSwitch'

/** Live text preview + breakpoint switch (matches website designer toolbar control). */
export function WebsiteTextStylePreviewPane({
  previewBreakpoint,
  onPreviewBreakpointChange,
  children,
  className,
}: {
  previewBreakpoint: WebsiteBreakpoint
  onPreviewBreakpointChange?: (breakpoint: WebsiteBreakpoint) => void
  children: ReactNode
  className?: string
}) {
  const { t } = useTranslation('website')
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {onPreviewBreakpointChange ? (
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-label">{t('breakpoint')}</span>
          <div className="w-full min-w-0 overflow-x-auto pb-0.5">
            <WebsiteBreakpointSegmentedSwitch
              value={previewBreakpoint}
              onChange={onPreviewBreakpointChange}
            />
          </div>
        </div>
      ) : null}
      {children}
    </div>
  )
}