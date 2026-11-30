import { useEffect, useMemo, useState } from 'react'
import { Save } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  AlertDescription,
  Button,
  CustomDialog,
  mapZodIssuesToFieldErrors,
  useToast,
} from '@webonone/ui-kit'
import { DurationWhenFields } from '@/features/calendar/components/event-wizard/EventWizardStepWhen'
import {
  eventWizardStepWhenDurationSchema,
  serviceOptionFromCompanyEvent,
} from '@/features/calendar/schemas/eventSchemas'
import { eventsApi } from '@/features/calendar/services/eventsApi'
import type { CompanyEvent, EventRecurrence } from '@/features/calendar/types/event.types'
const OUTLINE_FOOTER =
  'h-10 px-4 border-[hsl(var(--glass-border))] text-foreground hover:bg-accent'

function todayYmd(): string {
  const date = new Date()
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export type AddDurationSessionDialogProps = {
  open: boolean
  event: CompanyEvent
  onOpenChange: (open: boolean) => void
  onAdded: (event: CompanyEvent) => void
}

export function AddDurationSessionDialog({
  open,
  event,
  onOpenChange,
  onAdded,
}: AddDurationSessionDialogProps) {
  const { t } = useTranslation('calendar')
  const { t: tc } = useTranslation('common')
  const { toast } = useToast()
  const service = useMemo(() => serviceOptionFromCompanyEvent(event), [event])

  const [startsOn, setStartsOn] = useState(todayYmd())
  const [startTime, setStartTime] = useState(event.startTime)
  const [recurrence, setRecurrence] = useState<EventRecurrence>('none')
  const [recurrenceUntil, setRecurrenceUntil] = useState(todayYmd())
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const initialDate = todayYmd()
    setStartsOn(initialDate)
    setStartTime(event.startTime)
    setRecurrence('none')
    setRecurrenceUntil(initialDate)
    setFieldErrors({})
    setSaving(false)
    setSubmitError(null)
  }, [event.id, event.startTime, open])

  function patchWhen(patch: {
    startsOn?: string
    startTime?: string
    recurrence?: EventRecurrence
    recurrenceUntil?: string
  }) {
    if (patch.startsOn !== undefined) setStartsOn(patch.startsOn)
    if (patch.startTime !== undefined) setStartTime(patch.startTime)
    if (patch.recurrence !== undefined) setRecurrence(patch.recurrence)
    if (patch.recurrenceUntil !== undefined) setRecurrenceUntil(patch.recurrenceUntil)
  }

  async function handleSave() {
    const recurrenceUntilResolved = recurrence === 'none' ? startsOn : recurrenceUntil
    const parsed = eventWizardStepWhenDurationSchema.safeParse({
      startsOn,
      startTime,
      recurrence,
      recurrenceUntil: recurrenceUntilResolved,
    })
    if (!parsed.success) {
      setFieldErrors(mapZodIssuesToFieldErrors(parsed.error.issues) as Record<string, string>)
      return
    }
    setFieldErrors({})
    setSaving(true)
    setSubmitError(null)
    try {
      const updated = await eventsApi.addSession(event.id, {
        starts_on: parsed.data.startsOn,
        start_time: parsed.data.startTime,
        recurrence: parsed.data.recurrence,
        recurrence_until:
          parsed.data.recurrence === 'none' ? undefined : parsed.data.recurrenceUntil,
      })
      toast({ title: t('sessionsList.addDuration.toastSuccess') })
      onAdded(updated)
      onOpenChange(false)
    } catch (err) {
      const message = err instanceof Error ? err.message : t('sessionsList.addDuration.toastFailed')
      setSubmitError(message)
      toast({
        title: t('sessionsList.addDuration.toastFailed'),
        description: message,
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <CustomDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('sessionsList.addDuration.title')}
      description={t('sessionsList.addDuration.description')}
      sizeWidth="medium"
      sizeHeight="auto"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className={OUTLINE_FOOTER}
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            {tc('cancel')}
          </Button>
          <Button type="button" disabled={saving} onClick={() => void handleSave()}>
            <Save className="mr-2 h-4 w-4" aria-hidden />
            {saving ? t('sessionsList.addDuration.saving') : tc('save')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {submitError ? (
          <Alert variant="destructive">
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        ) : null}

        <DurationWhenFields
          fieldIdPrefix="add-session"
          service={service}
          startsOn={startsOn}
          startTime={startTime}
          recurrence={recurrence}
          recurrenceUntil={recurrenceUntil}
          onChange={patchWhen}
          errors={{
            startsOn: fieldErrors.startsOn ?? '',
            startTime: fieldErrors.startTime ?? '',
            recurrence: fieldErrors.recurrence ?? '',
            recurrenceUntil: fieldErrors.recurrenceUntil ?? '',
          }}
        />
      </div>
    </CustomDialog>
  )
}