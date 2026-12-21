import { useTranslation } from 'react-i18next'
import { cn } from '@webonone/ui-kit'
import type { TokenWorkflowProgressValue } from '@/features/calendar/components/TokenWorkflowProgress'

type WorkflowProgressReadonlyStepperProps = {
  progress?: TokenWorkflowProgressValue | null
  className?: string
}

function stepLabel(
  step: TokenWorkflowProgressValue['steps'][number],
  t: (key: string, options?: { defaultValue?: string }) => string,
): string {
  if (step.kind === 'check_in') {
    return t('workflowProgress.checkIn', { defaultValue: step.label })
  }
  if (step.kind === 'done') {
    return t('workflowProgress.done', { defaultValue: step.label })
  }
  return step.label
}

/** Compact read-only workflow stepper for list rows (sessions and events). */
export function WorkflowProgressReadonlyStepper({
  progress,
  className,
}: WorkflowProgressReadonlyStepperProps) {
  const { t } = useTranslation('calendar')
  if (!progress || progress.steps.length === 0) return null

  const hasCurrentStep = progress.currentIndex >= 0

  return (
    <nav
      aria-label={t('sessionDetail.workflow.ariaSteps')}
      className={cn('max-w-full overflow-x-auto scrollbar-themed', className)}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <ol className="flex min-w-min items-start gap-0 pt-0.5">
        {progress.steps.map((step, index) => {
          const isCurrent = hasCurrentStep && index === progress.currentIndex
          const isPast = hasCurrentStep && index < progress.currentIndex
          const isLast = index === progress.steps.length - 1
          const label = stepLabel(step, t)

          return (
            <li key={step.id} className="flex min-w-0 flex-1 items-start">
              <span
                aria-current={isCurrent ? 'step' : undefined}
                className="flex min-w-[3.25rem] max-w-[7rem] flex-col items-center gap-1 px-1"
                title={label}
              >
                <span
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[10px] font-semibold',
                    isCurrent
                      ? 'border-primary bg-primary text-primary-foreground'
                      : isPast
                        ? 'border-primary/50 bg-primary/15 text-primary'
                        : 'border-muted-foreground/35 text-muted-foreground',
                  )}
                >
                  {index + 1}
                </span>
                <span
                  className={cn(
                    'line-clamp-2 w-full text-center text-[10px] leading-snug sm:text-xs',
                    isCurrent ? 'font-semibold text-primary' : 'text-muted-foreground',
                  )}
                >
                  {label}
                </span>
              </span>
              {!isLast ? (
                <span
                  className={cn(
                    'mt-3 h-0.5 min-w-[0.75rem] flex-1',
                    isPast ? 'bg-primary/40' : 'bg-border',
                  )}
                  aria-hidden
                />
              ) : null}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}