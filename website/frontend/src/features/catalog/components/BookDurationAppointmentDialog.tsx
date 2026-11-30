import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CalendarPlus, Save } from 'lucide-react'
import {
  Alert,
  AlertDescription,
  Button,
  Checkbox,
  CustomDialog,
  DatePicker,
  FormField,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  mapZodIssuesToFieldErrors,
  useToast,
} from '@webonone/ui-kit'
import { catalogApi } from '@/features/catalog/services/catalogApi'
import {
  EMPTY_DURATION_APPOINTMENT_VALUES,
  durationAppointmentFormSchema,
  toBookDurationAppointmentPayload,
  type DurationAppointmentFormValues,
} from '@/features/catalog/schemas/durationAppointmentSchemas'
import type { DurationAppointmentItem } from '@/features/catalog/types/catalog.types'

const OUTLINE_FOOTER =
  'h-10 px-4 border-[hsl(var(--glass-border))] text-foreground hover:bg-accent'

type DurationRepeatFrequency = Exclude<DurationAppointmentFormValues['recurrence'], 'none'>

function toDate(ymd: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return undefined
  return new Date(`${ymd}T12:00:00`)
}

function toYmd(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function dayOfMonthOfYmd(ymd: string): number {
  return Number(ymd.slice(8, 10))
}

export type BookDurationAppointmentDialogProps = {
  open: boolean
  serviceId: string
  serviceName: string
  durationMinutes: number | null | undefined
  accessToken: string
  onOpenChange: (open: boolean) => void
  onBooked?: (appointment: DurationAppointmentItem) => void
}

export function BookDurationAppointmentDialog({
  open,
  serviceId,
  serviceName,
  durationMinutes,
  accessToken,
  onOpenChange,
  onBooked,
}: BookDurationAppointmentDialogProps) {
  const { toast } = useToast()
  const { t } = useTranslation('search')
  const { t: tc } = useTranslation('common')
  const [values, setValues] = useState<DurationAppointmentFormValues>(EMPTY_DURATION_APPOINTMENT_VALUES)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setValues(EMPTY_DURATION_APPOINTMENT_VALUES)
    setFieldErrors({})
    setSubmitError(null)
  }, [open])

  function patch(patch: Partial<DurationAppointmentFormValues>) {
    setValues((prev) => ({ ...prev, ...patch }))
  }

  function setRepeat(enabled: boolean) {
    if (!enabled) {
      patch({
        repeat: false,
        recurrence: 'none',
        recurrence_until: values.starts_on || '',
      })
      return
    }
    patch({
      repeat: true,
      recurrence: values.recurrence === 'none' ? 'weekly' : values.recurrence,
      recurrence_until: values.recurrence_until || values.starts_on || '',
    })
  }

  async function handleSave() {
    const parsed = durationAppointmentFormSchema.safeParse(values)
    if (!parsed.success) {
      setFieldErrors(
        mapZodIssuesToFieldErrors(
          parsed.error.issues.map((issue) => ({
            path: issue.path.filter((p): p is string | number => typeof p === 'string' || typeof p === 'number'),
            message: issue.message,
          })),
        ) as Record<string, string>,
      )
      return
    }
    setFieldErrors({})
    setSaving(true)
    setSubmitError(null)
    try {
      const item = await catalogApi.bookDurationAppointment(
        serviceId,
        accessToken,
        toBookDurationAppointmentPayload(parsed.data),
      )
      toast({
        title: t('appointmentBooked'),
        description: t('appointmentBookedDescription', {
          service: serviceName,
          date: parsed.data.starts_on,
          time: parsed.data.start_time,
        }),
      })
      onBooked?.(item)
      onOpenChange(false)
    } catch (err) {
      const message = err instanceof Error ? err.message : t('failedBookAppointment')
      setSubmitError(message)
      toast({
        title: t('failedBookAppointment'),
        description: message,
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const repeating = values.repeat
  const dayOfMonth = values.starts_on ? dayOfMonthOfYmd(values.starts_on) : null

  return (
    <CustomDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('bookAppointment')}
      description={t('bookAppointmentDescription', { name: serviceName })}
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
          <Button type="button" className="h-10" disabled={saving} onClick={() => void handleSave()}>
            <Save className="mr-2 h-4 w-4" aria-hidden />
            {saving ? t('bookingAppointment') : t('bookAppointment')}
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

        <FormField label={t('appointmentDate')} htmlFor="appt-starts-on" required error={fieldErrors.starts_on}>
          <DatePicker
            id="appt-starts-on"
            value={toDate(values.starts_on)}
            onChange={(date) => {
              const ymd = date ? toYmd(date) : ''
              patch({
                starts_on: ymd,
                ...(!repeating ? { recurrence_until: ymd } : {}),
              })
            }}
            withIcon
            placeholder={t('appointmentDatePlaceholder')}
          />
        </FormField>

        <FormField
          label={t('appointmentStartTime')}
          htmlFor="appt-start-time"
          required
          error={fieldErrors.start_time}
        >
          <Input
            id="appt-start-time"
            type="time"
            value={values.start_time}
            onChange={(event) => patch({ start_time: event.target.value })}
          />
          {durationMinutes != null ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {t('durationMinutes', { minutes: String(durationMinutes) })}
            </p>
          ) : null}
        </FormField>

        <label htmlFor="appt-repeat" className="flex cursor-pointer items-center gap-3">
          <Checkbox
            id="appt-repeat"
            checked={repeating}
            onCheckedChange={(value) => setRepeat(value === true)}
          />
          <span className="text-sm font-medium">{t('repeatAppointment')}</span>
        </label>

        {repeating ? (
          <div className="space-y-4 rounded-md border border-border p-3">
            <FormField label={t('repeatFrequency')} htmlFor="appt-frequency" required error={fieldErrors.recurrence}>
              <Select
                value={values.recurrence === 'none' ? 'weekly' : values.recurrence}
                onValueChange={(value) => patch({ recurrence: value as DurationRepeatFrequency })}
              >
                <SelectTrigger id="appt-frequency" className="w-full">
                  <SelectValue placeholder={t('repeatFrequencyPlaceholder')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly">{t('repeatWeekly')}</SelectItem>
                  <SelectItem value="biweekly">{t('repeatBiweekly')}</SelectItem>
                  <SelectItem value="monthly_first_week">{t('repeatMonthlyFirstWeek')}</SelectItem>
                  <SelectItem value="monthly_by_date">
                    {dayOfMonth != null
                      ? t('repeatMonthlyByDate', { ordinal: String(dayOfMonth) })
                      : t('repeatMonthlyByDateShort')}
                  </SelectItem>
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              label={t('repeatUntil')}
              htmlFor="appt-recurrence-until"
              required
              error={fieldErrors.recurrence_until}
            >
              <DatePicker
                id="appt-recurrence-until"
                value={toDate(values.recurrence_until)}
                onChange={(date) => patch({ recurrence_until: date ? toYmd(date) : '' })}
                withIcon
                placeholder={t('repeatUntilPlaceholder')}
              />
            </FormField>
            <p className="text-xs text-muted-foreground">{t('repeatAppointmentHelp')}</p>
          </div>
        ) : null}

        <div className="flex items-start gap-2 rounded-md border border-border bg-muted/30 p-3 text-sm text-muted-foreground">
          <CalendarPlus className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <p>{t('appointmentConflictNote')}</p>
        </div>
      </div>
    </CustomDialog>
  )
}