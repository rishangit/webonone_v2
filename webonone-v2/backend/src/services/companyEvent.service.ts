import { nanoid } from 'nanoid'
import { rewriteMediaFileUrl } from '../utils/rewriteMediaFileUrl.js'
import type {
  CreateCompanyEventBody,
  CreateSessionTokenBody,
  UpdateCompanyEventBody,
} from '../schemas/companyEventSchemas.js'
import {
  getLibraryCatalogItem,
  getLibraryService,
  listLibraryItemsByIds,
} from '../clients/dataCatalogClient.js'
import * as roleRepo from '../clients/identityRoleClient.js'
import {
  fetchUserContactsByIds,
  resolveIdentityDisplay,
} from '../clients/identityUserContactClient.js'
import * as eventRepo from '../repositories/companyEvent.repository.js'
import * as sessionRunRepo from '../repositories/companyEventSessionRun.repository.js'
import * as sessionTokenRepo from '../repositories/companyEventSessionToken.repository.js'
import * as sessionCheckInRepo from '../repositories/companyEventSessionCheckIn.repository.js'
import * as staffRepo from '../repositories/companyStaff.repository.js'
import * as catalogRepo from '../repositories/companyCatalog.repository.js'
import {
  effectiveStaffId,
  isRunCancelled,
  loadApprovedLeaveDatesByStaff,
  resolveSessionIssue,
  staffOnApprovedLeave,
  type SessionIssueKind,
} from './sessionOccurrenceIssue.js'
import {
  notifyCatalogReviewAfterDurationSessionEnd,
  notifyCatalogReviewAfterWorkflowComplete,
} from './catalogReviewRequestNotify.service.js'
import {
  notifySessionEnded,
  notifySessionScheduleChanged,
  notifySessionStarted,
  notifySessionTokenCalled,
  notifySessionTokenIssued,
} from './sessionTokenNotify.service.js'
import { notifyAppointmentBooked } from './appointmentNotify.service.js'
import {
  buildSessionListWorkflowProgress,
  buildWorkflowProgress,
  resolveEffectiveWorkflowItemId,
  firstWorkflowItemId,
  loadWorkflowStepDefs,
  nextWorkflowState,
  type TokenWorkflowProgressDto,
  type WorkflowStepDef,
} from './tokenWorkflowProgress.js'
import { computeWorkflowStepQueuesForService } from './sessionWorkflowQueue.js'
import {
  buildRenumberedCallOrders,
  callOrderFromTokenNumber,
  estimateAvgServiceMs,
  pickEqualWaitInsertIndex,
  resolveInsertCallOrder,
  toCheckedInAtMs,
  type LateQueueWaiter,
} from './sessionLateCheckInQueue.js'
import {
  notifyAppointmentBookedInApp,
  notifySessionEndedInApp,
  notifySessionScheduleChangedInApp,
  notifySessionStartedInApp,
  notifySessionTokenCalledInApp,
} from './inAppNotify.service.js'
import { resolveSessionCustomerUserIds } from './notificationRecipients.service.js'
import type { PlatformRole } from '../middleware/requireSuperAdmin.js'

export type EventViewer = {
  userId: string
  role: PlatformRole
}

export type EventGalleryImage = {
  mediaId: string
  url: string
}

export type CompanyEventDto = {
  id: string
  companyId: string
  serviceId: string
  serviceName: string
  /** First gallery image URL for the linked company service, or null. */
  serviceImageUrl: string | null
  /** Staff avatar URL for the assigned staff member, or null. */
  staffImageUrl: string | null
  /** Attendee avatar URL when the attendee maps to a company member, or null. */
  attendeeImageUrl: string | null
  /** Effective service gallery (company override or linked library inherit). */
  serviceGalleryImages: EventGalleryImage[]
  /** Effective space gallery when the event has a space; empty otherwise. */
  spaceGalleryImages: EventGalleryImage[]
  /** Design form template id linked on the catalog service (ID copy). */
  formTemplateId: string | null
  timeMode: 'duration' | 'window'
  staffId: string | null
  staffDisplayName: string | null
  attendeeUserId: string | null
  attendeeDisplayName: string | null
  attendeeEmail: string | null
  spaceId: string | null
  spaceName: string | null
  startsOn: string
  startTime: string
  endTime: string
  weekdays: number[]
  recurrence:
    | 'none'
    | 'weekly'
    | 'biweekly'
    | 'monthly_first_week'
    | 'monthly_by_date'
  recurrenceUntil: string | null
  /** Dates inside the series range that do not generate sessions (skipped gaps). */
  excludedDates: string[]
  /** Extra session dates for duration series (same service + attendee), beyond startsOn / recurrence. */
  additionalOccurrenceDates: string[]
  /** All session dates for Upcoming/Past tabs (includes merged appointments). */
  sessionOccurrenceDates?: string[]
  /** Session dates booked on the website that still need company approval. */
  pendingOccurrenceDates?: string[]
  createdAt: string
  updatedAt: string
  /**
   * Personal (/me) window events — occurrence dates where this user holds a token.
   * When set, Sessions UI should list only these dates.
   */
  tokenOccurrenceDates?: string[]
  /** Company member viewer is assigned staff (series, run, or service workflow). */
  viewerIsAssignedStaff?: boolean
  /**
   * Specific time (window) events — users assigned by an issued session token.
   * Name and avatar only; email stays off list payloads.
   */
  tokenUsers?: EventTokenUserDto[]
  /** Next upcoming session status for series list/cards; else latest past. */
  listSessionStatus?: {
    occurrenceDate: string
    runStatus: SessionRunStatus
    sessionIssue: SessionIssueKind | null
    sessionWorkflowProgress?: TokenWorkflowProgressDto | null
  }
  /** Duration events for the same attendee in this company (all services). */
  attendeeGroupedEvents?: CompanyEventDto[]
}

export type EventTokenUserDto = {
  userId: string
  displayName: string
  avatarUrl: string | null
}

export type SessionTokenStatus = 'waiting' | 'serving' | 'completed'
export type SessionRunStatus = 'pending' | 'scheduled' | 'started' | 'ended'

export type SessionScheduleChangeKind = 'delayed' | 'early'

export type CompanyEventOccurrenceDto = CompanyEventDto & {
  occurrenceDate: string
  start: string
  end: string
  title: string
  /** Session run status; `scheduled` when no run row exists yet. */
  runStatus: SessionRunStatus
  /** True when this occurrence has a delayed/overridden start/end on the session run. */
  scheduleChanged: boolean
  /** Relative to series start time when scheduleChanged. */
  scheduleChangeKind: SessionScheduleChangeKind | null
  /** Series start before occurrence override (same as startTime when unchanged). */
  originalStartTime: string
  /** Series end before occurrence override (same as endTime when unchanged). */
  originalEndTime: string
  sessionCancelled: boolean
  effectiveStaffId: string
  effectiveStaffDisplayName: string
  sessionIssue: SessionIssueKind
  /** Personal calendar — viewer is booked for this occurrence and has checked in. */
  viewerCheckedIn?: boolean
  /** Service workflow steps and current step for list rows. */
  sessionWorkflowProgress?: TokenWorkflowProgressDto | null
}

export type SessionTokenDto = {
  id: string
  companyId: string
  eventId: string
  occurrenceDate: string
  tokenNumber: number
  tokenLabel: string
  /** Live call queue order (may differ from tokenNumber after late check-in). */
  callOrder: number
  status: SessionTokenStatus
  userId: string
  userDisplayName: string
  userEmail: string | null
  userAvatarUrl: string | null
  createdAt: string
  updatedAt: string
  workflowProgress: TokenWorkflowProgressDto
}

export type SessionRunDto = {
  id: string
  companyId: string
  eventId: string
  occurrenceDate: string
  status: SessionRunStatus
  currentTokenId: string | null
  startedAt: string | null
  startedByUserId: string | null
  endedAt: string | null
  /** Occurrence override; null means use parent event times. */
  scheduledStartTime: string | null
  scheduledEndTime: string | null
  createdAt: string
  updatedAt: string
}

export type SessionDetailDto = {
  run: SessionRunDto
  items: SessionTokenDto[]
  /** Effective start for this occurrence (override ?? event). */
  sessionStartTime: string
  /** Effective end for this occurrence (override ?? event). */
  sessionEndTime: string
  sessionCancelled: boolean
  effectiveStaffId: string
  effectiveStaffDisplayName: string
  sessionIssue: SessionIssueKind
  /** Present on personal (/me) session views — queue labels from the full company token list. */
  queue?: {
    prevTokenLabel: string | null
    currentTokenLabel: string | null
    nextTokenLabel: string | null
  }
  /** Per workflow step with session queue — labels from the full company token list. */
  stepQueues?: Record<
    string,
    {
      prevTokenLabel: string | null
      currentTokenLabel: string | null
      nextTokenLabel: string | null
      currentTokenId: string | null
    }
  >
  /** Company member viewer is assigned staff for this occurrence. */
  viewerIsAssignedStaff?: boolean
}

function computeSessionQueueLabels(
  items: SessionTokenDto[],
  run: SessionRunDto,
  checkedInUserIds: Set<string>,
): {
  prevTokenLabel: string | null
  currentTokenLabel: string | null
  nextTokenLabel: string | null
} {
  const current =
    items.find((token) => token.id === run.currentTokenId) ??
    items.find((token) => token.status === 'serving') ??
    null
  const prev = items
    .filter((token) => token.status === 'completed')
    .reduce<SessionTokenDto | null>(
      (best, token) => (!best || token.callOrder > best.callOrder ? token : best),
      null,
    )
  const next = items
    .filter((token) => token.status === 'waiting' && checkedInUserIds.has(token.userId))
    .reduce<SessionTokenDto | null>(
      (best, token) => (!best || token.callOrder < best.callOrder ? token : best),
      null,
    )
  return {
    prevTokenLabel: prev?.tokenLabel ?? null,
    currentTokenLabel: current?.tokenLabel ?? null,
    nextTokenLabel: next?.tokenLabel ?? null,
  }
}

function serviceError(message: string, statusCode: number): Error & { statusCode: number } {
  const err = new Error(message) as Error & { statusCode: number }
  err.statusCode = statusCode
  return err
}

function normalizeTime(value: string | null | undefined): string | null {
  if (!value) return null
  const match = /^(\d{2}:\d{2})/.exec(String(value))
  return match?.[1] ?? String(value)
}

function toDateOnly(value: string | Date): string {
  if (typeof value === 'string') {
    return value.slice(0, 10)
  }
  const y = value.getFullYear()
  const m = String(value.getMonth() + 1).padStart(2, '0')
  const d = String(value.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y!, m! - 1, d!)
}

function addDaysYmd(ymd: string, days: number): string {
  const date = parseYmd(ymd)
  date.setDate(date.getDate() + days)
  return toDateOnly(date)
}

function weekdayOfYmd(ymd: string): number {
  return parseYmd(ymd).getDay()
}

function dayOfMonthOfYmd(ymd: string): number {
  return parseYmd(ymd).getDate()
}

function weeksBetween(startYmd: string, cursorYmd: string): number {
  const ms = parseYmd(cursorYmd).getTime() - parseYmd(startYmd).getTime()
  return Math.floor(ms / (7 * 24 * 60 * 60 * 1000))
}

/** Date in days 1–7 of the month with the given weekday (JS Sunday=0). */
function firstWeekDateInMonth(year: number, monthIndex: number, weekday: number): string {
  for (let day = 1; day <= 7; day++) {
    const date = new Date(year, monthIndex, day)
    if (date.getDay() === weekday) return toDateOnly(date)
  }
  // Unreachable: days 1–7 always contain every weekday once.
  return toDateOnly(new Date(year, monthIndex, 1))
}

/** Same day-of-month in a month, or null if that date does not exist. */
function dateInMonthOrNull(year: number, monthIndex: number, dayOfMonth: number): string | null {
  const date = new Date(year, monthIndex, dayOfMonth)
  if (date.getFullYear() !== year || date.getMonth() !== monthIndex || date.getDate() !== dayOfMonth) {
    return null
  }
  return toDateOnly(date)
}

function iterateMonthStarts(fromYmd: string, toYmd: string): Array<{ year: number; monthIndex: number }> {
  const start = parseYmd(fromYmd)
  const end = parseYmd(toYmd)
  const months: Array<{ year: number; monthIndex: number }> = []
  let year = start.getFullYear()
  let monthIndex = start.getMonth()
  const endYear = end.getFullYear()
  const endMonth = end.getMonth()
  while (year < endYear || (year === endYear && monthIndex <= endMonth)) {
    months.push({ year, monthIndex })
    monthIndex += 1
    if (monthIndex > 11) {
      monthIndex = 0
      year += 1
    }
  }
  return months
}

export type EventRecurrence =
  | 'none'
  | 'weekly'
  | 'biweekly'
  | 'monthly_first_week'
  | 'monthly_by_date'

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h! * 60 + m!
}

function minutesToTime(total: number): string {
  const h = Math.floor(total / 60) % 24
  const m = total % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function addMinutesToTime(hhmm: string, minutes: number): string {
  return minutesToTime(timeToMinutes(hhmm) + minutes)
}

function mapEvent(row: eventRepo.CompanyEventRow): CompanyEventDto {
  const startsOn = toDateOnly(row.starts_on)
  let weekdays = eventRepo.parseWeekdays(row.weekdays)
  if (weekdays.length === 0) {
    weekdays = [weekdayOfYmd(startsOn)]
  }
  return {
    id: row.id,
    companyId: row.company_id,
    serviceId: row.service_id,
    serviceName: row.service_name,
    serviceImageUrl: null,
    staffImageUrl: null,
    attendeeImageUrl: null,
    serviceGalleryImages: [],
    spaceGalleryImages: [],
    formTemplateId: null,
    timeMode: row.time_mode,
    staffId: row.staff_id,
    staffDisplayName: null,
    attendeeUserId: row.attendee_user_id,
    attendeeDisplayName: null,
    attendeeEmail: null,
    spaceId: row.space_id,
    spaceName: row.space_name,
    startsOn,
    startTime: normalizeTime(row.start_time) ?? '00:00',
    endTime: normalizeTime(row.end_time) ?? '00:00',
    weekdays,
    recurrence: row.recurrence,
    recurrenceUntil: row.recurrence_until ? toDateOnly(row.recurrence_until) : null,
    excludedDates: eventRepo.parseExcludedDates(row.excluded_dates),
    additionalOccurrenceDates: eventRepo.parseAdditionalOccurrenceDates(row.additional_occurrence_dates),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  }
}

function firstGalleryUrl(images: EventGalleryImage[] | null | undefined): string | null {
  const url = images?.[0]?.url
  return typeof url === 'string' && url.trim() ? url : null
}

function normalizeAvatarUrl(url: string | null | undefined): string | null {
  if (!url?.trim()) return null
  return rewriteMediaFileUrl(url.trim())
}

async function enrichEventsWithPeopleImages(
  companyId: string,
  events: CompanyEventDto[],
): Promise<CompanyEventDto[]> {
  if (events.length === 0) return events

  const staffIds = events
    .map((event) => event.staffId)
    .filter((staffId): staffId is string => Boolean(staffId))
  const attendeeUserIds = events
    .map((event) => event.attendeeUserId)
    .filter((userId): userId is string => Boolean(userId))

  const staffRows = await staffRepo.findStaffByIds(companyId, staffIds)
  const staffUserIds = staffRows.map((row) => row.user_id)
  const contacts = await fetchUserContactsByIds([...staffUserIds, ...attendeeUserIds])
  const staffById = new Map(staffRows.map((row) => [row.id, row]))

  return events.map((event) => {
    const staffRow = event.staffId ? staffById.get(event.staffId) : undefined
    const staffIdentity = staffRow
      ? resolveIdentityDisplay(contacts.get(staffRow.user_id), 'Staff')
      : null
    const attendeeIdentity = event.attendeeUserId
      ? resolveIdentityDisplay(contacts.get(event.attendeeUserId), 'Customer')
      : null
    return {
      ...event,
      staffDisplayName: staffIdentity?.displayName ?? null,
      staffImageUrl: staffIdentity ? normalizeAvatarUrl(staffIdentity.avatarUrl) : null,
      attendeeDisplayName: attendeeIdentity?.displayName ?? null,
      attendeeEmail: attendeeIdentity?.email ?? null,
      attendeeImageUrl: attendeeIdentity
        ? normalizeAvatarUrl(attendeeIdentity.avatarUrl)
        : null,
    }
  })
}

function normalizeGalleryImages(
  images: { mediaId: string; url: string }[] | null | undefined,
): EventGalleryImage[] {
  if (!Array.isArray(images)) return []
  return images
    .filter(
      (entry): entry is EventGalleryImage =>
        Boolean(entry) &&
        typeof entry === 'object' &&
        typeof entry.mediaId === 'string' &&
        typeof entry.url === 'string',
    )
    .map((entry) => ({ ...entry, url: rewriteMediaFileUrl(entry.url) }))
}

/**
 * Resolve effective galleries for catalog entity ids (company gallery, else linked library inherit).
 */
async function resolveCatalogGalleries(
  companyId: string,
  kind: 'services' | 'spaces',
  ids: string[],
): Promise<Map<string, EventGalleryImage[]>> {
  const unique = [...new Set(ids.filter(Boolean))]
  const galleryById = new Map<string, EventGalleryImage[]>()
  if (unique.length === 0) return galleryById

  const rows = await catalogRepo.findByIds(companyId, kind, unique)
  const libraryIdsNeeded: string[] = []
  const entityIdToLibraryId = new Map<string, string>()

  for (const row of rows) {
    const mapped = catalogRepo.mapCatalogRow(kind, row) as {
      id: string
      bindingMode: 'linked' | 'forked' | 'custom'
      libraryEntityId: string | null
      galleryImages: EventGalleryImage[] | null
    }
    if (mapped.bindingMode === 'linked' && mapped.libraryEntityId && mapped.galleryImages == null) {
      libraryIdsNeeded.push(mapped.libraryEntityId)
      entityIdToLibraryId.set(mapped.id, mapped.libraryEntityId)
      galleryById.set(mapped.id, [])
      continue
    }
    galleryById.set(mapped.id, normalizeGalleryImages(mapped.galleryImages))
  }

  if (libraryIdsNeeded.length > 0) {
    try {
      const libraryItems = await listLibraryItemsByIds(kind, libraryIdsNeeded)
      const libraryById = new Map(libraryItems.map((item) => [item.id, item]))
      for (const [entityId, libraryId] of entityIdToLibraryId) {
        const lib = libraryById.get(libraryId)
        galleryById.set(entityId, normalizeGalleryImages(lib?.galleryImages))
      }
    } catch {
      // Keep empty galleries when Data library is unreachable.
    }
  }

  return galleryById
}

async function resolveServiceFormTemplateIds(
  companyId: string,
  serviceIds: string[],
): Promise<Map<string, string | null>> {
  const unique = [...new Set(serviceIds.filter(Boolean))]
  const formByServiceId = new Map<string, string | null>()
  if (unique.length === 0) return formByServiceId

  const rows = await catalogRepo.findByIds(companyId, 'services', unique)
  for (const row of rows) {
    const mapped = catalogRepo.mapCatalogRow('services', row) as {
      id: string
      formTemplateId?: string | null
    }
    formByServiceId.set(mapped.id, mapped.formTemplateId ?? null)
  }
  return formByServiceId
}

/** Resolve service/space galleries for event list/detail (company gallery, else linked library). */
async function enrichEventsWithServiceImages(
  companyId: string,
  events: CompanyEventDto[],
): Promise<CompanyEventDto[]> {
  if (events.length === 0) return events

  const serviceIds = events.map((e) => e.serviceId)
  const spaceIds = events.map((e) => e.spaceId).filter((id): id is string => Boolean(id))

  const [serviceGalleries, spaceGalleries, formByServiceId] = await Promise.all([
    resolveCatalogGalleries(companyId, 'services', serviceIds),
    resolveCatalogGalleries(companyId, 'spaces', spaceIds),
    resolveServiceFormTemplateIds(companyId, serviceIds),
  ])

  const withServiceImages = events.map((event) => {
    const serviceGalleryImages = serviceGalleries.get(event.serviceId) ?? []
    const spaceGalleryImages = event.spaceId
      ? (spaceGalleries.get(event.spaceId) ?? [])
      : []
    return {
      ...event,
      serviceGalleryImages,
      spaceGalleryImages,
      serviceImageUrl: firstGalleryUrl(serviceGalleryImages),
      formTemplateId: formByServiceId.get(event.serviceId) ?? null,
    }
  })

  return enrichEventsWithPeopleImages(companyId, withServiceImages)
}

/** Map a raw event row to DTO (shared by company + public catalog booking). */
export function mapEventRow(row: eventRepo.CompanyEventRow): CompanyEventDto {
  return mapEvent(row)
}

type ServiceTimeInfo = {
  id: string
  name: string
  timeMode: 'duration' | 'window'
  durationMinutes: number | null
  startTime: string | null
  endTime: string | null
}

async function loadService(
  companyId: string,
  serviceId: string,
  accessToken?: string,
): Promise<ServiceTimeInfo> {
  const row = await catalogRepo.findById(companyId, 'services', serviceId)
  if (!row) throw serviceError('Service not found', 404)
  const mapped = catalogRepo.mapCatalogRow('services', row) as {
    id: string
    name: string | null
    bindingMode: 'linked' | 'forked' | 'custom'
    libraryEntityId: string | null
    payload: {
      timeMode?: 'duration' | 'window'
      durationMinutes?: number | null
      startTime?: string | null
      endTime?: string | null
      name?: string
    } | null
  }

  const payload = mapped.payload
  if (payload) {
    return {
      id: mapped.id,
      name: mapped.name ?? payload.name ?? 'Service',
      timeMode: payload.timeMode === 'window' ? 'window' : 'duration',
      durationMinutes: payload.durationMinutes ?? null,
      startTime: normalizeTime(payload.startTime ?? null),
      endTime: normalizeTime(payload.endTime ?? null),
    }
  }

  // Linked rows store name/time on Data library only.
  if (mapped.bindingMode === 'linked' && mapped.libraryEntityId) {
    if (accessToken) {
      try {
        const library = await getLibraryService(mapped.libraryEntityId, accessToken)
        if (!library) throw serviceError('Linked library service not found', 404)
        return {
          id: mapped.id,
          name: library.name,
          timeMode: library.timeMode === 'window' ? 'window' : 'duration',
          durationMinutes: library.durationMinutes ?? null,
          startTime: normalizeTime(library.startTime ?? null),
          endTime: normalizeTime(library.endTime ?? null),
        }
      } catch (err) {
        if ((err as Error & { statusCode?: number }).statusCode) throw err
        throw serviceError(
          err instanceof Error ? err.message : 'Failed to load linked library service',
          502,
        )
      }
    }
    const libraryItems = await listLibraryItemsByIds('services', [mapped.libraryEntityId])
    const library = libraryItems[0]
    if (!library) throw serviceError('Linked library service not found', 404)
    return {
      id: mapped.id,
      name: library.name,
      timeMode: library.timeMode === 'window' ? 'window' : 'duration',
      durationMinutes: library.durationMinutes ?? null,
      startTime: normalizeTime(library.startTime ?? null),
      endTime: normalizeTime(library.endTime ?? null),
    }
  }

  throw serviceError('Service catalog data is incomplete', 400)
}

type SpaceInfo = {
  id: string
  name: string
}

async function loadSpace(
  companyId: string,
  spaceId: string,
  accessToken?: string,
): Promise<SpaceInfo> {
  const row = await catalogRepo.findById(companyId, 'spaces', spaceId)
  if (!row) throw serviceError('Space not found', 404)
  const mapped = catalogRepo.mapCatalogRow('spaces', row) as {
    id: string
    name: string | null
    bindingMode: 'linked' | 'forked' | 'custom'
    libraryEntityId: string | null
    payload: { name?: string } | null
  }

  const payloadName = mapped.payload?.name?.trim()
  const columnName = mapped.name?.trim()
  if (columnName || payloadName) {
    return {
      id: mapped.id,
      name: columnName || payloadName || 'Space',
    }
  }

  if (mapped.bindingMode === 'linked' && mapped.libraryEntityId) {
    if (!accessToken) {
      throw serviceError('Linked space requires an authenticated Data library lookup', 400)
    }
    try {
      const library = await getLibraryCatalogItem(
        'spaces',
        mapped.libraryEntityId,
        accessToken,
      )
      if (!library) throw serviceError('Linked library space not found', 404)
      return {
        id: mapped.id,
        name: library.name,
      }
    } catch (err) {
      if ((err as Error & { statusCode?: number }).statusCode) throw err
      throw serviceError(
        err instanceof Error ? err.message : 'Failed to load linked library space',
        502,
      )
    }
  }

  throw serviceError('Space catalog data is incomplete', 400)
}

async function loadStaffWithSchedule(companyId: string, staffId: string) {
  const staff = await staffRepo.findStaffById(companyId, staffId)
  if (!staff) throw serviceError('Staff not found', 404)
  const schedules = await staffRepo.listSchedulesByStaffIds([staffId])
  return { staff, schedules }
}

async function resolveEventStaff(
  companyId: string,
  staffId: string | null | undefined,
): Promise<{
  staffId: string | null
  staffDisplayName: string | null
  schedules: staffRepo.CompanyStaffScheduleRow[]
}> {
  const id = staffId?.trim()
  if (!id) {
    return { staffId: null, staffDisplayName: null, schedules: [] }
  }
  const { staff, schedules } = await loadStaffWithSchedule(companyId, id)
  return { staffId: staff.id, staffDisplayName: null, schedules }
}

function assertStaffWorksOnWeekdays(
  schedules: staffRepo.CompanyStaffScheduleRow[],
  weekdays: number[],
  startTime: string,
  endTime: string,
): void {
  for (const weekday of weekdays) {
    const day = schedules.find((s) => Number(s.day_of_week) === weekday)
    if (!day || !day.is_working) {
      throw serviceError(
        `Weekday ${weekday} is not a working day for this staff member`,
        400,
      )
    }
    const dayStart = normalizeTime(day.start_time)
    const dayEnd = normalizeTime(day.end_time)
    if (!dayStart || !dayEnd) {
      throw serviceError('Staff working hours are incomplete for a selected weekday', 400)
    }
    if (startTime < dayStart || endTime > dayEnd) {
      throw serviceError(
        'Event time must fall within staff working hours on every selected weekday',
        400,
      )
    }
  }
}

function resolveTimes(
  service: ServiceTimeInfo,
  bodyStartTime: string | undefined,
): { startTime: string; endTime: string } {
  if (service.timeMode === 'window') {
    if (!service.startTime || !service.endTime) {
      throw serviceError('Service specific time is incomplete', 400)
    }
    return { startTime: service.startTime, endTime: service.endTime }
  }
  if (!bodyStartTime) {
    throw serviceError('Start time is required for duration services', 400)
  }
  if (!service.durationMinutes || service.durationMinutes < 1) {
    throw serviceError('Service duration is incomplete', 400)
  }
  return {
    startTime: bodyStartTime,
    endTime: addMinutesToTime(bodyStartTime, service.durationMinutes),
  }
}

function resolveAttendee(
  timeMode: 'duration' | 'window',
  body: {
    attendee_user_id?: string | null
  },
): {
  attendee_user_id: string | null
} {
  if (timeMode === 'window') {
    return {
      attendee_user_id: null,
    }
  }
  const userId = body.attendee_user_id?.trim()
  if (!userId) {
    throw serviceError('Attendee is required for duration services', 400)
  }
  return {
    attendee_user_id: userId,
  }
}

async function resolveSpace(
  _timeMode: 'duration' | 'window',
  companyId: string,
  spaceId: string | null | undefined,
  accessToken?: string,
): Promise<{ space_id: string | null; space_name: string | null }> {
  const id = spaceId?.trim()
  if (!id) {
    return { space_id: null, space_name: null }
  }
  const space = await loadSpace(companyId, id, accessToken)
  return { space_id: space.id, space_name: space.name }
}

function timeRangesOverlapOnDay(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA < endB && startB < endA
}

export type SchedulingConflictInput = {
  staffId: string | null
  spaceId: string | null
  startsOn: string
  startTime: string
  endTime: string
  weekdays: number[]
  recurrence: CompanyEventDto['recurrence']
  recurrenceUntil: string | null
  excludedDates?: string[]
  ignoreEventId?: string
}

function provisionalEventDto(
  companyId: string,
  input: SchedulingConflictInput,
): CompanyEventDto {
  return {
    id: input.ignoreEventId ?? '__proposed__',
    companyId,
    serviceId: '',
    serviceName: '',
    serviceImageUrl: null,
    staffImageUrl: null,
    attendeeImageUrl: null,
    serviceGalleryImages: [],
    spaceGalleryImages: [],
    formTemplateId: null,
    timeMode: 'duration',
    staffId: input.staffId,
    staffDisplayName: null,
    attendeeUserId: null,
    attendeeDisplayName: null,
    attendeeEmail: null,
    spaceId: input.spaceId,
    spaceName: null,
    startsOn: input.startsOn,
    startTime: input.startTime,
    endTime: input.endTime,
    weekdays: input.weekdays,
    recurrence: input.recurrence,
    recurrenceUntil: input.recurrenceUntil,
    excludedDates: input.excludedDates ?? [],
    additionalOccurrenceDates: [],
    createdAt: '',
    updatedAt: '',
  }
}

/** Reject overlapping bookings for the same staff member or space. */
export async function assertSchedulingConflicts(
  companyId: string,
  input: SchedulingConflictInput,
): Promise<void> {
  const rangeEnd = input.recurrenceUntil ?? input.startsOn
  const proposedOccurrences = expandOccurrences(provisionalEventDto(companyId, input), input.startsOn, rangeEnd)
  if (proposedOccurrences.length === 0) return

  const rows = await eventRepo.listEventsByCompany(companyId)
  for (const row of rows) {
    if (input.ignoreEventId && row.id === input.ignoreEventId) continue
    const event = mapEventRow(row)
    const existingOccurrences = expandOccurrences(event, input.startsOn, rangeEnd)
    for (const proposed of proposedOccurrences) {
      for (const existing of existingOccurrences) {
        if (proposed.occurrenceDate !== existing.occurrenceDate) continue
        if (
          !timeRangesOverlapOnDay(
            proposed.startTime,
            proposed.endTime,
            existing.startTime,
            existing.endTime,
          )
        ) {
          continue
        }
        const existingStaff = existing.staffId
        if (input.staffId && existingStaff && input.staffId === existingStaff) {
          throw serviceError(
            'This time conflicts with another appointment for the same staff member',
            409,
          )
        }
        const existingSpace = existing.spaceId
        if (input.spaceId && existingSpace && input.spaceId === existingSpace) {
          throw serviceError('This time conflicts with another booking for the same space', 409)
        }
      }
    }
  }
}

function maxYmd(...values: string[]): string {
  return values.reduce((max, value) => (value > max ? value : max), values[0] ?? '')
}

function mergeAdditionalOccurrences(
  event: CompanyEventDto,
  results: CompanyEventOccurrenceDto[],
  fromYmd: string,
  toYmd: string,
  excluded: Set<string>,
): CompanyEventOccurrenceDto[] {
  const seen = new Set(results.map((row) => row.occurrenceDate))
  for (const date of event.additionalOccurrenceDates ?? []) {
    if (date < fromYmd || date > toYmd || excluded.has(date) || seen.has(date)) continue
    results.push(toOccurrence(event, date))
    seen.add(date)
  }
  results.sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate))
  return results
}

function durationSeriesEndYmd(event: CompanyEventDto, rangeToYmd: string): string {
  const additional = event.additionalOccurrenceDates ?? []
  const base =
    event.recurrenceUntil ??
    (event.recurrence === 'none' ? event.startsOn : rangeToYmd)
  return additional.length > 0 ? maxYmd(base, ...additional) : base
}

/** Calendar / schedule range — uses reconciled session dates for duration events when available. */
function expandEventOccurrencesForCalendarRange(
  event: CompanyEventDto,
  fromYmd: string,
  toYmd: string,
): CompanyEventOccurrenceDto[] {
  if (event.timeMode === 'duration') {
    const dates = event.sessionOccurrenceDates
    if (dates && dates.length > 0) {
      const excluded = new Set(event.excludedDates ?? [])
      return dates
        .filter(
          (occurrenceDate) =>
            occurrenceDate >= fromYmd &&
            occurrenceDate <= toYmd &&
            !excluded.has(occurrenceDate),
        )
        .map((occurrenceDate) => toOccurrence(event, occurrenceDate))
    }
  }
  return expandOccurrences(event, fromYmd, toYmd)
}

export function expandOccurrences(
  event: CompanyEventDto,
  fromYmd: string,
  toYmd: string,
): CompanyEventOccurrenceDto[] {
  const seriesStart = event.startsOn
  const additional = event.additionalOccurrenceDates ?? []
  const seriesEnd = durationSeriesEndYmd(event, toYmd)
  const rangeStart = seriesStart > fromYmd ? seriesStart : fromYmd
  const rangeEnd = seriesEnd < toYmd ? seriesEnd : toYmd
  if (rangeStart > rangeEnd && additional.every((d) => d < fromYmd || d > toYmd)) return []

  const excluded = new Set(event.excludedDates ?? [])

  function includeDate(occurrenceDate: string): boolean {
    return !excluded.has(occurrenceDate)
  }

  if (event.recurrence === 'none') {
    const dates = [...new Set([seriesStart, ...additional])].sort()
    const results = dates
      .filter(
        (occurrenceDate) =>
          occurrenceDate >= fromYmd &&
          occurrenceDate <= toYmd &&
          occurrenceDate <= seriesEnd &&
          includeDate(occurrenceDate),
      )
      .map((occurrenceDate) => toOccurrence(event, occurrenceDate))
    return results
  }

  if (event.recurrence === 'monthly_first_week') {
    const weekday =
      event.weekdays.length > 0 ? event.weekdays[0]! : weekdayOfYmd(seriesStart)
    const results: CompanyEventOccurrenceDto[] = []
    for (const { year, monthIndex } of iterateMonthStarts(seriesStart, seriesEnd)) {
      const occurrence = firstWeekDateInMonth(year, monthIndex, weekday)
      if (
        occurrence >= rangeStart &&
        occurrence <= rangeEnd &&
        occurrence >= seriesStart &&
        includeDate(occurrence)
      ) {
        results.push(toOccurrence(event, occurrence))
      }
    }
    return mergeAdditionalOccurrences(event, results, fromYmd, toYmd, excluded)
  }

  if (event.recurrence === 'monthly_by_date') {
    const dayOfMonth = dayOfMonthOfYmd(seriesStart)
    const results: CompanyEventOccurrenceDto[] = []
    for (const { year, monthIndex } of iterateMonthStarts(seriesStart, seriesEnd)) {
      const occurrence = dateInMonthOrNull(year, monthIndex, dayOfMonth)
      if (
        occurrence &&
        occurrence >= rangeStart &&
        occurrence <= rangeEnd &&
        occurrence >= seriesStart &&
        includeDate(occurrence)
      ) {
        results.push(toOccurrence(event, occurrence))
      }
    }
    return mergeAdditionalOccurrences(event, results, fromYmd, toYmd, excluded)
  }

  // weekly / biweekly — walk days in range matching weekdays
  const weekdays =
    event.weekdays.length > 0 ? new Set(event.weekdays) : new Set([weekdayOfYmd(seriesStart)])
  const results: CompanyEventOccurrenceDto[] = []
  let cursor = seriesStart
  while (cursor <= seriesEnd && cursor <= toYmd) {
    if (cursor >= fromYmd && weekdays.has(weekdayOfYmd(cursor)) && includeDate(cursor)) {
      if (event.recurrence === 'biweekly' && weeksBetween(seriesStart, cursor) % 2 !== 0) {
        cursor = addDaysYmd(cursor, 1)
        continue
      }
      results.push(toOccurrence(event, cursor))
    }
    cursor = addDaysYmd(cursor, 1)
  }
  return mergeAdditionalOccurrences(event, results, fromYmd, toYmd, excluded)
}

async function reconcileDurationAdditionalDates(
  companyId: string,
  event: CompanyEventDto,
): Promise<CompanyEventDto> {
  const dbDates = await eventRepo.listDistinctOccurrenceDatesForEvent(companyId, event.id)
  const seriesOnly = expandOccurrences(
    { ...event, additionalOccurrenceDates: [] },
    '1970-01-01',
    '2099-12-31',
  ).map((row) => row.occurrenceDate)
  const seriesSet = new Set(seriesOnly)
  const extraFromDb = dbDates.filter((date) => !seriesSet.has(date))
  const mergedAdditional = [...new Set([...(event.additionalOccurrenceDates ?? []), ...extraFromDb])]
    .filter((date) => date !== event.startsOn)
    .sort()
  const previous = event.additionalOccurrenceDates ?? []
  const changed =
    mergedAdditional.length !== previous.length ||
    mergedAdditional.some((date, index) => date !== previous[index])
  if (changed) {
    await eventRepo.updateEvent(companyId, event.id, {
      additional_occurrence_dates: mergedAdditional,
    })
    return { ...event, additionalOccurrenceDates: mergedAdditional }
  }
  return { ...event, additionalOccurrenceDates: mergedAdditional }
}

async function finishEventDtoForClient(
  companyId: string,
  event: CompanyEventDto,
): Promise<CompanyEventDto> {
  let next = event
  if (event.timeMode === 'duration') {
    next = await reconcileDurationAdditionalDates(companyId, event)
  }
  const sessionOccurrenceDates = expandOccurrences(next, '1970-01-01', '2099-12-31').map(
    (row) => row.occurrenceDate,
  )
  const pendingOccurrenceDates = await sessionRunRepo.listPendingOccurrenceDatesForEvent(
    companyId,
    next.id,
  )
  return { ...next, sessionOccurrenceDates, pendingOccurrenceDates }
}

async function finishDurationEventsForClient(
  events: CompanyEventDto[],
): Promise<CompanyEventDto[]> {
  return Promise.all(
    events.map((event) =>
      event.timeMode === 'duration' ? finishEventDtoForClient(event.companyId, event) : event,
    ),
  )
}

async function attachAttendeeGroupedDurationEvents(
  companyId: string,
  event: CompanyEventDto,
): Promise<CompanyEventDto> {
  if (event.timeMode !== 'duration' || !event.attendeeUserId) return event
  const siblingRows = await eventRepo.listDurationEventsForAttendee(companyId, event.attendeeUserId)
  if (siblingRows.length <= 1) return event
  const enriched = await enrichEventsWithServiceImages(companyId, siblingRows.map(mapEvent))
  const attendeeGroupedEvents = await finishDurationEventsForClient(enriched)
  return { ...event, attendeeGroupedEvents }
}

function durationEventHasOccurrenceOnDate(event: CompanyEventDto, occurrenceDate: string): boolean {
  return expandOccurrences(event, occurrenceDate, occurrenceDate).some(
    (row) => row.occurrenceDate === occurrenceDate,
  )
}

async function ensureOccurrenceSessionRun(
  companyId: string,
  event: CompanyEventDto,
  occurrenceDate: string,
  opts?: {
    status?: SessionRunStatus
    startTime?: string
    endTime?: string
  },
): Promise<void> {
  const status = opts?.status ?? 'scheduled'
  await insertSessionRunIfMissing(companyId, event.id, occurrenceDate, status)
  const run = await sessionRunRepo.findRunForSession(companyId, event.id, occurrenceDate)
  if (!run) return
  const sessionStart = opts?.startTime ?? event.startTime
  const sessionEnd = opts?.endTime ?? event.endTime
  const patch: {
    status?: SessionRunStatus
    scheduled_start_time?: string | null
    scheduled_end_time?: string | null
  } = {}
  if (sessionStart !== event.startTime || sessionEnd !== event.endTime) {
    patch.scheduled_start_time = sessionStart
    patch.scheduled_end_time = sessionEnd
  }
  if (run.status !== status) {
    patch.status = status
  }
  if (Object.keys(patch).length > 0) {
    await sessionRunRepo.updateRun(run.id, patch)
  }
}

async function insertSessionRunIfMissing(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
  status: SessionRunStatus,
): Promise<void> {
  const existing = await sessionRunRepo.findRunForSession(companyId, eventId, occurrenceDate)
  if (existing) return
  try {
    await sessionRunRepo.insertRun({
      id: nanoid(),
      company_id: companyId,
      event_id: eventId,
      occurrence_date: occurrenceDate,
      status,
    })
  } catch (err) {
    const code = (err as { code?: string }).code
    if (code === 'ER_DUP_ENTRY') return
    throw err
  }
}

async function appendDurationSessionToSeries(
  companyId: string,
  existing: CompanyEventDto,
  occurrenceDate: string,
  conflict: SchedulingConflictInput,
  options?: {
    sessionRunStatus?: SessionRunStatus
    sessionStartTime?: string
    sessionEndTime?: string
  },
): Promise<CompanyEventDto> {
  if (durationEventHasOccurrenceOnDate(existing, occurrenceDate)) {
    throw serviceError('This date is already booked for this attendee', 409)
  }
  await assertSchedulingConflicts(companyId, { ...conflict, ignoreEventId: existing.id })
  if (existing.staffId) {
    await assertStaffNotOnLeaveForDates(companyId, existing.staffId, [occurrenceDate])
  }
  await assertServiceDayHasNoStaffLeaveIssue(companyId, existing.serviceId, occurrenceDate)

  const additional = [...new Set([...(existing.additionalOccurrenceDates ?? []), occurrenceDate])]
    .filter((date) => date !== existing.startsOn)
    .sort()

  const updated = await eventRepo.updateEvent(companyId, existing.id, {
    additional_occurrence_dates: additional,
  })
  if (!updated) throw serviceError('Event not found', 404)

  if (options?.sessionRunStatus === 'pending') {
    await insertSessionRunIfMissing(companyId, existing.id, occurrenceDate, 'pending')
  } else {
    await ensureOccurrenceSessionRun(companyId, existing, occurrenceDate, {
      status: 'scheduled',
      startTime: options?.sessionStartTime ?? conflict.startTime,
      endTime: options?.sessionEndTime ?? conflict.endTime,
    })
  }

  const refreshed = await getCompanyEvent(companyId, existing.id)
  const service = await loadService(companyId, existing.serviceId)
  if (service.durationMinutes) {
    notifyAppointmentBooked({
      companyId,
      event: refreshed,
      durationMinutes: service.durationMinutes,
    })
    void notifyAppointmentBookedInApp({
      companyId,
      eventId: refreshed.id,
      serviceName: refreshed.serviceName,
      staffId: refreshed.staffId,
      attendeeDisplayName: refreshed.attendeeDisplayName,
    }).catch((err) => {
      console.error('[companyEvent] in-app appointment booked notify failed:', err)
    })
  }
  return refreshed
}

/** Merge duplicate duration rows (same service + attendee) so reads/writes use one canonical event. */
async function resolveConsolidatedDurationEventId(
  companyId: string,
  eventId: string,
): Promise<string> {
  const allRows = await eventRepo.listEventsByCompany(companyId)
  const target = allRows.find((row) => row.id === eventId)
  if (!target || target.time_mode !== 'duration' || !target.attendee_user_id) {
    return eventId
  }
  const siblings = allRows.filter(
    (row) =>
      row.time_mode === 'duration' &&
      row.attendee_user_id === target.attendee_user_id &&
      row.service_id === target.service_id,
  )
  if (siblings.length <= 1) return eventId

  await consolidateDuplicateDurationEvents(companyId, allRows)

  const afterRows = await eventRepo.listEventsByCompany(companyId)
  const survivors = afterRows.filter(
    (row) =>
      row.time_mode === 'duration' &&
      row.attendee_user_id === target.attendee_user_id &&
      row.service_id === target.service_id,
  )
  survivors.sort((a, b) => {
    const byStart = toDateOnly(a.starts_on).localeCompare(toDateOnly(b.starts_on))
    if (byStart !== 0) return byStart
    return a.created_at.getTime() - b.created_at.getTime()
  })
  return survivors[0]?.id ?? eventId
}

async function consolidateDuplicateDurationEvents(
  companyId: string,
  rows: eventRepo.CompanyEventRow[],
): Promise<eventRepo.CompanyEventRow[]> {
  const durationRows = rows.filter((row) => row.time_mode === 'duration' && row.attendee_user_id)
  const otherRows = rows.filter((row) => row.time_mode !== 'duration' || !row.attendee_user_id)
  const groups = new Map<string, eventRepo.CompanyEventRow[]>()

  for (const row of durationRows) {
    const key = `${row.service_id}|${row.attendee_user_id}`
    const bucket = groups.get(key) ?? []
    bucket.push(row)
    groups.set(key, bucket)
  }

  const merged: eventRepo.CompanyEventRow[] = [...otherRows]
  for (const group of groups.values()) {
    if (group.length <= 1) {
      merged.push(group[0]!)
      continue
    }
    group.sort((a, b) => {
      const byStart = toDateOnly(a.starts_on).localeCompare(toDateOnly(b.starts_on))
      if (byStart !== 0) return byStart
      return a.created_at.getTime() - b.created_at.getTime()
    })
    const primary = group[0]!
    const primaryDto = mapEvent(primary)
    let additional = eventRepo.parseAdditionalOccurrenceDates(primary.additional_occurrence_dates)
    const knownDates = new Set(
      expandOccurrences(primaryDto, '1970-01-01', '2099-12-31').map((item) => item.occurrenceDate),
    )

    for (const sibling of group.slice(1)) {
      const siblingDto = mapEvent(sibling)
      for (const occurrence of expandOccurrences(siblingDto, '1970-01-01', '2099-12-31')) {
        const date = occurrence.occurrenceDate
        if (knownDates.has(date)) continue
        knownDates.add(date)
        if (date !== primaryDto.startsOn) additional.push(date)
      }
      await eventRepo.reassignSessionChildren(companyId, sibling.id, primary.id)
      await eventRepo.deleteEvent(companyId, sibling.id)
    }

    additional = [...new Set(additional)].sort()
    if (additional.length > 0) {
      await eventRepo.updateEvent(companyId, primary.id, {
        additional_occurrence_dates: additional,
      })
      primary.additional_occurrence_dates = JSON.stringify(additional)
    }
    if (primary.time_mode === 'duration') {
      const dto = mapEvent(primary)
      const reconciled = await reconcileDurationAdditionalDates(companyId, dto)
      primary.additional_occurrence_dates = JSON.stringify(reconciled.additionalOccurrenceDates)
    }
    merged.push(primary)
  }

  return merged.sort((a, b) => {
    const byStart = toDateOnly(b.starts_on).localeCompare(toDateOnly(a.starts_on))
    if (byStart !== 0) return byStart
    return String(a.start_time).localeCompare(String(b.start_time))
  })
}

function toOccurrence(event: CompanyEventDto, occurrenceDate: string): CompanyEventOccurrenceDto {
  return {
    ...event,
    occurrenceDate,
    start: `${occurrenceDate}T${event.startTime}:00`,
    end: `${occurrenceDate}T${event.endTime}:00`,
    title: event.serviceName,
    runStatus: 'scheduled',
    scheduleChanged: false,
    scheduleChangeKind: null,
    originalStartTime: event.startTime,
    originalEndTime: event.endTime,
    sessionCancelled: false,
    effectiveStaffId: event.staffId ?? '',
    effectiveStaffDisplayName: event.staffDisplayName ?? '',
    sessionIssue: null,
  }
}

function scheduleChangeKindFor(
  originalStart: string,
  newStart: string,
): SessionScheduleChangeKind | null {
  const delta = timeToMinutes(newStart) - timeToMinutes(originalStart)
  if (delta > 0) return 'delayed'
  if (delta < 0) return 'early'
  return null
}

function applyOccurrenceScheduleOverride(
  item: CompanyEventOccurrenceDto,
  run: sessionRunRepo.CompanyEventSessionRunRow | undefined,
): CompanyEventOccurrenceDto {
  const originalStartTime = item.originalStartTime || item.startTime
  const originalEndTime = item.originalEndTime || item.endTime

  if (!run) {
    return {
      ...item,
      runStatus: 'scheduled',
      scheduleChanged: false,
      scheduleChangeKind: null,
      originalStartTime,
      originalEndTime,
      sessionCancelled: false,
      effectiveStaffId: item.staffId ?? '',
      effectiveStaffDisplayName: item.staffDisplayName ?? '',
      sessionIssue: null,
    }
  }

  const scheduledStart = normalizeTime(run.scheduled_start_time)
  const scheduledEnd = normalizeTime(run.scheduled_end_time)
  const scheduleChanged = Boolean(scheduledStart && scheduledEnd)
  const startTime = scheduleChanged ? scheduledStart! : originalStartTime
  const endTime = scheduleChanged ? scheduledEnd! : originalEndTime
  const scheduleChangeKind = scheduleChanged
    ? scheduleChangeKindFor(originalStartTime, startTime)
    : null

  return {
    ...item,
    startTime,
    endTime,
    start: `${item.occurrenceDate}T${startTime}:00`,
    end: `${item.occurrenceDate}T${endTime}:00`,
    runStatus: run.status,
    scheduleChanged,
    scheduleChangeKind,
    originalStartTime,
    originalEndTime,
    sessionCancelled: isRunCancelled(run),
    effectiveStaffId: effectiveStaffId(item.staffId, run),
    effectiveStaffDisplayName: item.staffDisplayName ?? '',
    sessionIssue: isRunCancelled(run) ? 'cancelled' : null,
  }
}

function occurrenceSessionKey(eventId: string, occurrenceDate: string): string {
  return `${eventId}:${occurrenceDate}`
}

async function attachOccurrenceSessionWorkflow(
  companyId: string,
  occurrences: CompanyEventOccurrenceDto[],
  from: string,
  to: string,
  runByKey: Map<string, sessionRunRepo.CompanyEventSessionRunRow>,
): Promise<CompanyEventOccurrenceDto[]> {
  if (occurrences.length === 0) return occurrences
  const eventIds = [...new Set(occurrences.map((item) => item.id))]
  const [tokenRows, checkInRows] = await Promise.all([
    sessionTokenRepo.listTokensForEventsInRange(companyId, eventIds, from, to),
    sessionCheckInRepo.listCheckInsForEventsInRange(companyId, eventIds, from, to),
  ])
  const tokensByKey = new Map<string, sessionTokenRepo.CompanyEventSessionTokenRow[]>()
  for (const row of tokenRows) {
    const key = occurrenceSessionKey(row.event_id, toDateOnly(row.occurrence_date))
    const list = tokensByKey.get(key) ?? []
    list.push(row)
    tokensByKey.set(key, list)
  }
  const checkedInByKey = new Map<string, Set<string>>()
  for (const row of checkInRows) {
    const key = occurrenceSessionKey(row.event_id, toDateOnly(row.occurrence_date))
    const set = checkedInByKey.get(key) ?? new Set<string>()
    set.add(row.user_id)
    checkedInByKey.set(key, set)
  }

  const serviceIds = [...new Set(occurrences.map((item) => item.serviceId))]
  const defsByService = new Map<string, WorkflowStepDef[]>()
  await Promise.all(
    serviceIds.map(async (serviceId) => {
      defsByService.set(serviceId, await loadWorkflowStepDefs(companyId, serviceId))
    }),
  )

  return occurrences.map((item) => {
    const key = occurrenceSessionKey(item.id, item.occurrenceDate)
    const run = runByKey.get(key)
    const sessionWorkflowProgress = buildSessionListWorkflowProgress(
      defsByService.get(item.serviceId) ?? [],
      {
        tokens: tokensByKey.get(key) ?? [],
        run: run
          ? { status: run.status, currentTokenId: run.current_token_id }
          : null,
        checkedInUserIds: checkedInByKey.get(key) ?? new Set(),
      },
    )
    if (!sessionWorkflowProgress) return item
    return { ...item, sessionWorkflowProgress }
  })
}

async function attachOccurrenceRunStatuses(
  occurrences: CompanyEventOccurrenceDto[],
  from: string,
  to: string,
): Promise<CompanyEventOccurrenceDto[]> {
  if (occurrences.length === 0) return occurrences
  const eventIds = [...new Set(occurrences.map((item) => item.id))]
  const runs = await sessionRunRepo.listRunsForEventsInRange(eventIds, from, to)
  const runByKey = new Map(
    runs.map((row) => [occurrenceSessionKey(row.event_id, toDateOnly(row.occurrence_date)), row]),
  )
  const withSchedule = occurrences.map((item) =>
    applyOccurrenceScheduleOverride(item, runByKey.get(occurrenceSessionKey(item.id, item.occurrenceDate))),
  )
  const companyId = withSchedule[0]?.companyId
  if (!companyId) return withSchedule

  const staffIds = [
    ...new Set(withSchedule.map((item) => item.effectiveStaffId).filter(Boolean)),
  ]
  const leaveByStaff = await loadApprovedLeaveDatesByStaff(companyId, staffIds, from, to)
  const staffRows = await staffRepo.findStaffByIds(companyId, staffIds)
  const staffContacts = await fetchUserContactsByIds(staffRows.map((row) => row.user_id))
  const staffNameById = new Map(
    staffRows.map((row) => [
      row.id,
      resolveIdentityDisplay(staffContacts.get(row.user_id), 'Staff').displayName,
    ]),
  )
  const staffAvatarById = new Map(
    staffRows.map((row) => [
      row.id,
      normalizeAvatarUrl(
        resolveIdentityDisplay(staffContacts.get(row.user_id), 'Staff').avatarUrl,
      ),
    ]),
  )

  const withIssues = withSchedule.map((item) => {
    const displayName =
      staffNameById.get(item.effectiveStaffId) ??
      (item.effectiveStaffId === item.staffId ? item.staffDisplayName : item.staffDisplayName)
    const staffOnLeave = staffOnApprovedLeave(
      leaveByStaff,
      item.effectiveStaffId,
      item.occurrenceDate,
    )
    return {
      ...item,
      effectiveStaffDisplayName: displayName ?? '',
      staffImageUrl: staffAvatarById.get(item.effectiveStaffId) ?? item.staffImageUrl ?? null,
      sessionIssue: resolveSessionIssue({
        cancelled: item.sessionCancelled,
        staffOnLeave,
      }),
    }
  })

  return attachOccurrenceSessionWorkflow(companyId, withIssues, from, to, runByKey)
}

function occurrenceCheckInKey(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
): string {
  return `${companyId}:${eventId}:${occurrenceDate}`
}

async function attachViewerBookedCheckInStatus(
  occurrences: CompanyEventOccurrenceDto[],
  userId: string,
  tokenDatesByEventId: Map<string, Set<string>>,
  from: string,
  to: string,
): Promise<CompanyEventOccurrenceDto[]> {
  if (occurrences.length === 0) return occurrences

  const subjectKeys = new Set<string>()
  for (const item of occurrences) {
    const isAttendee = item.attendeeUserId === userId
    const hasToken = tokenDatesByEventId.get(item.id)?.has(item.occurrenceDate) ?? false
    if (isAttendee || hasToken) {
      subjectKeys.add(occurrenceCheckInKey(item.companyId, item.id, item.occurrenceDate))
    }
  }
  if (subjectKeys.size === 0) return occurrences

  const eventIds = [...new Set(occurrences.map((item) => item.id))]
  const checkInRows = await sessionCheckInRepo.listCheckInsForUserEventsInRange(
    userId,
    eventIds,
    from,
    to,
  )
  const checkedInKeys = new Set(
    checkInRows.map((row) =>
      occurrenceCheckInKey(row.company_id, row.event_id, toDateOnly(row.occurrence_date)),
    ),
  )

  return occurrences.map((item) => {
    const isAttendee = item.attendeeUserId === userId
    const hasToken = tokenDatesByEventId.get(item.id)?.has(item.occurrenceDate) ?? false
    if (!isAttendee && !hasToken) return item
    const key = occurrenceCheckInKey(item.companyId, item.id, item.occurrenceDate)
    return {
      ...item,
      viewerCheckedIn: checkedInKeys.has(key),
    }
  })
}

export type CatalogSessionItemDto = {
  eventId: string
  occurrenceDate: string
  startTime: string
  endTime: string
  serviceName: string
  companyId: string
  spaceId: string | null
  spaceName: string | null
  scheduleChanged: boolean
  scheduleChangeKind: SessionScheduleChangeKind | null
  originalStartTime: string
  originalEndTime: string
}

export function parseSessionDateRange(
  from?: unknown,
  to?: unknown,
): { from: string; to: string } | null {
  const today = toDateOnly(new Date())
  const start = typeof from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : today
  const end = typeof to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : addDaysYmd(today, 30)
  if (end < start) return null
  return { from: start, to: end }
}

export async function buildWindowSessionItems(
  companyId: string,
  serviceId: string,
  from: string,
  to: string,
): Promise<CatalogSessionItemDto[]> {
  const eventRows = await eventRepo.listWindowEventsByService(companyId, serviceId)
  const occurrences: CompanyEventOccurrenceDto[] = []
  for (const eventRow of eventRows) {
    const event = mapEventRow(eventRow)
    occurrences.push(...expandOccurrences(event, from, to))
  }
  const withOverrides = await attachOccurrenceRunStatuses(occurrences, from, to)
  const blockedServiceDays = new Set(
    withOverrides
      .filter((occurrence) => occurrence.sessionIssue === 'staff_leave')
      .map((occurrence) => `${occurrence.serviceId}:${occurrence.occurrenceDate}`),
  )
  const bookable = withOverrides.filter(
    (occurrence) =>
      !occurrence.sessionIssue &&
      !blockedServiceDays.has(`${occurrence.serviceId}:${occurrence.occurrenceDate}`),
  )
  const items: CatalogSessionItemDto[] = bookable.map((occurrence) => ({
    eventId: occurrence.id,
    occurrenceDate: occurrence.occurrenceDate,
    startTime: occurrence.startTime,
    endTime: occurrence.endTime,
    serviceName: occurrence.serviceName,
    companyId: occurrence.companyId,
    spaceId: occurrence.spaceId,
    spaceName: occurrence.spaceName,
    scheduleChanged: occurrence.scheduleChanged,
    scheduleChangeKind: occurrence.scheduleChangeKind,
    originalStartTime: occurrence.originalStartTime,
    originalEndTime: occurrence.originalEndTime,
  }))

  items.sort((a, b) => {
    const byDate = a.occurrenceDate.localeCompare(b.occurrenceDate)
    if (byDate !== 0) return byDate
    return a.startTime.localeCompare(b.startTime)
  })

  return items
}

function memberCanSeeOccurrence(
  item: CompanyEventOccurrenceDto,
  userId: string,
  access: eventRepo.MemberStaffCalendarAccess,
): boolean {
  if (item.attendeeUserId === userId) return true
  if (!access.staffId) return false
  if (access.workflowServiceIds.has(item.serviceId)) return true
  return item.effectiveStaffId === access.staffId
}

function seriesEndYmd(event: CompanyEventDto, openEndedFallback: string): string {
  const base =
    event.recurrenceUntil ?? (event.recurrence === 'none' ? event.startsOn : openEndedFallback)
  const additional = event.additionalOccurrenceDates ?? []
  return additional.length > 0 ? maxYmd(base, ...additional) : base
}

function pickListStatusOccurrence(
  event: CompanyEventDto,
  today: string,
): CompanyEventOccurrenceDto | null {
  const now = new Date()
  const horizon = addDaysYmd(today, 365)
  const seriesEnd = seriesEndYmd(event, horizon)
  const all = expandOccurrences(event, event.startsOn, seriesEnd)
  const upcomingOrInProgress = all.filter((occurrence) => new Date(occurrence.end) > now)
  if (upcomingOrInProgress.length > 0) return upcomingOrInProgress[0]!
  return all[all.length - 1] ?? null
}

async function attachSeriesListSessionStatus(
  events: CompanyEventDto[],
): Promise<CompanyEventDto[]> {
  if (events.length === 0) return events
  const today = toDateOnly(new Date())
  const candidates: CompanyEventOccurrenceDto[] = []
  for (const event of events) {
    const occurrence = pickListStatusOccurrence(event, today)
    if (occurrence) candidates.push(occurrence)
  }
  if (candidates.length === 0) return events

  const minDate = candidates.reduce(
    (min, item) => (item.occurrenceDate < min ? item.occurrenceDate : min),
    candidates[0]!.occurrenceDate,
  )
  const maxDate = candidates.reduce(
    (max, item) => (item.occurrenceDate > max ? item.occurrenceDate : max),
    candidates[0]!.occurrenceDate,
  )
  const decorated = await attachOccurrenceRunStatuses(candidates, minDate, maxDate)
  const byEventId = new Map(decorated.map((item) => [item.id, item]))

  return events.map((event) => {
    const occurrence = byEventId.get(event.id)
    if (!occurrence) return event
    return {
      ...event,
      listSessionStatus: {
        occurrenceDate: occurrence.occurrenceDate,
        runStatus: occurrence.runStatus,
        sessionIssue: occurrence.sessionIssue ?? null,
        sessionWorkflowProgress: occurrence.sessionWorkflowProgress ?? null,
      },
    }
  })
}

export async function listCompanyEvents(
  companyId: string,
  opts: {
    q?: string
    page?: number
    pageSize?: number
    from?: string
    to?: string
    viewer: EventViewer
  },
): Promise<{
  items: CompanyEventDto[] | CompanyEventOccurrenceDto[]
  total: number
  page: number
  pageSize: number
  mode: 'series' | 'occurrences'
}> {
  const rawRows =
    opts.viewer.role === 'member'
      ? await eventRepo.listEventsForMember(companyId, opts.viewer.userId)
      : await eventRepo.listEventsByCompany(companyId)
  const rows = await consolidateDuplicateDurationEvents(companyId, rawRows)
  let series = await enrichEventsWithServiceImages(companyId, rows.map(mapEvent))

  const q = opts.q?.trim().toLowerCase()
  if (q) {
    series = series.filter(
      (e) =>
        e.serviceName.toLowerCase().includes(q) ||
        (e.staffDisplayName?.toLowerCase().includes(q) ?? false) ||
        (e.attendeeDisplayName?.toLowerCase().includes(q) ?? false) ||
        (e.spaceName?.toLowerCase().includes(q) ?? false),
    )
  }

  if (opts.from && opts.to) {
    const seriesReady = await finishDurationEventsForClient(series)
    const occurrences = seriesReady.flatMap((e) =>
      expandEventOccurrencesForCalendarRange(e, opts.from!, opts.to!),
    )
    occurrences.sort((a, b) => a.start.localeCompare(b.start))
    const withStatus = await attachOccurrenceRunStatuses(occurrences, opts.from, opts.to)
    let visible =
      opts.viewer.role === 'company_admin'
        ? withStatus
        : withStatus.filter((item) => !item.sessionIssue)
    if (opts.viewer.role === 'member') {
      const access = await eventRepo.loadMemberStaffCalendarAccess(
        companyId,
        opts.viewer.userId,
      )
      visible = visible.filter((item) =>
        memberCanSeeOccurrence(item, opts.viewer.userId, access),
      )
    }
    return {
      items: visible,
      total: visible.length,
      page: 1,
      pageSize: visible.length || 20,
      mode: 'occurrences',
    }
  }

  const page = opts.page ?? 1
  const pageSize = opts.pageSize ?? 20
  const start = (page - 1) * pageSize
  const pageItems = series.slice(start, start + pageSize)
  const withTokens = await attachWindowTokenUsers(pageItems)
  const withSessionDates = await finishDurationEventsForClient(withTokens)
  return {
    items: await attachSeriesListSessionStatus(withSessionDates),
    total: series.length,
    page,
    pageSize,
    mode: 'series',
  }
}

/**
 * Users assigned to a Specific time event by an issued token.
 * Personal lists pass `onlyUserId` so other customers' identities stay off the payload.
 */
async function attachWindowTokenUsers(
  events: CompanyEventDto[],
  onlyUserId?: string,
): Promise<CompanyEventDto[]> {
  const windowIds = events.filter((event) => event.timeMode === 'window').map((event) => event.id)
  if (windowIds.length === 0) return events

  const pairs = await sessionTokenRepo.listDistinctUsersForEvents(windowIds, onlyUserId)
  const contacts = await fetchUserContactsByIds(pairs.map((pair) => pair.user_id))
  const byEvent = new Map<string, EventTokenUserDto[]>()
  for (const pair of pairs) {
    const identity = resolveIdentityDisplay(contacts.get(pair.user_id), 'Customer')
    const list = byEvent.get(pair.event_id) ?? []
    list.push({
      userId: pair.user_id,
      displayName: identity.displayName,
      avatarUrl: normalizeAvatarUrl(identity.avatarUrl),
    })
    byEvent.set(pair.event_id, list)
  }
  for (const list of byEvent.values()) {
    list.sort((a, b) => a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' }))
  }

  return events.map((event) => {
    if (event.timeMode !== 'window') return event
    return { ...event, tokenUsers: byEvent.get(event.id) ?? [] }
  })
}

async function enrichEventsAcrossCompanies(events: CompanyEventDto[]): Promise<CompanyEventDto[]> {
  if (events.length === 0) return events
  const byCompany = new Map<string, CompanyEventDto[]>()
  for (const event of events) {
    const list = byCompany.get(event.companyId) ?? []
    list.push(event)
    byCompany.set(event.companyId, list)
  }
  const enriched: CompanyEventDto[] = []
  for (const [companyId, companyEvents] of byCompany) {
    enriched.push(...(await enrichEventsWithServiceImages(companyId, companyEvents)))
  }
  // Preserve original order
  const byId = new Map(enriched.map((e) => [e.id, e]))
  return events.map((e) => byId.get(e.id) ?? e)
}

/**
 * Default User personal calendar: events where the user is the attendee
 * or holds a session token (any company).
 */
export async function listMyBookedEvents(
  userId: string,
  opts: { q?: string; page?: number; pageSize?: number; from?: string; to?: string },
): Promise<{
  items: CompanyEventDto[] | CompanyEventOccurrenceDto[]
  total: number
  page: number
  pageSize: number
  mode: 'series' | 'occurrences'
}> {
  const rawRows = await eventRepo.listEventsForUserBookings(userId)
  const byCompany = new Map<string, eventRepo.CompanyEventRow[]>()
  for (const row of rawRows) {
    const bucket = byCompany.get(row.company_id) ?? []
    bucket.push(row)
    byCompany.set(row.company_id, bucket)
  }
  const rows: eventRepo.CompanyEventRow[] = []
  for (const [companyId, companyRows] of byCompany) {
    rows.push(...(await consolidateDuplicateDurationEvents(companyId, companyRows)))
  }
  rows.sort((a, b) => {
    const byStart = toDateOnly(b.starts_on).localeCompare(toDateOnly(a.starts_on))
    if (byStart !== 0) return byStart
    return String(a.start_time).localeCompare(String(b.start_time))
  })
  let series = await enrichEventsAcrossCompanies(rows.map(mapEvent))

  const q = opts.q?.trim().toLowerCase()
  if (q) {
    series = series.filter(
      (e) =>
        e.serviceName.toLowerCase().includes(q) ||
        (e.staffDisplayName?.toLowerCase().includes(q) ?? false) ||
        (e.attendeeDisplayName?.toLowerCase().includes(q) ?? false) ||
        (e.spaceName?.toLowerCase().includes(q) ?? false),
    )
  }

  if (opts.from && opts.to) {
    const seriesReady = await finishDurationEventsForClient(series)
    const occurrences: CompanyEventOccurrenceDto[] = []
    const tokenDatesByEventId = new Map<string, Set<string>>()
    for (const event of seriesReady) {
      const expanded = expandEventOccurrencesForCalendarRange(event, opts.from, opts.to)
      if (event.attendeeUserId === userId) {
        occurrences.push(...expanded)
        continue
      }
      const tokenDates = new Set(
        await sessionTokenRepo.listOccurrenceDatesForUserEvent(userId, event.id),
      )
      tokenDatesByEventId.set(event.id, tokenDates)
      occurrences.push(...expanded.filter((o) => tokenDates.has(o.occurrenceDate)))
    }
    occurrences.sort((a, b) => a.start.localeCompare(b.start))
    const withStatus = await attachOccurrenceRunStatuses(occurrences, opts.from, opts.to)
    const withCheckIn = await attachViewerBookedCheckInStatus(
      withStatus,
      userId,
      tokenDatesByEventId,
      opts.from,
      opts.to,
    )
    return {
      items: withCheckIn,
      total: withCheckIn.length,
      page: 1,
      pageSize: withCheckIn.length || 20,
      mode: 'occurrences',
    }
  }

  const page = opts.page ?? 1
  const pageSize = opts.pageSize ?? 20
  const start = (page - 1) * pageSize
  const pageItems = series.slice(start, start + pageSize)
  const withSessionDates = await finishDurationEventsForClient(pageItems)
  const withTokens = await attachWindowTokenUsers(withSessionDates, userId)
  return {
    items: await attachSeriesListSessionStatus(withTokens),
    total: series.length,
    page,
    pageSize,
    mode: 'series',
  }
}

export async function getMyBookedEvent(userId: string, eventId: string): Promise<CompanyEventDto> {
  const row = await eventRepo.findEventByIdAnyCompany(eventId)
  if (!row) throw serviceError('Event not found', 404)
  const allowed = await eventRepo.userCanAccessBookedEvent(userId, row)
  if (!allowed) throw serviceError('Event not found', 404)
  const [enriched] = await enrichEventsWithServiceImages(row.company_id, [mapEvent(row)])
  let event = await finishEventDtoForClient(row.company_id, enriched!)
  if (event.timeMode === 'duration') {
    event = await attachAttendeeGroupedDurationEvents(row.company_id, event)
  }
  if (event.timeMode !== 'window') {
    return event
  }
  const tokenOccurrenceDates = await sessionTokenRepo.listOccurrenceDatesForUserEvent(
    userId,
    eventId,
  )
  return { ...event, tokenOccurrenceDates }
}

export async function getMyBookedSessionDetail(
  userId: string,
  eventId: string,
  occurrenceDate: string,
): Promise<SessionDetailDto> {
  const event = await getMyBookedEvent(userId, eventId)
  const matches = expandOccurrences(event, occurrenceDate, occurrenceDate)
  if (matches.length === 0) {
    throw serviceError('This date is not part of the event series', 400)
  }
  if (event.attendeeUserId !== userId) {
    const tokenDates = await sessionTokenRepo.listOccurrenceDatesForUserEvent(userId, eventId)
    if (!tokenDates.includes(occurrenceDate)) {
      throw serviceError('Event not found', 404)
    }
  }
  const detail = await decorateSessionDetail(
    event.companyId,
    event,
    occurrenceDate,
    await buildSessionDetail(event.companyId, eventId, occurrenceDate, event),
  )
  const checkIns = await sessionCheckInRepo.listCheckInsForSession(
    event.companyId,
    eventId,
    occurrenceDate,
  )
  const checkedInUserIds = new Set(checkIns.map((row) => row.user_id))
  const catalogService =
    (await catalogRepo.findById(event.companyId, 'services', event.serviceId)) ??
    (await catalogRepo.findByLibraryId(event.companyId, 'services', event.serviceId))
  const catalogServiceId = catalogService ? String(catalogService.id) : event.serviceId
  const workflowItems = await catalogRepo.listWorkflowItems(event.companyId, catalogServiceId)
  const workflowDefs = await loadWorkflowStepDefs(event.companyId, event.serviceId)
  const stepQueues = computeWorkflowStepQueuesForService(
    detail.items,
    workflowItems,
    workflowDefs,
    checkedInUserIds,
  )
  return {
    run: detail.run,
    items: detail.items.filter((token) => token.userId === userId),
    sessionStartTime: detail.sessionStartTime,
    sessionEndTime: detail.sessionEndTime,
    sessionCancelled: detail.sessionCancelled,
    effectiveStaffId: detail.effectiveStaffId,
    effectiveStaffDisplayName: detail.effectiveStaffDisplayName,
    sessionIssue: detail.sessionIssue,
    queue: computeSessionQueueLabels(detail.items, detail.run, checkedInUserIds),
    stepQueues,
  }
}

export async function getCompanyEvent(
  companyId: string,
  eventId: string,
  viewer?: EventViewer,
): Promise<CompanyEventDto> {
  const resolvedId = await resolveConsolidatedDurationEventId(companyId, eventId)
  const row = await eventRepo.findEventById(companyId, resolvedId)
  if (!row) throw serviceError('Event not found', 404)
  if (viewer?.role === 'member') {
    const allowed = await eventRepo.memberCanAccessEvent(companyId, viewer.userId, row)
    if (!allowed) throw serviceError('Event not found', 404)
  }
  const [enriched] = await enrichEventsWithServiceImages(companyId, [mapEvent(row)])
  const base =
    viewer?.role === 'member'
      ? {
          ...enriched!,
          viewerIsAssignedStaff: await eventRepo.memberIsAssignedStaff(
            companyId,
            viewer.userId,
            row,
          ),
        }
      : enriched!
  const finished = await finishEventDtoForClient(companyId, base)
  return attachAttendeeGroupedDurationEvents(companyId, finished)
}

function normalizeEventSchedule(
  timeMode: 'duration' | 'window',
  startsOn: string,
  bodyWeekdays: number[] | undefined,
  recurrence: EventRecurrence | undefined,
  recurrenceUntil: string | null | undefined,
): {
  weekdays: number[]
  recurrence: EventRecurrence
  recurrenceUntil: string
} {
  if (timeMode === 'window') {
    const weekdays = [...new Set(bodyWeekdays ?? [])].sort((a, b) => a - b)
    if (weekdays.length === 0) {
      throw serviceError('Select at least one weekday', 400)
    }
    const resolvedRecurrence = recurrence ?? 'weekly'
    if (resolvedRecurrence !== 'weekly') {
      throw serviceError('Specific time events only support weekly recurrence', 400)
    }
    if (!recurrenceUntil) {
      throw serviceError('End date is required', 400)
    }
    if (recurrenceUntil < startsOn) {
      throw serviceError('End date must be on or after the start date', 400)
    }
    return { weekdays, recurrence: 'weekly', recurrenceUntil }
  }

  const resolvedRecurrence = recurrence ?? 'none'
  const startWeekday = weekdayOfYmd(startsOn)
  let weekdays = [...new Set(bodyWeekdays ?? [])].sort((a, b) => a - b)

  if (resolvedRecurrence === 'monthly_by_date') {
    weekdays = weekdays.length > 0 ? weekdays : [startWeekday]
  } else if (weekdays.length === 0) {
    weekdays = [startWeekday]
  } else if (
    resolvedRecurrence === 'none' ||
    resolvedRecurrence === 'weekly' ||
    resolvedRecurrence === 'biweekly' ||
    resolvedRecurrence === 'monthly_first_week'
  ) {
    // Duration series use a single weekday derived from the start date.
    weekdays = [startWeekday]
  }

  let until = recurrenceUntil ?? null
  if (resolvedRecurrence === 'none') {
    until = startsOn
  } else if (!until) {
    throw serviceError('End date is required', 400)
  }
  if (until < startsOn) {
    throw serviceError('End date must be on or after the start date', 400)
  }

  return { weekdays, recurrence: resolvedRecurrence, recurrenceUntil: until }
}

/** Merge excluded dates when expanding a series From → Until (gap skip / gap fill). */
export function mergeExcludedDatesForExpand(opts: {
  currentUntil: string
  expandFrom: string
  newUntil: string
  existingExcluded: string[]
}): string[] {
  const { currentUntil, expandFrom, newUntil, existingExcluded } = opts
  const excluded = new Set(existingExcluded)

  if (expandFrom > currentUntil) {
    let cursor = addDaysYmd(currentUntil, 1)
    while (cursor < expandFrom) {
      excluded.add(cursor)
      cursor = addDaysYmd(cursor, 1)
    }
  }

  for (const date of [...excluded]) {
    if (date >= expandFrom && date <= newUntil) {
      excluded.delete(date)
    }
  }

  return [...excluded].sort()
}

export async function createCompanyEvent(
  companyId: string,
  body: CreateCompanyEventBody,
  options?: { accessToken?: string; sessionRunStatus?: SessionRunStatus },
): Promise<CompanyEventDto> {
  const service = await loadService(companyId, body.service_id, options?.accessToken)
  const resolvedStaff = await resolveEventStaff(companyId, body.staff_id)
  const times = resolveTimes(service, body.start_time)
  const schedule = normalizeEventSchedule(
    service.timeMode,
    body.starts_on,
    body.weekdays,
    body.recurrence,
    body.recurrence_until,
  )
  if (resolvedStaff.staffId) {
    assertStaffWorksOnWeekdays(
      resolvedStaff.schedules,
      schedule.weekdays,
      times.startTime,
      times.endTime,
    )
    if (service.timeMode === 'duration') {
      await assertStaffNotOnLeaveForDates(companyId, resolvedStaff.staffId, [body.starts_on])
    }
  }
  if (service.timeMode === 'duration') {
    await assertServiceDayHasNoStaffLeaveIssue(companyId, service.id, body.starts_on)
  }
  const attendee = resolveAttendee(service.timeMode, body)
  const space = await resolveSpace(
    service.timeMode,
    companyId,
    body.space_id,
    options?.accessToken,
  )

  const conflictInput: SchedulingConflictInput = {
    staffId: resolvedStaff.staffId,
    spaceId: space.space_id,
    startsOn: body.starts_on,
    startTime: times.startTime,
    endTime: times.endTime,
    weekdays: schedule.weekdays,
    recurrence: schedule.recurrence,
    recurrenceUntil: schedule.recurrenceUntil,
  }

  if (service.timeMode === 'duration' && attendee.attendee_user_id) {
    const existingRow = await eventRepo.findDurationEventForMerge(
      companyId,
      service.id,
      attendee.attendee_user_id,
    )
    if (existingRow) {
      return appendDurationSessionToSeries(
        companyId,
        mapEvent(existingRow),
        body.starts_on,
        conflictInput,
        {
          sessionRunStatus: options?.sessionRunStatus,
          sessionStartTime: times.startTime,
          sessionEndTime: times.endTime,
        },
      )
    }
  }

  await assertSchedulingConflicts(companyId, conflictInput)

  const id = nanoid()
  await eventRepo.insertEvent({
    id,
    company_id: companyId,
    service_id: service.id,
    service_name: service.name,
    time_mode: service.timeMode,
    staff_id: resolvedStaff.staffId,
    attendee_user_id: attendee.attendee_user_id,
    space_id: space.space_id,
    space_name: space.space_name,
    starts_on: body.starts_on,
    start_time: times.startTime,
    end_time: times.endTime,
    weekdays: schedule.weekdays,
    excluded_dates: [],
    additional_occurrence_dates: [],
    recurrence: schedule.recurrence,
    recurrence_until: schedule.recurrenceUntil,
  })
  const created = await getCompanyEvent(companyId, id)
  if (created.timeMode === 'duration') {
    if (options?.sessionRunStatus === 'pending') {
      await insertSessionRunIfMissing(companyId, id, body.starts_on, 'pending')
    } else {
      await ensureOccurrenceSessionRun(companyId, created, body.starts_on, {
        startTime: times.startTime,
        endTime: times.endTime,
      })
    }
  }
  if (created.timeMode === 'duration' && service.durationMinutes) {
    notifyAppointmentBooked({
      companyId,
      event: created,
      durationMinutes: service.durationMinutes,
    })
    void notifyAppointmentBookedInApp({
      companyId,
      eventId: created.id,
      serviceName: created.serviceName,
      staffId: created.staffId,
      attendeeDisplayName: created.attendeeDisplayName,
    }).catch((err) => {
      console.error('[companyEvent] in-app appointment booked notify failed:', err)
    })
  }
  return created
}

export async function updateCompanyEvent(
  companyId: string,
  eventId: string,
  body: UpdateCompanyEventBody,
  options?: { accessToken?: string },
): Promise<CompanyEventDto> {
  const existing = await eventRepo.findEventById(companyId, eventId)
  if (!existing) throw serviceError('Event not found', 404)

  const serviceId = body.service_id ?? existing.service_id
  const staffId =
    body.staff_id !== undefined ? body.staff_id?.trim() || null : existing.staff_id
  const startsOn = body.starts_on ?? toDateOnly(existing.starts_on)
  const mappedExisting = mapEvent(existing)

  const service = await loadService(companyId, serviceId, options?.accessToken)
  const resolvedStaff = await resolveEventStaff(companyId, staffId)
  const times = resolveTimes(
    service,
    body.start_time ?? normalizeTime(existing.start_time) ?? undefined,
  )

  const schedule = normalizeEventSchedule(
    service.timeMode,
    startsOn,
    body.weekdays ?? mappedExisting.weekdays,
    body.recurrence ?? mappedExisting.recurrence,
    body.recurrence_until !== undefined
      ? body.recurrence_until
      : mappedExisting.recurrenceUntil,
  )
  if (resolvedStaff.staffId) {
    assertStaffWorksOnWeekdays(
      resolvedStaff.schedules,
      schedule.weekdays,
      times.startTime,
      times.endTime,
    )
  }

  let excludedDates = mappedExisting.excludedDates
  if (body.expand_from !== undefined) {
    const currentUntil = mappedExisting.recurrenceUntil
    if (!currentUntil) {
      throw serviceError('Series has no until date to expand', 400)
    }
    if (!body.recurrence_until) {
      throw serviceError('Expand requires a new until date', 400)
    }
    if (body.expand_from < startsOn) {
      throw serviceError('From must be on or after the start date', 400)
    }
    if (body.recurrence_until < body.expand_from) {
      throw serviceError('Until must be on or after From', 400)
    }
    if (body.recurrence_until <= currentUntil) {
      throw serviceError('Choose a date after the current until date', 400)
    }
    excludedDates = mergeExcludedDatesForExpand({
      currentUntil,
      expandFrom: body.expand_from,
      newUntil: body.recurrence_until,
      existingExcluded: mappedExisting.excludedDates,
    })
  }

  const attendee = resolveAttendee(service.timeMode, {
    attendee_user_id:
      body.attendee_user_id !== undefined ? body.attendee_user_id : existing.attendee_user_id,
  })

  const spaceIdForResolve =
    body.space_id !== undefined ? body.space_id : existing.space_id
  const space = await resolveSpace(
    service.timeMode,
    companyId,
    spaceIdForResolve,
    options?.accessToken,
  )

  await eventRepo.updateEvent(companyId, eventId, {
    service_id: service.id,
    service_name: service.name,
    time_mode: service.timeMode,
    staff_id: resolvedStaff.staffId,
    attendee_user_id: attendee.attendee_user_id,
    space_id: space.space_id,
    space_name: space.space_name,
    starts_on: startsOn,
    start_time: times.startTime,
    end_time: times.endTime,
    weekdays: schedule.weekdays,
    excluded_dates: excludedDates,
    recurrence: schedule.recurrence,
    recurrence_until: schedule.recurrenceUntil,
  })
  return getCompanyEvent(companyId, eventId)
}

export async function deleteCompanyEvent(companyId: string, eventId: string): Promise<void> {
  const deleted = await eventRepo.deleteEvent(companyId, eventId)
  if (!deleted) throw serviceError('Event not found', 404)
}

function formatTokenLabel(tokenNumber: number): string {
  return String(tokenNumber).padStart(3, '0')
}

function mapSessionToken(
  row: sessionTokenRepo.CompanyEventSessionTokenRow,
  workflowProgress: TokenWorkflowProgressDto,
): SessionTokenDto {
  const occurrenceDate = toDateOnly(row.occurrence_date)
  return {
    id: row.id,
    companyId: row.company_id,
    eventId: row.event_id,
    occurrenceDate,
    tokenNumber: row.token_number,
    tokenLabel: formatTokenLabel(row.token_number),
    callOrder: row.call_order,
    status: row.status,
    userId: row.user_id,
    userDisplayName: 'Customer',
    userEmail: null,
    userAvatarUrl: null,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    workflowProgress,
  }
}

async function mapSessionTokens(
  companyId: string,
  serviceId: string,
  rows: sessionTokenRepo.CompanyEventSessionTokenRow[],
): Promise<SessionTokenDto[]> {
  const defs = await loadWorkflowStepDefs(companyId, serviceId)
  if (rows.length === 0) return []
  const eventId = rows[0]!.event_id
  const occurrenceDate = toDateOnly(rows[0]!.occurrence_date)
  const [run, checkIns] = await Promise.all([
    sessionRunRepo.findRunForSession(companyId, eventId, occurrenceDate),
    sessionCheckInRepo.listCheckInsForSession(companyId, eventId, occurrenceDate),
  ])
  const checkedInUserIds = new Set(checkIns.map((row) => row.user_id))
  const sessionStarted = run?.status === 'started'
  const syncedRows = await Promise.all(
    rows.map((row) =>
      syncTokenWorkflowPointer(companyId, serviceId, row, {
        checkedIn: checkedInUserIds.has(row.user_id),
        sessionStarted,
      }),
    ),
  )
  const mapped = syncedRows.map((row) =>
    mapSessionToken(
      row,
      buildWorkflowProgress(defs, row, {
        checkedIn: checkedInUserIds.has(row.user_id),
        sessionStarted,
      }),
    ),
  )
  return hydrateSessionTokenDtos(mapped)
}

async function hydrateSessionTokenDtos(items: SessionTokenDto[]): Promise<SessionTokenDto[]> {
  if (items.length === 0) return items
  const contacts = await fetchUserContactsByIds(items.map((item) => item.userId))
  return items.map((item) => {
    const identity = resolveIdentityDisplay(contacts.get(item.userId), 'Customer')
    return {
      ...item,
      userDisplayName: identity.displayName,
      userEmail: identity.email,
      userAvatarUrl: normalizeAvatarUrl(identity.avatarUrl),
    }
  })
}

async function mapSessionTokenWithProgress(
  companyId: string,
  serviceId: string,
  row: sessionTokenRepo.CompanyEventSessionTokenRow,
): Promise<SessionTokenDto> {
  const [dto] = await mapSessionTokens(companyId, serviceId, [row])
  return dto
}

const EMPTY_WORKFLOW_PROGRESS: TokenWorkflowProgressDto = {
  steps: [],
  currentIndex: 0,
  done: false,
}

function mapSessionTokenNotify(
  row: sessionTokenRepo.CompanyEventSessionTokenRow,
): SessionTokenDto {
  return mapSessionToken(row, EMPTY_WORKFLOW_PROGRESS)
}

async function syncTokenWorkflowPointer(
  companyId: string,
  serviceId: string,
  token: sessionTokenRepo.CompanyEventSessionTokenRow,
  options: { checkedIn: boolean; sessionStarted: boolean },
): Promise<sessionTokenRepo.CompanyEventSessionTokenRow> {
  if (token.workflow_completed_at || token.status === 'completed') return token
  const defs = await loadWorkflowStepDefs(companyId, serviceId)
  const effectiveId = resolveEffectiveWorkflowItemId(defs, token, options)
  if (!effectiveId || effectiveId === token.current_workflow_item_id) return token
  return sessionTokenRepo.updateTokenWorkflow(token.id, {
    current_workflow_item_id: effectiveId,
    workflow_completed_at: null,
  })
}

async function advanceTokenPastCheckIn(
  companyId: string,
  serviceId: string,
  token: sessionTokenRepo.CompanyEventSessionTokenRow,
): Promise<sessionTokenRepo.CompanyEventSessionTokenRow> {
  if (token.workflow_completed_at) return token
  const defs = await loadWorkflowStepDefs(companyId, serviceId)
  const synced = await syncTokenWorkflowPointer(companyId, serviceId, token, {
    checkedIn: true,
    sessionStarted: true,
  })
  const currentId = resolveEffectiveWorkflowItemId(defs, synced, {
    checkedIn: true,
    sessionStarted: true,
  })
  const current = currentId ? defs.find((def) => def.id === currentId) : undefined
  if (current && current.kind !== 'check_in') return synced
  const next = nextWorkflowState(defs, currentId)
  return sessionTokenRepo.updateTokenWorkflow(synced.id, next)
}

async function maybeAdvanceTokenPastCheckIn(
  companyId: string,
  serviceId: string,
  eventId: string,
  occurrenceDate: string,
  token: sessionTokenRepo.CompanyEventSessionTokenRow,
): Promise<sessionTokenRepo.CompanyEventSessionTokenRow> {
  const run = await sessionRunRepo.findRunForSession(companyId, eventId, occurrenceDate)
  if (run?.status !== 'started') return token
  return advanceTokenPastCheckIn(companyId, serviceId, token)
}

async function advanceCheckedInTokensPastCheckIn(
  companyId: string,
  event: CompanyEventDto,
  occurrenceDate: string,
): Promise<void> {
  const checkIns = await sessionCheckInRepo.listCheckInsForSession(
    companyId,
    event.id,
    occurrenceDate,
  )
  if (checkIns.length === 0) return
  const checkedIn = new Set(checkIns.map((row) => row.user_id))
  const tokens = await sessionTokenRepo.listTokensForSession(companyId, event.id, occurrenceDate)
  for (const token of tokens) {
    if (checkedIn.has(token.user_id)) {
      await advanceTokenPastCheckIn(companyId, event.serviceId, token)
    }
  }
}

function mapSessionRun(row: sessionRunRepo.CompanyEventSessionRunRow): SessionRunDto {
  return {
    id: row.id,
    companyId: row.company_id,
    eventId: row.event_id,
    occurrenceDate: toDateOnly(row.occurrence_date),
    status: row.status,
    currentTokenId: row.current_token_id,
    startedAt: row.started_at ? row.started_at.toISOString() : null,
    startedByUserId: row.started_by_user_id,
    endedAt: row.ended_at ? row.ended_at.toISOString() : null,
    scheduledStartTime: normalizeTime(row.scheduled_start_time),
    scheduledEndTime: normalizeTime(row.scheduled_end_time),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  }
}

function resolveEffectiveSessionTimes(
  event: CompanyEventDto,
  scheduledStartTime: string | null | undefined,
  scheduledEndTime: string | null | undefined,
): { sessionStartTime: string; sessionEndTime: string } {
  return {
    sessionStartTime: normalizeTime(scheduledStartTime) ?? event.startTime,
    sessionEndTime: normalizeTime(scheduledEndTime) ?? event.endTime,
  }
}

async function assertValidSessionOccurrence(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
  viewer?: EventViewer,
): Promise<CompanyEventDto> {
  const event = await getCompanyEvent(companyId, eventId, viewer)
  const matches = expandOccurrences(event, occurrenceDate, occurrenceDate)
  if (matches.length === 0) {
    throw serviceError('This date is not part of the event series', 400)
  }
  return event
}

async function getOrCreateSessionRun(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
): Promise<sessionRunRepo.CompanyEventSessionRunRow> {
  const existing = await sessionRunRepo.findRunForSession(companyId, eventId, occurrenceDate)
  if (existing) return existing
  try {
    return await sessionRunRepo.insertRun({
      id: nanoid(),
      company_id: companyId,
      event_id: eventId,
      occurrence_date: occurrenceDate,
      status: 'scheduled',
    })
  } catch (err) {
    const code = (err as { code?: string }).code
    if (code === 'ER_DUP_ENTRY') {
      const raced = await sessionRunRepo.findRunForSession(companyId, eventId, occurrenceDate)
      if (raced) return raced
    }
    throw err
  }
}

async function ensureDurationAttendeeToken(
  companyId: string,
  event: CompanyEventDto,
  occurrenceDate: string,
): Promise<void> {
  if (event.timeMode !== 'duration' || !event.attendeeUserId) return
  const existing = await sessionTokenRepo.findTokenByUser(
    companyId,
    event.id,
    occurrenceDate,
    event.attendeeUserId,
  )
  if (existing) return

  const workflowDefs = await loadWorkflowStepDefs(companyId, event.serviceId)
  const nextNumber =
    (await sessionTokenRepo.getMaxTokenNumber(companyId, event.id, occurrenceDate)) + 1
  try {
    await sessionTokenRepo.insertToken({
      id: nanoid(),
      company_id: companyId,
      event_id: event.id,
      occurrence_date: occurrenceDate,
      token_number: nextNumber,
      call_order: callOrderFromTokenNumber(nextNumber),
      user_id: event.attendeeUserId,
      current_workflow_item_id: firstWorkflowItemId(workflowDefs),
    })
    await roleRepo.ensureCompanyCustomerMemberRole(event.attendeeUserId, companyId, nanoid())
  } catch (err) {
    const raced = await sessionTokenRepo.findTokenByUser(
      companyId,
      event.id,
      occurrenceDate,
      event.attendeeUserId,
    )
    if (raced) return
    throw err
  }
}

async function buildSessionDetail(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
  event?: CompanyEventDto,
): Promise<SessionDetailDto> {
  const resolvedEvent = event ?? (await getCompanyEvent(companyId, eventId))
  await ensureDurationAttendeeToken(companyId, resolvedEvent, occurrenceDate)
  const run = await getOrCreateSessionRun(companyId, eventId, occurrenceDate)
  const rows = await sessionTokenRepo.listTokensForSession(companyId, eventId, occurrenceDate)
  const times = resolveEffectiveSessionTimes(
    resolvedEvent,
    run.scheduled_start_time,
    run.scheduled_end_time,
  )
  return {
    run: mapSessionRun(run),
    items: await mapSessionTokens(companyId, resolvedEvent.serviceId, rows),
    sessionStartTime: times.sessionStartTime,
    sessionEndTime: times.sessionEndTime,
    sessionCancelled: false,
    effectiveStaffId: resolvedEvent.staffId ?? '',
    effectiveStaffDisplayName: resolvedEvent.staffDisplayName ?? '',
    sessionIssue: null,
  }
}

async function decorateSessionDetail(
  _companyId: string,
  event: CompanyEventDto,
  occurrenceDate: string,
  detail: SessionDetailDto,
): Promise<SessionDetailDto> {
  const [decorated] = await attachOccurrenceRunStatuses(
    expandOccurrences(event, occurrenceDate, occurrenceDate).map((item) => ({
      ...item,
      startTime: detail.sessionStartTime,
      endTime: detail.sessionEndTime,
    })),
    occurrenceDate,
    occurrenceDate,
  )
  const occurrence = decorated
  return {
    ...detail,
    sessionCancelled: occurrence?.sessionCancelled ?? false,
    effectiveStaffId: occurrence?.effectiveStaffId ?? event.staffId,
    effectiveStaffDisplayName:
      occurrence?.effectiveStaffDisplayName ?? event.staffDisplayName,
    sessionIssue: occurrence?.sessionIssue ?? null,
  }
}

async function assertStaffNotOnLeaveForDates(
  companyId: string,
  staffId: string,
  dates: string[],
): Promise<void> {
  if (dates.length === 0) return
  const from = dates.reduce((a, b) => (a < b ? a : b))
  const to = dates.reduce((a, b) => (a > b ? a : b))
  const leaveByStaff = await loadApprovedLeaveDatesByStaff(companyId, [staffId], from, to)
  const blocked = dates.find((date) => staffOnApprovedLeave(leaveByStaff, staffId, date))
  if (blocked) {
    throw serviceError(`Assigned staff is on approved leave on ${blocked}`, 409)
  }
}

async function assertServiceDayHasNoStaffLeaveIssue(
  companyId: string,
  serviceId: string,
  date: string,
): Promise<void> {
  const eventRows = await eventRepo.listWindowEventsByService(companyId, serviceId)
  const occurrences: CompanyEventOccurrenceDto[] = []
  for (const eventRow of eventRows) {
    occurrences.push(...expandOccurrences(mapEventRow(eventRow), date, date))
  }
  const withIssues = await attachOccurrenceRunStatuses(occurrences, date, date)
  if (withIssues.some((item) => item.sessionIssue === 'staff_leave')) {
    throw serviceError(
      'This service cannot be booked on this date because assigned staff is on leave',
      409,
    )
  }
}

async function assertSessionIsBookable(
  companyId: string,
  event: CompanyEventDto,
  occurrenceDate: string,
): Promise<void> {
  const [occurrence] = await attachOccurrenceRunStatuses(
    expandOccurrences(event, occurrenceDate, occurrenceDate),
    occurrenceDate,
    occurrenceDate,
  )
  if (occurrence?.sessionIssue === 'cancelled') {
    throw serviceError('This session has been cancelled', 409)
  }
  if (occurrence?.sessionIssue === 'staff_leave') {
    throw serviceError('This session is unavailable because assigned staff is on leave', 409)
  }
  await assertServiceDayHasNoStaffLeaveIssue(companyId, event.serviceId, occurrenceDate)
}

function assertWindowTokensAllowed(event: CompanyEventDto): void {
  if (event.timeMode === 'duration') {
    throw serviceError(
      'Tokens are only available for Specific time (window) sessions',
      400,
    )
  }
}

export async function getSessionDetail(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
  viewer?: EventViewer,
): Promise<SessionDetailDto> {
  const event = await assertValidSessionOccurrence(companyId, eventId, occurrenceDate, viewer)
  const detail = await decorateSessionDetail(
    companyId,
    event,
    occurrenceDate,
    await buildSessionDetail(companyId, eventId, occurrenceDate, event),
  )
  if (viewer?.role === 'member' && detail.sessionIssue) {
    const token = await sessionTokenRepo.findTokenByUser(
      companyId,
      eventId,
      occurrenceDate,
      viewer.userId,
    )
    if (!token) throw serviceError('Event not found', 404)
  }
  if (viewer?.role === 'member') {
    return {
      ...detail,
      viewerIsAssignedStaff: await eventRepo.memberIsAssignedStaff(
        companyId,
        viewer.userId,
        {
          id: event.id,
          staff_id: event.staffId,
          service_id: event.serviceId,
        },
        { effectiveStaffId: detail.effectiveStaffId },
      ),
    }
  }
  return detail
}

export async function listSessionTokens(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
  viewer?: EventViewer,
): Promise<SessionTokenDto[]> {
  const detail = await getSessionDetail(companyId, eventId, occurrenceDate, viewer)
  return detail.items
}

export async function createSessionToken(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
  body: CreateSessionTokenBody,
): Promise<SessionTokenDto> {
  const event = await assertValidSessionOccurrence(companyId, eventId, occurrenceDate)
  assertWindowTokensAllowed(event)
  await assertSessionIsBookable(companyId, event, occurrenceDate)
  const run = await getOrCreateSessionRun(companyId, eventId, occurrenceDate)
  if (run.status === 'ended') {
    throw serviceError('This session has already ended', 409)
  }

  const userId = body.user_id.trim()
  const existing = await sessionTokenRepo.findTokenByUser(
    companyId,
    eventId,
    occurrenceDate,
    userId,
  )
  if (existing) {
    throw serviceError('This user already has a token for this session', 409)
  }

  const nextNumber =
    (await sessionTokenRepo.getMaxTokenNumber(companyId, eventId, occurrenceDate)) + 1
  const id = nanoid()
  try {
    const workflowDefs = await loadWorkflowStepDefs(companyId, event.serviceId)
    const row = await sessionTokenRepo.insertToken({
      id,
      company_id: companyId,
      event_id: eventId,
      occurrence_date: occurrenceDate,
      token_number: nextNumber,
      call_order: callOrderFromTokenNumber(nextNumber),
      user_id: userId,
      current_workflow_item_id: firstWorkflowItemId(workflowDefs),
    })

    await roleRepo.ensureCompanyCustomerMemberRole(userId, companyId, nanoid())

    if (run.status === 'started' && !run.current_token_id) {
      const serving = await sessionTokenRepo.findServingToken(
        companyId,
        eventId,
        occurrenceDate,
      )
      const alreadyCheckedIn = await sessionCheckInRepo.findCheckInByUser(
        companyId,
        eventId,
        occurrenceDate,
        userId,
      )
      if (!serving && alreadyCheckedIn) {
        await sessionTokenRepo.updateTokenStatus(row.id, 'serving')
        await sessionRunRepo.updateRun(run.id, { current_token_id: row.id })
        const updated = await sessionTokenRepo.findTokenById(companyId, row.id)
        if (updated) {
          const token = await mapSessionTokenWithProgress(companyId, event.serviceId, updated)
          notifySessionTokenIssued({
            companyId,
            event,
            token,
          })
          notifySessionTokenCalled({ companyId, event, token })
          void notifySessionTokenCalledInApp({
            companyId,
            eventId,
            occurrenceDate,
            serviceName: event.serviceName,
            userId: token.userId,
            tokenNumber: token.tokenNumber,
          }).catch((err) => {
            console.error('[companyEvent] in-app token called notify failed:', err)
          })
          return token
        }
      }
    }

    const token = await mapSessionTokenWithProgress(companyId, event.serviceId, row)
    notifySessionTokenIssued({
      companyId,
      event,
      token,
    })
    return token
  } catch (err) {
    const code = (err as { code?: string }).code
    if (code === 'ER_DUP_ENTRY') {
      throw serviceError('This user already has a token for this session', 409)
    }
    throw err
  }
}

export async function getNextSessionTokenLabel(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
): Promise<{ tokenNumber: number; tokenLabel: string }> {
  const event = await assertValidSessionOccurrence(companyId, eventId, occurrenceDate)
  assertWindowTokensAllowed(event)
  const nextNumber =
    (await sessionTokenRepo.getMaxTokenNumber(companyId, eventId, occurrenceDate)) + 1
  return { tokenNumber: nextNumber, tokenLabel: formatTokenLabel(nextNumber) }
}

export async function getSessionTokenForUser(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
  userId: string,
): Promise<SessionTokenDto | null> {
  const event = await assertValidSessionOccurrence(companyId, eventId, occurrenceDate)
  const row = await sessionTokenRepo.findTokenByUser(
    companyId,
    eventId,
    occurrenceDate,
    userId,
  )
  return row ? mapSessionTokenWithProgress(companyId, event.serviceId, row) : null
}

async function finalizeTokenWhenWorkflowDone(
  companyId: string,
  event: CompanyEventDto,
  occurrenceDate: string,
  token: sessionTokenRepo.CompanyEventSessionTokenRow,
): Promise<sessionTokenRepo.CompanyEventSessionTokenRow> {
  if (!token.workflow_completed_at) return token
  if (token.status === 'completed') return token
  const completed = await sessionTokenRepo.updateTokenStatus(token.id, 'completed')
  const run = await sessionRunRepo.findRunForSession(companyId, event.id, occurrenceDate)
  if (run?.current_token_id === token.id) {
    await sessionRunRepo.updateRun(run.id, { current_token_id: null })
  }
  await maybePromoteCheckedInWaitingToken(companyId, event, occurrenceDate)
  return completed
}

export async function completeSessionTokenWorkflow(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
  tokenId: string,
  viewer?: EventViewer,
): Promise<SessionTokenDto> {
  const event = await assertValidSessionOccurrence(companyId, eventId, occurrenceDate, viewer)
  const token = await sessionTokenRepo.findTokenById(companyId, tokenId)
  if (
    !token ||
    token.event_id !== eventId ||
    toDateOnly(token.occurrence_date) !== occurrenceDate
  ) {
    throw serviceError('Session token not found', 404)
  }
  if (token.workflow_completed_at) {
    const finalized = await finalizeTokenWhenWorkflowDone(
      companyId,
      event,
      occurrenceDate,
      token,
    )
    return mapSessionTokenWithProgress(companyId, event.serviceId, finalized)
  }
  const defs = await loadWorkflowStepDefs(companyId, event.serviceId)
  const [run, existingCheckIn] = await Promise.all([
    sessionRunRepo.findRunForSession(companyId, eventId, occurrenceDate),
    sessionCheckInRepo.findCheckInByUser(companyId, eventId, occurrenceDate, token.user_id),
  ])
  const sessionStarted = run?.status === 'started'
  const checkedIn = Boolean(existingCheckIn)
  const synced = await syncTokenWorkflowPointer(companyId, event.serviceId, token, {
    checkedIn,
    sessionStarted,
  })
  const currentId = resolveEffectiveWorkflowItemId(defs, synced, {
    checkedIn,
    sessionStarted,
  })
  const current = currentId ? defs.find((def) => def.id === currentId) : undefined
  if (current?.kind === 'check_in') {
    if (!existingCheckIn) {
      await sessionCheckInRepo.insertCheckIn({
        id: nanoid(),
        companyId,
        eventId,
        occurrenceDate,
        userId: token.user_id,
      })
      await repositionLateCheckInByWaitBalance(
        companyId,
        eventId,
        occurrenceDate,
        token.user_id,
      )
      await maybePromoteCheckedInWaitingToken(companyId, event, occurrenceDate)
    }
    const updated = await maybeAdvanceTokenPastCheckIn(
      companyId,
      event.serviceId,
      eventId,
      occurrenceDate,
      synced,
    )
    const dto = await mapSessionTokenWithProgress(companyId, event.serviceId, updated)
    notifyCatalogReviewAfterWorkflowComplete({
      companyId,
      event,
      occurrenceDate,
      token: dto,
    })
    return dto
  }
  const next = nextWorkflowState(defs, currentId)
  const updated = await sessionTokenRepo.updateTokenWorkflow(synced.id, next)
  const finalized = await finalizeTokenWhenWorkflowDone(
    companyId,
    event,
    occurrenceDate,
    updated,
  )
  const dto = await mapSessionTokenWithProgress(companyId, event.serviceId, finalized)
  notifyCatalogReviewAfterWorkflowComplete({
    companyId,
    event,
    occurrenceDate,
    token: dto,
  })
  return dto
}

export async function backfillSessionTokenMemberRoles(): Promise<{
  total: number
  ensured: number
  failed: number
}> {
  const rows = await sessionTokenRepo.listDistinctTokenHolders()
  let ensured = 0
  let failed = 0
  for (const row of rows) {
    try {
      await roleRepo.ensureCompanyCustomerMemberRole(row.user_id, row.company_id, nanoid())
      ensured += 1
    } catch (err) {
      failed += 1
      console.error(
        `Failed to ensure member role for session token holder (user=${row.user_id}, company=${row.company_id})`,
        err,
      )
    }
  }
  return { total: rows.length, ensured, failed }
}

export async function startSession(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
  startedByUserId: string,
): Promise<SessionDetailDto> {
  const event = await assertValidSessionOccurrence(companyId, eventId, occurrenceDate)
  await assertSessionIsBookable(companyId, event, occurrenceDate)
  await ensureDurationAttendeeToken(companyId, event, occurrenceDate)
  const run = await getOrCreateSessionRun(companyId, eventId, occurrenceDate)

  if (run.status === 'ended') {
    throw serviceError('This session has already ended', 409)
  }

  if (run.status === 'pending') {
    throw serviceError(
      'This appointment is pending company approval. Confirm the session before starting.',
      409,
    )
  }

  if (run.status === 'started') {
    return buildSessionDetail(companyId, eventId, occurrenceDate)
  }

  let currentTokenId: string | null = null
  let firstServingToken: SessionTokenDto | null = null
  const firstWaiting = await sessionTokenRepo.findFirstWaitingToken(
    companyId,
    eventId,
    occurrenceDate,
  )
  if (firstWaiting) {
    await sessionTokenRepo.updateTokenStatus(firstWaiting.id, 'serving')
    currentTokenId = firstWaiting.id
    firstServingToken = mapSessionTokenNotify({ ...firstWaiting, status: 'serving' })
  }

  await sessionRunRepo.updateRun(run.id, {
    status: 'started',
    current_token_id: currentTokenId,
    started_at: new Date(),
    started_by_user_id: startedByUserId,
    ended_at: null,
  })

  await advanceCheckedInTokensPastCheckIn(companyId, event, occurrenceDate)

  const tokens = await sessionTokenRepo.listTokensForSession(companyId, eventId, occurrenceDate)
  notifySessionStarted({
    companyId,
    event,
    tokens: tokens.map(mapSessionTokenNotify),
  })
  void notifySessionStartedInApp({
    companyId,
    eventId,
    occurrenceDate,
    serviceName: event.serviceName,
    attendeeUserId: event.attendeeUserId,
  }).catch((err) => {
    console.error('[companyEvent] in-app session started notify failed:', err)
  })
  if (firstServingToken && event.timeMode !== 'duration') {
    notifySessionTokenCalled({ companyId, event, token: firstServingToken })
    void notifySessionTokenCalledInApp({
      companyId,
      eventId,
      occurrenceDate,
      serviceName: event.serviceName,
      userId: firstServingToken.userId,
      tokenNumber: firstServingToken.tokenNumber,
    }).catch((err) => {
      console.error('[companyEvent] in-app token called notify failed:', err)
    })
  }

  return buildSessionDetail(companyId, eventId, occurrenceDate)
}

export async function callNextSessionToken(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
): Promise<SessionDetailDto> {
  const event = await assertValidSessionOccurrence(companyId, eventId, occurrenceDate)
  assertWindowTokensAllowed(event)
  const run = await getOrCreateSessionRun(companyId, eventId, occurrenceDate)

  if (run.status !== 'started') {
    throw serviceError('Session must be started before calling next token', 409)
  }

  const serving = await sessionTokenRepo.findServingToken(companyId, eventId, occurrenceDate)
  if (serving) {
    await sessionTokenRepo.updateTokenStatus(serving.id, 'completed')
  }

  const nextWaiting = await sessionTokenRepo.findFirstWaitingToken(
    companyId,
    eventId,
    occurrenceDate,
  )
  if (!nextWaiting) {
    if (!serving) {
      throw serviceError('No waiting tokens to call', 400)
    }
    await sessionRunRepo.updateRun(run.id, { current_token_id: null })
    return buildSessionDetail(companyId, eventId, occurrenceDate)
  }

  await sessionTokenRepo.updateTokenStatus(nextWaiting.id, 'serving')
  await sessionRunRepo.updateRun(run.id, { current_token_id: nextWaiting.id })

  const nextToken = mapSessionTokenNotify({ ...nextWaiting, status: 'serving' })
  notifySessionTokenCalled({ companyId, event, token: nextToken })
  void notifySessionTokenCalledInApp({
    companyId,
    eventId,
    occurrenceDate,
    serviceName: event.serviceName,
    userId: nextToken.userId,
    tokenNumber: nextToken.tokenNumber,
  }).catch((err) => {
    console.error('[companyEvent] in-app token called notify failed:', err)
  })

  return buildSessionDetail(companyId, eventId, occurrenceDate)
}

/** Undo a mistaken call-next. Does not send email/SMS. */
export async function callPreviousSessionToken(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
): Promise<SessionDetailDto> {
  const event = await assertValidSessionOccurrence(companyId, eventId, occurrenceDate)
  assertWindowTokensAllowed(event)
  const run = await getOrCreateSessionRun(companyId, eventId, occurrenceDate)

  if (run.status !== 'started') {
    throw serviceError('Session must be started before calling previous token', 409)
  }

  const lastCompleted = await sessionTokenRepo.findLastCompletedToken(
    companyId,
    eventId,
    occurrenceDate,
  )
  if (!lastCompleted) {
    throw serviceError('No previous token to return to', 400)
  }

  const serving = await sessionTokenRepo.findServingToken(companyId, eventId, occurrenceDate)
  if (serving) {
    await sessionTokenRepo.updateTokenStatus(serving.id, 'waiting')
  }

  await sessionTokenRepo.updateTokenStatus(lastCompleted.id, 'serving')
  await sessionRunRepo.updateRun(run.id, { current_token_id: lastCompleted.id })

  return buildSessionDetail(companyId, eventId, occurrenceDate)
}

async function confirmPendingSessionRun(
  companyId: string,
  event: CompanyEventDto,
  occurrenceDate: string,
): Promise<void> {
  await assertSessionIsBookable(companyId, event, occurrenceDate)

  const run = await sessionRunRepo.findRunForSession(companyId, event.id, occurrenceDate)
  if (!run || run.status !== 'pending') {
    throw serviceError('Only pending appointments can be confirmed', 409)
  }

  await assertSchedulingConflicts(companyId, {
    ignoreEventId: event.id,
    staffId: event.staffId,
    spaceId: event.spaceId,
    startsOn: occurrenceDate,
    startTime: event.startTime,
    endTime: event.endTime,
    weekdays: event.weekdays,
    recurrence: event.recurrence,
    recurrenceUntil: event.recurrenceUntil ?? occurrenceDate,
  })

  await sessionRunRepo.updateRun(run.id, { status: 'scheduled' })
  await ensureDurationAttendeeToken(companyId, event, occurrenceDate)
}

export async function confirmSessionSchedule(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
  actor: { userId: string; role: PlatformRole },
): Promise<SessionDetailDto> {
  const event = await assertValidSessionOccurrence(companyId, eventId, occurrenceDate, {
    userId: actor.userId,
    role: actor.role,
  })
  await assertCanChangeSession(companyId, actor.userId, actor.role, event, occurrenceDate)
  await confirmPendingSessionRun(companyId, event, occurrenceDate)

  return buildSessionDetail(companyId, eventId, occurrenceDate, event)
}

export async function addDurationEventSession(
  companyId: string,
  eventId: string,
  body: {
    starts_on: string
    start_time: string
    recurrence?: CompanyEventDto['recurrence']
    recurrence_until?: string
  },
): Promise<CompanyEventDto> {
  const resolvedId = await resolveConsolidatedDurationEventId(companyId, eventId)
  const event = await getCompanyEvent(companyId, resolvedId)
  if (event.timeMode !== 'duration') {
    throw serviceError('Only duration events support adding sessions from the calendar', 400)
  }
  if (!event.attendeeUserId) {
    throw serviceError('Assign an attendee before adding sessions', 400)
  }

  const service = await loadService(companyId, event.serviceId)
  const times = resolveTimes(service, body.start_time)
  const recurrence = body.recurrence ?? 'none'
  const recurrenceUntil =
    recurrence === 'none' ? body.starts_on : body.recurrence_until ?? body.starts_on
  const sessionWeekday = weekdayOfYmd(body.starts_on)

  const rangeProbe: CompanyEventDto = {
    ...event,
    startsOn: body.starts_on,
    startTime: times.startTime,
    endTime: times.endTime,
    recurrence,
    recurrenceUntil,
    weekdays: [sessionWeekday],
  }
  const proposedDates = expandOccurrences(rangeProbe, body.starts_on, recurrenceUntil).map(
    (row) => row.occurrenceDate,
  )
  const existingDates = new Set(
    expandOccurrences(event, '1970-01-01', '2099-12-31').map((row) => row.occurrenceDate),
  )
  const newDates = proposedDates.filter((date) => !existingDates.has(date))
  if (newDates.length === 0) {
    throw serviceError('All dates in this range already have sessions', 409)
  }

  let current = event
  for (const occurrenceDate of newDates) {
    const conflictInput: SchedulingConflictInput = {
      staffId: current.staffId,
      spaceId: current.spaceId,
      startsOn: occurrenceDate,
      startTime: times.startTime,
      endTime: times.endTime,
      weekdays: [sessionWeekday],
      recurrence,
      recurrenceUntil,
    }
    current = await appendDurationSessionToSeries(companyId, current, occurrenceDate, conflictInput, {
      sessionStartTime: times.startTime,
      sessionEndTime: times.endTime,
    })
  }

  return getCompanyEvent(companyId, resolvedId)
}

export async function confirmEventPendingAppointments(
  companyId: string,
  eventId: string,
  actor: { userId: string; role: PlatformRole },
): Promise<CompanyEventDto> {
  const event = await getCompanyEvent(companyId, eventId, {
    userId: actor.userId,
    role: actor.role,
  })
  await assertCanChangeSession(companyId, actor.userId, actor.role, event)

  const pendingDates = await sessionRunRepo.listPendingOccurrenceDatesForEvent(companyId, eventId)
  if (pendingDates.length === 0) {
    throw serviceError('No pending website appointments for this event', 409)
  }

  for (const occurrenceDate of pendingDates) {
    await confirmPendingSessionRun(companyId, event, occurrenceDate)
  }

  return getCompanyEvent(companyId, eventId, { userId: actor.userId, role: actor.role })
}

export async function endSession(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
): Promise<SessionDetailDto> {
  const event = await assertValidSessionOccurrence(companyId, eventId, occurrenceDate)
  const run = await getOrCreateSessionRun(companyId, eventId, occurrenceDate)

  if (run.status === 'ended') {
    return buildSessionDetail(companyId, eventId, occurrenceDate)
  }
  if (run.status !== 'started') {
    throw serviceError('Session must be started before it can be ended', 409)
  }

  const tokens = await sessionTokenRepo.listTokensForSession(companyId, eventId, occurrenceDate)

  await sessionTokenRepo.clearServingTokens(companyId, eventId, occurrenceDate)
  await sessionRunRepo.updateRun(run.id, {
    status: 'ended',
    current_token_id: null,
    ended_at: new Date(),
  })

  notifySessionEnded({
    companyId,
    event,
    tokens: tokens.map(mapSessionTokenNotify),
  })
  void notifySessionEndedInApp({
    companyId,
    eventId,
    occurrenceDate,
    serviceName: event.serviceName,
    attendeeUserId: event.attendeeUserId,
  }).catch((err) => {
    console.error('[companyEvent] in-app session ended notify failed:', err)
  })

  if (event.timeMode === 'duration') {
    void resolveSessionCustomerUserIds(
      companyId,
      eventId,
      occurrenceDate,
      event.attendeeUserId,
    )
      .then((userIds) => {
        for (const userId of userIds) {
          notifyCatalogReviewAfterDurationSessionEnd({
            companyId,
            event,
            occurrenceDate,
            userId,
            userDisplayName: event.attendeeDisplayName,
            userEmail: event.attendeeEmail,
          })
        }
      })
      .catch((err) => {
        console.error('[companyEvent] catalog review session end notify failed:', err)
      })
  }

  return buildSessionDetail(companyId, eventId, occurrenceDate, event)
}

const MAX_SESSION_DELAY_MINUTES = 24 * 60

async function assertCanChangeSession(
  companyId: string,
  userId: string,
  role: PlatformRole,
  event: CompanyEventDto,
  occurrenceDate?: string,
): Promise<void> {
  if (role === 'company_admin') return
  if (role === 'member') {
    let effectiveId: string | undefined
    if (occurrenceDate) {
      const run = await sessionRunRepo.findRunForSession(
        companyId,
        event.id,
        occurrenceDate,
      )
      effectiveId = effectiveStaffId(event.staffId, run)
    }
    const assigned = await eventRepo.memberIsAssignedStaff(
      companyId,
      userId,
      {
        id: event.id,
        staff_id: event.staffId,
        service_id: event.serviceId,
      },
      { effectiveStaffId: effectiveId },
    )
    if (assigned) return
  }
  throw serviceError('Only company admins or assigned staff can change this session', 403)
}

export type ChangeSessionResultDto = SessionDetailDto & {
  notifiedCount: number
  emailQueued: number
  smsQueued: number
}

export async function changeSessionSchedule(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
  actor: { userId: string; role: PlatformRole },
  body: {
    delayHours: number
    delayMinutes: number
    sendEmail: boolean
    sendSms: boolean
  },
): Promise<ChangeSessionResultDto> {
  const event = await assertValidSessionOccurrence(companyId, eventId, occurrenceDate, {
    userId: actor.userId,
    role: actor.role,
  })
  await assertCanChangeSession(
    companyId,
    actor.userId,
    actor.role,
    event,
    occurrenceDate,
  )

  const delayTotal = body.delayHours * 60 + body.delayMinutes
  if (delayTotal < 1) {
    throw serviceError('Delay must be at least 1 minute', 400)
  }
  if (delayTotal > MAX_SESSION_DELAY_MINUTES) {
    throw serviceError('Delay cannot exceed 24 hours', 400)
  }

  const run = await getOrCreateSessionRun(companyId, eventId, occurrenceDate)
  if (run.status !== 'scheduled') {
    throw serviceError('Only scheduled sessions can have their time changed', 409)
  }

  const previous = resolveEffectiveSessionTimes(
    event,
    run.scheduled_start_time,
    run.scheduled_end_time,
  )
  const previousStartMinutes = timeToMinutes(previous.sessionStartTime)
  const previousEndMinutes = timeToMinutes(previous.sessionEndTime)
  if (
    previousStartMinutes + delayTotal >= 24 * 60 ||
    previousEndMinutes + delayTotal >= 24 * 60
  ) {
    throw serviceError('Delay would move the session past midnight; choose a shorter delay', 400)
  }

  const newStart = addMinutesToTime(previous.sessionStartTime, delayTotal)
  const newEnd = addMinutesToTime(previous.sessionEndTime, delayTotal)

  await sessionRunRepo.updateRun(run.id, {
    scheduled_start_time: newStart,
    scheduled_end_time: newEnd,
  })

  const tokens = await sessionTokenRepo.listTokensForSession(companyId, eventId, occurrenceDate)
  const tokenDtos = tokens.map(mapSessionTokenNotify)

  let notifiedCount = 0
  let emailQueued = 0
  let smsQueued = 0

  if (body.sendEmail || body.sendSms) {
    const location = event.spaceName?.trim() || '—'
    const result = await notifySessionScheduleChanged({
      companyId,
      event,
      occurrenceDate,
      tokens: tokenDtos,
      attendee:
        tokenDtos.length === 0 && event.attendeeUserId
          ? {
              userId: event.attendeeUserId,
              userDisplayName: event.attendeeDisplayName ?? 'Customer',
              userEmail: event.attendeeEmail,
            }
          : null,
      previousSessionTime: previous.sessionStartTime,
      sessionTime: newStart,
      sessionEndTime: newEnd,
      location,
      sendEmail: body.sendEmail,
      sendSms: body.sendSms,
    })
    notifiedCount = result.notifiedCount
    emailQueued = result.emailQueued
    smsQueued = result.smsQueued
  }

  void notifySessionScheduleChangedInApp({
    companyId,
    eventId,
    occurrenceDate,
    serviceName: event.serviceName,
    attendeeUserId: event.attendeeUserId,
  }).catch((err) => {
    console.error('[companyEvent] in-app schedule changed notify failed:', err)
  })

  const detail = await buildSessionDetail(companyId, eventId, occurrenceDate, event)
  return {
    ...detail,
    notifiedCount,
    emailQueued,
    smsQueued,
  }
}

export async function cancelSessionOccurrence(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
): Promise<SessionDetailDto> {
  const event = await assertValidSessionOccurrence(companyId, eventId, occurrenceDate)
  const run = await getOrCreateSessionRun(companyId, eventId, occurrenceDate)
  if (run.status === 'ended') {
    throw serviceError('Ended sessions cannot be cancelled', 409)
  }
  await sessionRunRepo.updateRun(run.id, { cancelled_at: new Date() })
  return decorateSessionDetail(
    companyId,
    event,
    occurrenceDate,
    await buildSessionDetail(companyId, eventId, occurrenceDate, event),
  )
}

export async function reassignSessionStaff(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
  staffId: string,
): Promise<SessionDetailDto> {
  const event = await assertValidSessionOccurrence(companyId, eventId, occurrenceDate)
  const staff = await staffRepo.findStaffById(companyId, staffId.trim())
  if (!staff) throw serviceError('Staff not found', 404)
  await assertStaffNotOnLeaveForDates(companyId, staff.id, [occurrenceDate])
  const run = await getOrCreateSessionRun(companyId, eventId, occurrenceDate)
  if (run.status === 'ended') {
    throw serviceError('Ended sessions cannot be reassigned', 409)
  }
  await sessionRunRepo.updateRun(run.id, {
    staff_id: staff.id,
    cancelled_at: null,
  })
  return decorateSessionDetail(
    companyId,
    event,
    occurrenceDate,
    await buildSessionDetail(companyId, eventId, occurrenceDate, event),
  )
}

export type SessionCheckInDto = {
  id: string
  userId: string
  userDisplayName: string
  userEmail: string | null
  userAvatarUrl: string | null
  checkedInAt: string
}

export type SessionCheckInsDto = {
  items: SessionCheckInDto[]
  canCheckIn: boolean
  checkedIn: boolean
}

function toCheckInDto(row: sessionCheckInRepo.SessionCheckInRow): SessionCheckInDto {
  const checkedInAt =
    row.checked_in_at instanceof Date
      ? row.checked_in_at.toISOString()
      : new Date(row.checked_in_at).toISOString()
  return {
    id: row.id,
    userId: row.user_id,
    userDisplayName: 'Customer',
    userEmail: null,
    userAvatarUrl: null,
    checkedInAt,
  }
}

async function hydrateCheckInDtos(items: SessionCheckInDto[]): Promise<SessionCheckInDto[]> {
  if (items.length === 0) return items
  const contacts = await fetchUserContactsByIds(items.map((item) => item.userId))
  return items.map((item) => {
    const identity = resolveIdentityDisplay(contacts.get(item.userId), 'Customer')
    return {
      ...item,
      userDisplayName: identity.displayName,
      userEmail: identity.email,
      userAvatarUrl: normalizeAvatarUrl(identity.avatarUrl),
    }
  })
}

async function resolveBookedCheckInSubject(
  companyId: string,
  event: CompanyEventDto,
  occurrenceDate: string,
  userId: string,
): Promise<{ userId: string } | null> {
  const token = await sessionTokenRepo.findTokenByUser(
    companyId,
    event.id,
    occurrenceDate,
    userId,
  )
  if (token) {
    return { userId: token.user_id }
  }
  if (event.attendeeUserId === userId) {
    return { userId }
  }
  return null
}

async function resolveSessionCheckInTarget(
  companyId: string,
  event: CompanyEventDto,
  occurrenceDate: string,
  viewer: EventViewer,
  options: { selfOnly: boolean },
): Promise<string | null> {
  const self = await resolveBookedCheckInSubject(
    companyId,
    event,
    occurrenceDate,
    viewer.userId,
  )
  if (self) return self.userId
  if (
    !options.selfOnly &&
    event.timeMode === 'duration' &&
    event.attendeeUserId &&
    (viewer.role === 'company_admin' || viewer.role === 'member')
  ) {
    return event.attendeeUserId
  }
  return null
}

async function buildCheckInsDto(
  companyId: string,
  event: CompanyEventDto,
  occurrenceDate: string,
  viewer: EventViewer,
  options: { selfOnly: boolean },
): Promise<SessionCheckInsDto> {
  const rows = await sessionCheckInRepo.listCheckInsForSession(
    companyId,
    event.id,
    occurrenceDate,
  )
  const targetUserId = await resolveSessionCheckInTarget(
    companyId,
    event,
    occurrenceDate,
    viewer,
    options,
  )
  const existing = targetUserId
    ? await sessionCheckInRepo.findCheckInByUser(
        companyId,
        event.id,
        occurrenceDate,
        targetUserId,
      )
    : null
  const rawItems = options.selfOnly
    ? rows.filter((row) => row.user_id === viewer.userId).map(toCheckInDto)
    : rows.map(toCheckInDto)
  const items = await hydrateCheckInDtos(rawItems)
  return {
    items,
    canCheckIn: Boolean(targetUserId) && !existing,
    checkedIn: Boolean(existing),
  }
}

async function maybePromoteCheckedInWaitingToken(
  companyId: string,
  event: CompanyEventDto,
  occurrenceDate: string,
): Promise<void> {
  const run = await getOrCreateSessionRun(companyId, event.id, occurrenceDate)
  if (run.status !== 'started') return
  const serving = await sessionTokenRepo.findServingToken(
    companyId,
    event.id,
    occurrenceDate,
  )
  if (serving) return
  const firstWaiting = await sessionTokenRepo.findFirstWaitingToken(
    companyId,
    event.id,
    occurrenceDate,
  )
  if (!firstWaiting) return
  await sessionTokenRepo.updateTokenStatus(firstWaiting.id, 'serving')
  await sessionRunRepo.updateRun(run.id, { current_token_id: firstWaiting.id })
  const token = mapSessionTokenNotify({ ...firstWaiting, status: 'serving' })
  notifySessionTokenCalled({ companyId, event, token })
  void notifySessionTokenCalledInApp({
    companyId,
    eventId: event.id,
    occurrenceDate,
    serviceName: event.serviceName,
    userId: token.userId,
    tokenNumber: token.tokenNumber,
  }).catch((err) => {
    console.error('[companyEvent] in-app token called notify failed:', err)
  })
}

async function repositionLateCheckInByWaitBalance(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
  lateUserId: string,
): Promise<void> {
  const lateToken = await sessionTokenRepo.findTokenByUser(
    companyId,
    eventId,
    occurrenceDate,
    lateUserId,
  )
  if (!lateToken || lateToken.status !== 'waiting') return

  const [tokens, checkIns, run] = await Promise.all([
    sessionTokenRepo.listTokensForSession(companyId, eventId, occurrenceDate),
    sessionCheckInRepo.listCheckInsForSession(companyId, eventId, occurrenceDate),
    getOrCreateSessionRun(companyId, eventId, occurrenceDate),
  ])

  const isLate = tokens.some(
    (token) =>
      token.id !== lateToken.id &&
      token.token_number > lateToken.token_number &&
      (token.status === 'serving' || token.status === 'completed'),
  )
  if (!isLate) return

  const checkInByUser = new Map(checkIns.map((row) => [row.user_id, row]))
  const serving = tokens.find((token) => token.status === 'serving') ?? null
  const waiters: LateQueueWaiter[] = tokens
    .filter(
      (token) =>
        token.status === 'waiting' &&
        token.id !== lateToken.id &&
        checkInByUser.has(token.user_id),
    )
    .map((token) => {
      const checkIn = checkInByUser.get(token.user_id)!
      return {
        id: token.id,
        callOrder: token.call_order,
        checkedInAtMs: toCheckedInAtMs(checkIn.checked_in_at),
      }
    })
    .sort((a, b) => a.callOrder - b.callOrder || a.id.localeCompare(b.id))

  const nowMs = Date.now()
  const completed = tokens
    .filter((token) => token.status === 'completed')
    .map((token) => ({
      updatedAtMs: token.updated_at instanceof Date
        ? token.updated_at.getTime()
        : toCheckedInAtMs(token.updated_at),
    }))
  const startedAtMs =
    run.started_at == null
      ? null
      : run.started_at instanceof Date
        ? run.started_at.getTime()
        : toCheckedInAtMs(run.started_at)

  const avgServiceMs = estimateAvgServiceMs({
    completed,
    startedAtMs,
    nowMs,
  })
  const insertIndex = pickEqualWaitInsertIndex(waiters, nowMs, avgServiceMs)
  const servingCallOrder = serving?.call_order ?? null
  const placement = resolveInsertCallOrder({
    insertIndex,
    waiters,
    servingCallOrder,
  })

  if (!placement.needsRenumber) {
    await sessionTokenRepo.updateTokenCallOrder(lateToken.id, placement.callOrder)
    return
  }

  const renumbered = buildRenumberedCallOrders({
    servingId: serving?.id ?? null,
    servingCallOrder,
    waiters,
    lateTokenId: lateToken.id,
    insertIndex,
  })
  await sessionTokenRepo.updateTokenCallOrders(renumbered)
}

export async function listSessionCheckIns(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
  viewer: EventViewer,
): Promise<SessionCheckInsDto> {
  const event = await assertValidSessionOccurrence(companyId, eventId, occurrenceDate, viewer)
  return buildCheckInsDto(companyId, event, occurrenceDate, viewer, { selfOnly: false })
}

export async function listMySessionCheckIns(
  userId: string,
  eventId: string,
  occurrenceDate: string,
): Promise<SessionCheckInsDto> {
  await getMyBookedSessionDetail(userId, eventId, occurrenceDate)
  const event = await getMyBookedEvent(userId, eventId)
  return buildCheckInsDto(
    event.companyId,
    event,
    occurrenceDate,
    { userId, role: 'member' },
    { selfOnly: true },
  )
}

export async function createSessionCheckIn(
  companyId: string,
  eventId: string,
  occurrenceDate: string,
  viewer: EventViewer,
): Promise<SessionCheckInsDto> {
  const event = await assertValidSessionOccurrence(companyId, eventId, occurrenceDate, viewer)
  const targetUserId = await resolveSessionCheckInTarget(
    companyId,
    event,
    occurrenceDate,
    viewer,
    { selfOnly: false },
  )
  if (!targetUserId) {
    throw serviceError('Only booked customers can check in to this session', 403)
  }
  const existing = await sessionCheckInRepo.findCheckInByUser(
    companyId,
    eventId,
    occurrenceDate,
    targetUserId,
  )
  if (!existing) {
    await sessionCheckInRepo.insertCheckIn({
      id: nanoid(),
      companyId,
      eventId,
      occurrenceDate,
      userId: targetUserId,
    })
    await repositionLateCheckInByWaitBalance(
      companyId,
      eventId,
      occurrenceDate,
      targetUserId,
    )
    await maybePromoteCheckedInWaitingToken(companyId, event, occurrenceDate)
    const token = await sessionTokenRepo.findTokenByUser(
      companyId,
      eventId,
      occurrenceDate,
      targetUserId,
    )
    if (token) {
      await maybeAdvanceTokenPastCheckIn(
        companyId,
        event.serviceId,
        eventId,
        occurrenceDate,
        token,
      )
    }
  }
  return buildCheckInsDto(companyId, event, occurrenceDate, viewer, { selfOnly: false })
}

export async function createMySessionCheckIn(
  userId: string,
  eventId: string,
  occurrenceDate: string,
): Promise<SessionCheckInsDto> {
  await getMyBookedSessionDetail(userId, eventId, occurrenceDate)
  const event = await getMyBookedEvent(userId, eventId)
  const subject = await resolveBookedCheckInSubject(
    event.companyId,
    event,
    occurrenceDate,
    userId,
  )
  if (!subject) {
    throw serviceError('Only booked customers can check in to this session', 403)
  }
  const existing = await sessionCheckInRepo.findCheckInByUser(
    event.companyId,
    eventId,
    occurrenceDate,
    userId,
  )
  if (!existing) {
    await sessionCheckInRepo.insertCheckIn({
      id: nanoid(),
      companyId: event.companyId,
      eventId,
      occurrenceDate,
      userId: subject.userId,
    })
    await repositionLateCheckInByWaitBalance(
      event.companyId,
      eventId,
      occurrenceDate,
      subject.userId,
    )
    await maybePromoteCheckedInWaitingToken(event.companyId, event, occurrenceDate)
    const token = await sessionTokenRepo.findTokenByUser(
      event.companyId,
      eventId,
      occurrenceDate,
      subject.userId,
    )
    if (token) {
      await maybeAdvanceTokenPastCheckIn(
        event.companyId,
        event.serviceId,
        eventId,
        occurrenceDate,
        token,
      )
    }
  }
  return buildCheckInsDto(
    event.companyId,
    event,
    occurrenceDate,
    { userId, role: 'member' },
    { selfOnly: true },
  )
}
