import type { SessionWorkflowProgress } from '@/features/calendar/types/eventWorkflowProgress'

export type EventTimeMode = 'duration' | 'window'
export type EventRecurrence =
  | 'none'
  | 'weekly'
  | 'biweekly'
  | 'monthly_first_week'
  | 'monthly_by_date'

export type EventGalleryImage = {
  mediaId: string
  url: string
}

/** Assigned Specific time token holder — name and avatar only, no contact details. */
export type EventTokenUser = {
  userId: string
  displayName: string
  avatarUrl: string | null
}

export type CompanyEvent = {
  id: string
  companyId: string
  serviceId: string
  serviceName: string
  serviceImageUrl: string | null
  staffImageUrl: string | null
  attendeeImageUrl: string | null
  serviceGalleryImages: EventGalleryImage[]
  spaceGalleryImages: EventGalleryImage[]
  formTemplateId: string | null
  timeMode: EventTimeMode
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
  recurrence: EventRecurrence
  recurrenceUntil: string | null
  /** Dates inside the series range that do not generate sessions (skipped gaps). */
  excludedDates: string[]
  /** Extra session dates for the same duration service + attendee. */
  additionalOccurrenceDates?: string[]
  /** Other duration events for the same attendee in this company (any service). */
  attendeeGroupedEvents?: CompanyEvent[]
  /** Services represented when the events list is collapsed per attendee. */
  attendeeGroupedServiceNames?: string[]
  /** Every session date for this event (merged appointments included). */
  sessionOccurrenceDates?: string[]
  /** Website booking dates still awaiting company approval. */
  pendingOccurrenceDates?: string[]
  createdAt: string
  updatedAt: string
  /** Personal window events — dates where this user holds a token. */
  tokenOccurrenceDates?: string[]
  /** Company member viewer is assigned staff (series, run, or service workflow). */
  viewerIsAssignedStaff?: boolean
  /** Specific time events — users assigned by an issued session token. */
  tokenUsers?: EventTokenUser[]
  /** Next upcoming session status for events list/cards; else latest past. */
  listSessionStatus?: {
    occurrenceDate: string
    runStatus: SessionRunStatus
    sessionIssue: 'staff_leave' | 'cancelled' | null
    sessionWorkflowProgress?: SessionWorkflowProgress | null
  }
}

export type SessionTokenStatus = 'waiting' | 'serving' | 'completed'
export type SessionRunStatus = 'pending' | 'scheduled' | 'started' | 'ended'

export type SessionScheduleChangeKind = 'delayed' | 'early'

export type CompanyEventOccurrence = CompanyEvent & {
  occurrenceDate: string
  start: string
  end: string
  title: string
  /** Session run status; defaults to scheduled when no run exists yet. */
  runStatus: SessionRunStatus
  /** True when this occurrence has a delayed/overridden start/end. */
  scheduleChanged?: boolean
  scheduleChangeKind?: SessionScheduleChangeKind | null
  originalStartTime?: string
  originalEndTime?: string
  sessionCancelled?: boolean
  effectiveStaffId?: string
  effectiveStaffDisplayName?: string
  sessionIssue?: 'staff_leave' | 'cancelled' | null
  /** Personal calendar — viewer is booked for this occurrence and has checked in. */
  viewerCheckedIn?: boolean
  /** Service workflow steps and current step for list rows. */
  sessionWorkflowProgress?: SessionWorkflowProgress | null
}

export type SessionToken = {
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
  workflowProgress?: {
    steps: { id: string; label: string; kind: 'check_in' | 'space' | 'done' }[]
    currentIndex: number
    done: boolean
  }
}

export type SessionRun = {
  id: string
  companyId: string
  eventId: string
  occurrenceDate: string
  status: SessionRunStatus
  currentTokenId: string | null
  startedAt: string | null
  startedByUserId: string | null
  endedAt: string | null
  scheduledStartTime: string | null
  scheduledEndTime: string | null
  createdAt: string
  updatedAt: string
}

export type SessionDetail = {
  run: SessionRun
  items: SessionToken[]
  sessionStartTime: string
  sessionEndTime: string
  sessionCancelled?: boolean
  effectiveStaffId?: string
  effectiveStaffDisplayName?: string
  sessionIssue?: 'staff_leave' | 'cancelled' | null
  /** Personal (/me) views — session-wide Prev/Current/Next from the full company queue. */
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

export type SessionCheckIn = {
  id: string
  userId: string
  userDisplayName: string
  userEmail: string | null
  userAvatarUrl: string | null
  checkedInAt: string
}

export type SessionCheckInsResult = {
  items: SessionCheckIn[]
  canCheckIn: boolean
  checkedIn: boolean
}

export type ChangeSessionScheduleBody = {
  delayHours: number
  delayMinutes: number
  sendEmail: boolean
  sendSms: boolean
}

export type ChangeSessionScheduleResult = SessionDetail & {
  notifiedCount: number
  emailQueued: number
  smsQueued: number
}

export type CreateSessionTokenBody = {
  user_id: string
}

export type CreateCompanyEventBody = {
  service_id: string
  staff_id?: string | null
  attendee_user_id?: string | null
  space_id?: string | null
  starts_on: string
  start_time?: string
  weekdays: number[]
  recurrence?: EventRecurrence
  recurrence_until: string
}

export type UpdateCompanyEventBody = Partial<CreateCompanyEventBody> & {
  /** With recurrence_until — expand series from this date (server computes gap exclusions). */
  expand_from?: string
}
