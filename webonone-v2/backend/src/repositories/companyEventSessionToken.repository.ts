import { db } from '../models/db.js'

export type SessionTokenStatus = 'waiting' | 'serving' | 'completed'

export interface CompanyEventSessionTokenRow {
  id: string
  company_id: string
  event_id: string
  occurrence_date: string | Date
  token_number: number
  call_order: number
  status: SessionTokenStatus
  user_id: string
  current_workflow_item_id: string | null
  workflow_completed_at: Date | string | null
  created_at: Date
  updated_at: Date
}

export async function listTokensForSession(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
): Promise<CompanyEventSessionTokenRow[]> {
  return db<CompanyEventSessionTokenRow>('company_event_session_tokens')
    .where({
      company_id: companyId,
      event_id: eventId,
      occurrence_date: occurrenceDate,
    })
    .orderBy([
      { column: 'call_order', order: 'asc' },
      { column: 'token_number', order: 'asc' },
    ])
}

export async function listTokensForEventsInRange(
  companyId: string,
  eventIds: string[],
  from: string,
  to: string,
): Promise<CompanyEventSessionTokenRow[]> {
  if (eventIds.length === 0) return []
  return db<CompanyEventSessionTokenRow>('company_event_session_tokens')
    .where({ company_id: companyId })
    .whereIn('event_id', eventIds)
    .whereBetween('occurrence_date', [from, to])
    .orderBy([
      { column: 'event_id', order: 'asc' },
      { column: 'occurrence_date', order: 'asc' },
      { column: 'call_order', order: 'asc' },
      { column: 'token_number', order: 'asc' },
    ])
}

export async function getMaxTokenNumber(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
): Promise<number> {
  const row = await db('company_event_session_tokens')
    .where({
      company_id: companyId,
      event_id: eventId,
      occurrence_date: occurrenceDate,
    })
    .max<{ maxNumber: number | null }>('token_number as maxNumber')
    .first()
  return Number(row?.maxNumber ?? 0)
}

export async function findTokenByUser(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
  userId: string,
): Promise<CompanyEventSessionTokenRow | undefined> {
  return db<CompanyEventSessionTokenRow>('company_event_session_tokens')
    .where({
      company_id: companyId,
      event_id: eventId,
      occurrence_date: occurrenceDate,
      user_id: userId,
    })
    .first()
}

export async function findTokenById(
  companyId: string,
  tokenId: string,
): Promise<CompanyEventSessionTokenRow | undefined> {
  return db<CompanyEventSessionTokenRow>('company_event_session_tokens')
    .where({
      id: tokenId,
      company_id: companyId,
    })
    .first()
}

export async function findTokenByIdAny(
  tokenId: string,
): Promise<CompanyEventSessionTokenRow | undefined> {
  return db<CompanyEventSessionTokenRow>('company_event_session_tokens').where({ id: tokenId }).first()
}

export async function findFirstWaitingToken(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
): Promise<CompanyEventSessionTokenRow | undefined> {
  return db<CompanyEventSessionTokenRow>('company_event_session_tokens as token')
    .join('company_event_session_check_ins as checkin', (join) => {
      join
        .on('checkin.company_id', '=', 'token.company_id')
        .andOn('checkin.event_id', '=', 'token.event_id')
        .andOn('checkin.user_id', '=', 'token.user_id')
        .andOn('checkin.occurrence_date', '=', 'token.occurrence_date')
    })
    .where({
      'token.company_id': companyId,
      'token.event_id': eventId,
      'token.occurrence_date': occurrenceDate,
      'token.status': 'waiting',
    })
    .orderBy([
      { column: 'token.call_order', order: 'asc' },
      { column: 'token.token_number', order: 'asc' },
    ])
    .select('token.*')
    .first()
}

export async function findServingToken(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
): Promise<CompanyEventSessionTokenRow | undefined> {
  return db<CompanyEventSessionTokenRow>('company_event_session_tokens')
    .where({
      company_id: companyId,
      event_id: eventId,
      occurrence_date: occurrenceDate,
      status: 'serving',
    })
    .orderBy([
      { column: 'call_order', order: 'asc' },
      { column: 'token_number', order: 'asc' },
    ])
    .first()
}

export async function findLastCompletedToken(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
): Promise<CompanyEventSessionTokenRow | undefined> {
  return db<CompanyEventSessionTokenRow>('company_event_session_tokens')
    .where({
      company_id: companyId,
      event_id: eventId,
      occurrence_date: occurrenceDate,
      status: 'completed',
    })
    .orderBy([
      { column: 'call_order', order: 'desc' },
      { column: 'token_number', order: 'desc' },
    ])
    .first()
}

export async function insertToken(row: {
  id: string
  company_id: string
  event_id: string
  occurrence_date: string
  token_number: number
  call_order: number
  user_id: string
  status?: SessionTokenStatus
  current_workflow_item_id?: string | null
}): Promise<CompanyEventSessionTokenRow> {
  await db('company_event_session_tokens').insert({
    ...row,
    status: row.status ?? 'waiting',
    current_workflow_item_id: row.current_workflow_item_id ?? null,
    created_at: db.fn.now(3),
    updated_at: db.fn.now(3),
  })
  const created = await db<CompanyEventSessionTokenRow>('company_event_session_tokens')
    .where({ id: row.id })
    .first()
  if (!created) throw new Error('Failed to create session token')
  return created
}

export async function updateTokenWorkflow(
  id: string,
  fields: {
    current_workflow_item_id: string | null
    workflow_completed_at: Date | null
  },
): Promise<CompanyEventSessionTokenRow> {
  await db('company_event_session_tokens').where({ id }).update({
    current_workflow_item_id: fields.current_workflow_item_id,
    workflow_completed_at: fields.workflow_completed_at,
    updated_at: db.fn.now(3),
  })
  const updated = await db<CompanyEventSessionTokenRow>('company_event_session_tokens')
    .where({ id })
    .first()
  if (!updated) throw new Error('Failed to update session token workflow')
  return updated
}

export async function updateTokenStatus(
  id: string,
  status: SessionTokenStatus,
): Promise<CompanyEventSessionTokenRow> {
  const extra =
    status === 'completed'
      ? { workflow_completed_at: db.fn.now(3), current_workflow_item_id: null }
      : {}
  await db('company_event_session_tokens').where({ id }).update({
    status,
    ...extra,
    updated_at: db.fn.now(3),
  })
  const updated = await db<CompanyEventSessionTokenRow>('company_event_session_tokens')
    .where({ id })
    .first()
  if (!updated) throw new Error('Failed to update session token')
  return updated
}

export async function updateTokenCallOrder(
  id: string,
  callOrder: number,
): Promise<CompanyEventSessionTokenRow> {
  await db('company_event_session_tokens').where({ id }).update({
    call_order: callOrder,
    updated_at: db.fn.now(3),
  })
  const updated = await db<CompanyEventSessionTokenRow>('company_event_session_tokens')
    .where({ id })
    .first()
  if (!updated) throw new Error('Failed to update session token call order')
  return updated
}

export async function updateTokenCallOrders(
  updates: Array<{ id: string; callOrder: number }>,
): Promise<void> {
  if (updates.length === 0) return
  await db.transaction(async (trx) => {
    for (const update of updates) {
      await trx('company_event_session_tokens').where({ id: update.id }).update({
        call_order: update.callOrder,
        updated_at: db.fn.now(3),
      })
    }
  })
}

export async function clearServingTokens(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
): Promise<void> {
  await db('company_event_session_tokens')
    .where({
      company_id: companyId,
      event_id: eventId,
      occurrence_date: occurrenceDate,
      status: 'serving',
    })
    .update({
      status: 'waiting',
      updated_at: db.fn.now(3),
    })
}

export async function listOccurrenceDatesForUserEvent(
  userId: string,
  eventId: string,
): Promise<string[]> {
  const rows = await db('company_event_session_tokens')
    .distinct('occurrence_date')
    .where({ user_id: userId, event_id: eventId })
    .orderBy('occurrence_date', 'asc')
  return rows.map((row) => {
    const raw = (row as { occurrence_date: string | Date }).occurrence_date
    if (raw instanceof Date) {
      const y = raw.getFullYear()
      const m = String(raw.getMonth() + 1).padStart(2, '0')
      const d = String(raw.getDate()).padStart(2, '0')
      return `${y}-${m}-${d}`
    }
    return String(raw).slice(0, 10)
  })
}

/** Distinct users who hold an issued token on any of these events. */
export async function listDistinctUsersForEvents(
  eventIds: string[],
  userId?: string,
): Promise<Array<{ event_id: string; user_id: string }>> {
  if (eventIds.length === 0) return []
  const query = db('company_event_session_tokens')
    .distinct('event_id', 'user_id')
    .whereIn('event_id', eventIds)
    .orderBy('event_id', 'asc')
    .orderBy('user_id', 'asc')
  if (userId) query.andWhere({ user_id: userId })
  const rows = await query
  return rows.map((row) => ({
    event_id: String((row as { event_id: string }).event_id),
    user_id: String((row as { user_id: string }).user_id),
  }))
}

export async function listDistinctTokenHolders(): Promise<
  Array<{ company_id: string; user_id: string }>
> {
  return db('company_event_session_tokens')
    .distinct('company_id', 'user_id')
    .select('company_id', 'user_id')
    .orderBy([
      { column: 'company_id', order: 'asc' },
      { column: 'user_id', order: 'asc' },
    ])
}

