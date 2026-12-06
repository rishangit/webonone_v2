import { useTranslation } from 'react-i18next'
import { Eye, PencilLine, Plus, type LucideIcon } from 'lucide-react'
import {
  Button,
  SegmentedSwitch,
  SegmentedSwitchItem,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@webonone/ui-kit'
import type { DesignerMode, WebsiteBreakpoint } from '../types'
import { WebsiteBreakpointSegmentedSwitch } from './WebsiteBreakpointSegmentedSwitch'

type WebsiteDesignerToolbarProps = {
  mode: DesignerMode
  onModeChange: (mode: DesignerMode) => void
  breakpoint: WebsiteBreakpoint
  onBreakpointChange: (breakpoint: WebsiteBreakpoint) => void
  canManage: boolean
  onAddBlock: () => void
}

function DesignerModeSwitchItem({
  value,
  label,
  icon: Icon,
}: {
  value: DesignerMode
  label: string
  icon: LucideIcon
}) {
  return (
    <SegmentedSwitchItem value={value} className="px-2.5 has-[svg]:px-2.5" aria-label={label}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex items-center justify-center">
            <Icon className="h-4 w-4 shrink-0" aria-hidden />
          </span>
        </TooltipTrigger>
        <TooltipContent side="bottom">{label}</TooltipContent>
      </Tooltip>
    </SegmentedSwitchItem>
  )
}

export function WebsiteDesignerToolbar({
  mode,
  onModeChange,
  breakpoint,
  onBreakpointChange,
  canManage,
  onAddBlock,
}: WebsiteDesignerToolbarProps) {
  const { t } = useTranslation('website')

  return (
    <div className="glass-card z-40 shrink-0 border-b">
      <TooltipProvider delayDuration={300} skipDelayDuration={0}>
        <div
          role="toolbar"
          aria-label={t('designerToolbar')}
          className="flex w-full min-w-0 flex-nowrap items-center gap-2 overflow-x-auto px-2 py-2 scrollbar-themed sm:px-6"
        >
          <SegmentedSwitch
            value={mode}
            onValueChange={(value) => onModeChange(value as DesignerMode)}
            size="sm"
            className="shrink-0"
            aria-label={t('designerMode')}
          >
            <DesignerModeSwitchItem value="visual" label={t('visual')} icon={Eye} />
            <DesignerModeSwitchItem value="edit" label={t('edit')} icon={PencilLine} />
          </SegmentedSwitch>
          {mode === 'edit' && canManage ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="h-9 w-9 shrink-0"
                  aria-label={t('addBlock')}
                  onClick={onAddBlock}
                >
                  <Plus className="h-4 w-4" aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">{t('addBlock')}</TooltipContent>
            </Tooltip>
          ) : null}
          <WebsiteBreakpointSegmentedSwitch
            value={breakpoint}
            onChange={onBreakpointChange}
            className="ml-auto"
          />
        </div>
      </TooltipProvider>
    </div>
  )
}