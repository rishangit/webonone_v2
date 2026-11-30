import { z } from 'zod'

const dateYmd = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date')

const timeHhMm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm format')

const recurrenceSchema = z.enum([
  'none',
  'weekly',
  'biweekly',
  'monthly_first_week',
  'monthly_by_date',
])

export const durationAppointmentFormSchema = z
  .object({
    starts_on: dateYmd,
    start_time: timeHhMm,
    recurrence: recurrenceSchema,
    recurrence_until: dateYmd,
    repeat: z.boolean(),
  })
  .superRefine((body, ctx) => {
    if (body.recurrence_until < body.starts_on) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'End date must be on or after the start date',
        path: ['recurrence_until'],
      })
    }
    if (!body.repeat && body.recurrence_until !== body.starts_on) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Single appointments must end on the start date',
        path: ['recurrence_until'],
      })
    }
    if (body.repeat && body.recurrence === 'none') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Choose how often this appointment repeats',
        path: ['recurrence'],
      })
    }
  })

export type DurationAppointmentFormValues = z.infer<typeof durationAppointmentFormSchema>

export const EMPTY_DURATION_APPOINTMENT_VALUES: DurationAppointmentFormValues = {
  starts_on: '',
  start_time: '',
  recurrence: 'none',
  recurrence_until: '',
  repeat: false,
}

export function toBookDurationAppointmentPayload(values: DurationAppointmentFormValues) {
  const recurrence = values.repeat ? values.recurrence : 'none'
  const recurrenceUntil = values.repeat ? values.recurrence_until : values.starts_on
  return {
    starts_on: values.starts_on,
    start_time: values.start_time,
    recurrence,
    recurrence_until: recurrenceUntil,
  }
}