import { useTranslation } from 'react-i18next'
import { SegmentedSwitch, SegmentedSwitchItem, cn } from '@webonone/ui-kit'
import { WEBSITE_BREAKPOINTS, type WebsiteBreakpoint } from '../types'

export function WebsiteBreakpointSegmentedSwitch({
  value,
  onChange,
  size = 'sm',
  className,
  itemClassName,
  'aria-label': ariaLabel,
}: {
  value: WebsiteBreakpoint
  onChange: (value: WebsiteBreakpoint) => void
  size?: 'default' | 'sm'
  className?: string
  itemClassName?: string
  'aria-label'?: string
}) {
  const { t } = useTranslation('website')
  return (
    <SegmentedSwitch
      value={value}
      onValueChange={(next) => onChange(next as WebsiteBreakpoint)}
      size={size}
      className={cn('shrink-0', className)}
      aria-label={ariaLabel ?? t('breakpoint')}
    >
      {WEBSITE_BREAKPOINTS.map((item) => (
        <SegmentedSwitchItem
          key={item}
          value={item}
          className={cn('flex-none px-2.5 text-xs', itemClassName)}
        >
          {item}
        </SegmentedSwitchItem>
      ))}
    </SegmentedSwitch>
  )
}