import { useTranslation } from 'react-i18next'
import { AlertCircle, Check, Cloud } from 'lucide-react'
import { Button, Spinner, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger, cn } from '@webonone/ui-kit'

export type DesignerSaveUiState = 'saved' | 'saving' | 'pending' | 'error'

type WebsiteDesignerSaveStatusProps = {
  state: DesignerSaveUiState
  errorMessage?: string | null
}

export function WebsiteDesignerSaveStatus({ state, errorMessage }: WebsiteDesignerSaveStatusProps) {
  const { t } = useTranslation('website')

  const tooltip =
    state === 'error'
      ? errorMessage?.trim() || t('designerAutoSave.error')
      : state === 'saving'
        ? t('designerAutoSave.saving')
        : state === 'pending'
          ? t('designerAutoSave.pending')
          : t('designerAutoSave.saved')

  return (
    <TooltipProvider delayDuration={300} skipDelayDuration={0}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
              'h-9 w-9 shrink-0',
              state === 'saved' && 'text-primary',
              state === 'error' && 'text-destructive',
              (state === 'pending' || state === 'saving') && 'text-muted-foreground',
            )}
            aria-label={tooltip}
          >
            {state === 'saving' ? (
              <Spinner size="sm" />
            ) : state === 'saved' ? (
              <Check className="h-4 w-4" aria-hidden />
            ) : state === 'error' ? (
              <AlertCircle className="h-4 w-4" aria-hidden />
            ) : (
              <Cloud className="h-4 w-4" aria-hidden />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">{tooltip}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}