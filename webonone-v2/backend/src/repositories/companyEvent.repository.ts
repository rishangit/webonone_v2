import { db } from '../models/db.js'
import * as staffRepo from './companyStaff.repository.js'

export interface CompanyEventRow {
  id: string
  company_id: string
  service_id: string
  service_name: string
  time_mode: 'duration' | 'window'
  staff_id: string | null
  attendee_user_id: string | null
  space_id: string | null
  space_name: string | null
  starts_on: string | Date
  start_time: string
  end_time: string
  weekdays: string | number[] | null
  excluded_dates: string | string[] | null
  additional_occurrence_dates?: string | string[] | null
  recurrence:
    | 'none'
    | 'weekly'
    | 'biweekly'
    | 'monthly_first_week'
    | 'monthly_by_date'
  recurrence_until: string | Date | null
  created_at: Date
  updated_at: Date
}

export type EventRecurrence = CompanyEventRow['recurrence']

export function parseWeekdays(value: string | number[] | null | undefined): number[] {
  if (value == null) return []
  if (Array.isArray(value)) {
    return value.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
  }
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown
      if (!Array.isArray(parsed)) return []
      return parsed.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
    } catch {
      return []
    }
  }
  return []
}

const YMD = /^\d{4}-\d{2}-\d{2}$/

export function parseExcludedDates(value: string | string[] | null | undefined): string[] {
  return parseYmdDateList(value)
}

export function parseAdditionalOccurrenceDates(
  value: string | string[] | null | undefined,
): string[] {
  return parseYmdDateList(value)
}

function parseYmdDateList(value: string | string[] | null | undefined): string[] {
  if (value == null) return []
  const raw = Array.isArray(value)
    ? value
    : (() => {
        try {
          const parsed = JSON.parse(value) as unknown
          return Array.isArray(parsed) ? parsed : []
        } catch {
          return []
        }
      })()
  const dates = raw
    .filter((item): item is string => typeof item === 'string' && YMD.test(item))
    .sort()
  return [...new Set(dates)]
}

export async function listEventsByCompany(companyId: string): Promise<CompanyEventRow[]> {
  return db<CompanyEventRow>('company_events')
    .where({ company_id: companyId })
    .orderBy('starts_on', 'desc')
    .orderBy('start_time', 'asc')
}

export type MemberStaffCalendarAccess = {
  staffId: string | null
  workflowServiceIds: Set<string>
}

export async function loadMemberStaffCalendarAccess(
  companyId: string,
  userId: string,
): Promise<MemberStaffCalendarAccess> {
  const staff = await staffRepo.findStaffByUserId(companyId, userId)
  if (!staff) return { staffId: null, workflowServiceIds: new Set() }
  const rows = await db('company_service_workflow_staff as link')
    .join('company_service_workflow_items as item', 'item.id', 'link.item_id')
    .where('link.staff_id', staff.id)
    .andWhere('item.company_id', companyId)
    .distinct('item.service_id')
    .select('item.service_id')
  return {
    staffId: staff.id,
    workflowServiceIds: new Set(rows.map((row) => String(row.service_id))),
  }
}

async function isStaffOnServiceWorkflow(
  companyId: string,
  staffId: string,
  serviceId: string,
): Promise<boolean> {
  const row = await db('company_service_workflow_staff as link')
    .join('company_service_workflow_items as item', 'item.id', 'link.item_id')
    .where({
      'link.staff_id': staffId,
      'item.company_id': companyId,
      'item.service_id': serviceId,
    })
    .first()
  return Boolean(row)
}

/** Series staff, session-run staff, or workflow staff on the event's service. */
export async function memberIsAssignedStaff(
  companyId: string,
  userId: string,
  event: Pick<CompanyEventRow, 'id' | 'staff_id' | 'service_id'>,
  opts?: { effectiveStaffId?: string },
): Promise<boolean> {
  const staff = await staffRepo.findStaffByUserId(companyId, userId)
  if (!staff) return false
  if (event.staff_id && event.staff_id === staff.id) return true
  if (opts?.effectiveStaffId) {
    if (opts.effectiveStaffId === staff.id) return true
  } else {
    const runMatch = await db('company_event_session_runs')
      .where({
        company_id: companyId,
        event_id: event.id,
        staff_id: staff.id,
      })
      .first()
    if (runMatch) return true
  }
  return isStaffOnServiceWorkflow(companyId, staff.id, event.service_id)
}

/** Events where the user is the attendee or assigned staff for this company. */
export async function listEventsForMember(
  companyId: string,
  userId: string,
): Promise<CompanyEventRow[]> {
  const staff = await staffRepo.findStaffByUserId(companyId, userId)
  return db<CompanyEventRow>('company_events')
    .where({ company_id: companyId })
    .andWhere((qb) => {
      qb.where({ attendee_user_id: userId })
      if (staff) {
        qb.orWhere({ staff_id: staff.id })
        qb.orWhereExists(function () {
          this.select(db.raw('1'))
            .from('company_event_session_runs as run')
            .whereRaw('run.event_id = company_events.id')
            .andWhere('run.company_id', companyId)
            .andWhere('run.staff_id', staff.id)
        })
        qb.orWhereExists(function () {
          this.select(db.raw('1'))
            .from('company_service_workflow_staff as link')
            .join('company_service_workflow_items as item', 'item.id', 'link.item_id')
            .whereRaw('item.service_id = company_events.service_id')
            .andWhere('item.company_id', companyId)
            .andWhere('link.staff_id', staff.id)
        })
      }
    })
    .orderBy('starts_on', 'desc')
    .orderBy('start_time', 'asc')
}

/** Whether a member may view this event (attendee or assigned staff). */
export async function memberCanAccessEvent(
  companyId: string,
  userId: string,
  event: Pick<CompanyEventRow, 'id' | 'attendee_user_id' | 'staff_id' | 'service_id'>,
): Promise<boolean> {
  if (event.attendee_user_id === userId) return true
  return memberIsAssignedStaff(companyId, userId, event)
}

/** Events the user booked as attendee or holds a session token for (any company). */
export async function listEventsForUserBookings(userId: string): Promise<CompanyEventRow[]> {
  const tokenEventIds = await db('company_event_session_tokens')
    .distinct('event_id')
    .where({ user_id: userId })
  const ids = tokenEventIds.map((row) => String((row as { event_id: string }).event_id))

  return db<CompanyEventRow>('company_events')
    .where((qb) => {
      qb.where({ attendee_user_id: userId })
      if (ids.length > 0) {
        qb.orWhereIn('id', ids)
      }
    })
    .orderBy('starts_on', 'desc')
    .orderBy('start_time', 'asc')
}

export async function listAllEvents(): Promise<CompanyEventRow[]> {
  return db<CompanyEventRow>('company_events').orderBy('starts_on', 'asc').orderBy('start_time', 'asc')
}

export async function findEventByIdAnyCompany(
  eventId: string,
): Promise<CompanyEventRow | undefined> {
  return db<CompanyEventRow>('company_events').where({ id: eventId }).first()
}

/** Whether the user is attendee or holds any session token on this event. */
export async function userCanAccessBookedEvent(
  userId: string,
  event: Pick<CompanyEventRow, 'id' | 'attendee_user_id'>,
): Promise<boolean> {
  if (event.attendee_user_id === userId) return true
  const token = await db('company_event_session_tokens')
    .where({ event_id: event.id, user_id: userId })
    .first()
  return Boolean(token)
}

/** Specific-time (window) events for a catalog service — used by public booking. */
export async function listWindowEventsByService(
  companyId: string,
  serviceId: string,
): Promise<CompanyEventRow[]> {
  return db<CompanyEventRow>('company_events')
    .where({
      company_id: companyId,
      service_id: serviceId,
      time_mode: 'window',
    })
    .orderBy('starts_on', 'asc')
    .orderBy('start_time', 'asc')
}

export async function findEventById(
  companyId: string,
  eventId: string,
): Promise<CompanyEventRow | undefined> {
  return db<CompanyEventRow>('company_events')
    .where({ id: eventId, company_id: companyId })
    .first()
}

/** One duration series per company service + attendee (sessions share one event card). */
export async function findDurationEventForMerge(
  companyId: string,
  serviceId: string,
  attendeeUserId: string,
): Promise<CompanyEventRow | undefined> {
  return db<CompanyEventRow>('company_events')
    .where({
      company_id: companyId,
      time_mode: 'duration',
      service_id: serviceId,
      attendee_user_id: attendeeUserId,
    })
    .orderBy('starts_on', 'asc')
    .orderBy('created_at', 'asc')
    .first()
}

/** Duration appointments for one attendee (any service) — grouped sessions UI. */
export async function listDurationEventsForAttendee(
  companyId: string,
  attendeeUserId: string,
): Promise<CompanyEventRow[]> {
  return db<CompanyEventRow>('company_events')
    .where({
      company_id: companyId,
      time_mode: 'duration',
      attendee_user_id: attendeeUserId,
    })
    .orderBy('starts_on', 'desc')
    .orderBy('start_time', 'asc')
}

export async function insertEvent(row: {
  id: string
  company_id: string
  service_id: string
  service_name: string
  time_mode: 'duration' | 'window'
  staff_id: string | null
  attendee_user_id: string | null
  space_id: string | null
  space_name: string | null
  starts_on: string
  start_time: string
  end_time: string
  weekdays: number[]
  excluded_dates?: string[]
  additional_occurrence_dates?: string[]
  recurrence: EventRecurrence
  recurrence_until: string | null
}): Promise<CompanyEventRow> {
  await db('company_events').insert({
    ...row,
    weekdays: JSON.stringify(row.weekdays),
    excluded_dates: JSON.stringify(row.excluded_dates ?? []),
    additional_occurrence_dates: JSON.stringify(row.additional_occurrence_dates ?? []),
    created_at: db.fn.now(3),
    updated_at: db.fn.now(3),
  })
  const created = await db<CompanyEventRow>('company_events').where({ id: row.id }).first()
  if (!created) throw new Error('Failed to create event')
  return created
}

export async function updateEvent(
  companyId: string,
  eventId: string,
  patch: Partial<{
    service_id: string
    service_name: string
    time_mode: 'duration' | 'window'
    staff_id: string | null
    attendee_user_id: string | null
    space_id: string | null
    space_name: string | null
    starts_on: string
    start_time: string
    end_time: string
    weekdays: number[]
    excluded_dates: string[]
    additional_occurrence_dates: string[]
    recurrence: EventRecurrence
    recurrence_until: string | null
  }>,
): Promise<CompanyEventRow | undefined> {
  const { weekdays, excluded_dates, additional_occurrence_dates, ...rest } = patch
  await db('company_events')
    .where({ id: eventId, company_id: companyId })
    .update({
      ...rest,
      ...(weekdays !== undefined ? { weekdays: JSON.stringify(weekdays) } : {}),
      ...(excluded_dates !== undefined
        ? { excluded_dates: JSON.stringify(excluded_dates) }
        : {}),
      ...(additional_occurrence_dates !== undefined
        ? { additional_occurrence_dates: JSON.stringify(additional_occurrence_dates) }
        : {}),
      updated_at: db.fn.now(3),
    })
  return findEventById(companyId, eventId)
}

export async function reassignSessionChildren(
  companyId: string,
  fromEventId: string,
  toEventId: string,
): Promise<void> {
  await db.transaction(async (trx) => {
    const runs = await trx('company_event_session_runs')
      .where({ company_id: companyId, event_id: fromEventId })
      .select<{ id: string; occurrence_date: string | Date }[]>('id', 'occurrence_date')
    for (const run of runs) {
      const occurrenceDate =
        typeof run.occurrence_date === 'string'
          ? run.occurrence_date.slice(0, 10)
          : run.occurrence_date.toISOString().slice(0, 10)
      const existing = await trx('company_event_session_runs')
        .where({ company_id: companyId, event_id: toEventId, occurrence_date: occurrenceDate })
        .first()
      if (existing) {
        await trx('company_event_session_runs').where({ id: run.id }).delete()
      } else {
        await trx('company_event_session_runs')
          .where({ id: run.id })
          .update({ event_id: toEventId })
      }
    }

    const tokens = await trx('company_event_session_tokens')
      .where({ company_id: companyId, event_id: fromEventId })
      .select<{ id: string; occurrence_date: string | Date; user_id: string }[]>(
        'id',
        'occurrence_date',
        'user_id',
      )
    for (const token of tokens) {
      const occurrenceDate =
        typeof token.occurrence_date === 'string'
          ? token.occurrence_date.slice(0, 10)
          : token.occurrence_date.toISOString().slice(0, 10)
      const existing = await trx('company_event_session_tokens')
        .where({
          company_id: companyId,
          event_id: toEventId,
          occurrence_date: occurrenceDate,
          user_id: token.user_id,
        })
        .first()
      if (existing) {
        await trx('company_event_session_tokens').where({ id: token.id }).delete()
      } else {
        await trx('company_event_session_tokens')
          .where({ id: token.id })
          .update({ event_id: toEventId })
      }
    }

    const checkIns = await trx('company_event_session_check_ins')
      .where({ company_id: companyId, event_id: fromEventId })
      .select<{ id: string; occurrence_date: string | Date; user_id: string }[]>(
        'id',
        'occurrence_date',
        'user_id',
      )
    for (const row of checkIns) {
      const occurrenceDate =
        typeof row.occurrence_date === 'string'
          ? row.occurrence_date.slice(0, 10)
          : row.occurrence_date.toISOString().slice(0, 10)
      const existing = await trx('company_event_session_check_ins')
        .where({
          company_id: companyId,
          event_id: toEventId,
          occurrence_date: occurrenceDate,
          user_id: row.user_id,
        })
        .first()
      if (existing) {
        await trx('company_event_session_check_ins').where({ id: row.id }).delete()
      } else {
        await trx('company_event_session_check_ins')
          .where({ id: row.id })
          .update({ event_id: toEventId })
      }
    }
  })
}

export async function deleteEvent(companyId: string, eventId: string): Promise<number> {
  return db('company_events').where({ id: eventId, company_id: companyId }).delete()
}

function normalizeOccurrenceYmd(value: string | Date): string {
  if (typeof value === 'string') return value.slice(0, 10)
  return value.toISOString().slice(0, 10)
}

/** Distinct session dates already stored for an event (runs, tokens, check-ins). */
export async function listDistinctOccurrenceDatesForEvent(
  companyId: string,
  eventId: string,
): Promise<string[]> {
  const [runs, tokens, checkIns] = await Promise.all([
    db('company_event_session_runs')
      .where({ company_id: companyId, event_id: eventId })
      .distinct('occurrence_date')
      .select<{ occurrence_date: string | Date }[]>('occurrence_date'),
    db('company_event_session_tokens')
      .where({ company_id: companyId, event_id: eventId })
      .distinct('occurrence_date')
      .select<{ occurrence_date: string | Date }[]>('occurrence_date'),
    db('company_event_session_check_ins')
      .where({ company_id: companyId, event_id: eventId })
      .distinct('occurrence_date')
      .select<{ occurrence_date: string | Date }[]>('occurrence_date'),
  ])
  const dates = [...runs, ...tokens, ...checkIns]
    .map((row) => normalizeOccurrenceYmd(row.occurrence_date))
    .filter((ymd) => YMD.test(ymd))
    .sort()
  return [...new Set(dates)]
}
