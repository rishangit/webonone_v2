import type { Response } from 'express'
import type { AuthenticatedRequest } from '../middleware/auth.js'
import type { CompanyAdminSessionRequest } from '../middleware/requireCompanyAdminSession.js'
import type { CompanySessionRequest } from '../middleware/requireCompanySession.js'
import * as eventService from '../services/companyEvent.service.js'

function handleServiceError(err: unknown, res: Response) {
  const statusCode = (err as Error & { statusCode?: number }).statusCode ?? 500
  const message = err instanceof Error ? err.message : 'Internal server error'
  res.status(statusCode).json({
    message,
    code: statusCode === 500 ? 'INTERNAL_ERROR' : 'REQUEST_FAILED',
  })
}

function requireSession(
  req: CompanySessionRequest,
  res: Response,
): { companyId: string; userId: string; role: NonNullable<CompanySessionRequest['sessionRole']> } | null {
  if (!req.user || !req.sessionCompanyId || !req.sessionRole) {
    res.status(401).json({ message: 'Unauthorized', code: 'UNAUTHORIZED' })
    return null
  }
  return {
    companyId: req.sessionCompanyId,
    userId: req.user.id,
    role: req.sessionRole,
  }
}

function viewerFromSession(session: {
  userId: string
  role: NonNullable<CompanySessionRequest['sessionRole']>
}): eventService.EventViewer {
  return { userId: session.userId, role: session.role }
}

export async function listMyEvents(req: AuthenticatedRequest, res: Response) {
  if (!req.user) {
    res.status(401).json({ message: 'Unauthorized', code: 'UNAUTHORIZED' })
    return
  }
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined
    const from = typeof req.query.from === 'string' ? req.query.from : undefined
    const to = typeof req.query.to === 'string' ? req.query.to : undefined
    const page = req.query.page ? Number(req.query.page) : undefined
    const pageSize = req.query.pageSize ? Number(req.query.pageSize) : undefined
    const result = await eventService.listMyBookedEvents(req.user.id, {
      q,
      from,
      to,
      page: Number.isFinite(page) ? page : undefined,
      pageSize: Number.isFinite(pageSize) ? pageSize : undefined,
    })
    res.json(result)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function getMyEvent(req: AuthenticatedRequest, res: Response) {
  if (!req.user) {
    res.status(401).json({ message: 'Unauthorized', code: 'UNAUTHORIZED' })
    return
  }
  try {
    const item = await eventService.getMyBookedEvent(req.user.id, String(req.params.id))
    res.json(item)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function getMySession(req: AuthenticatedRequest, res: Response) {
  if (!req.user) {
    res.status(401).json({ message: 'Unauthorized', code: 'UNAUTHORIZED' })
    return
  }
  const occurrenceDate = String(req.params.occurrenceDate)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate)) {
    res.status(400).json({ message: 'Invalid session date', code: 'REQUEST_FAILED' })
    return
  }
  try {
    const detail = await eventService.getMyBookedSessionDetail(
      req.user.id,
      String(req.params.eventId),
      occurrenceDate,
    )
    res.json(detail)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function listEvents(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined
    const from = typeof req.query.from === 'string' ? req.query.from : undefined
    const to = typeof req.query.to === 'string' ? req.query.to : undefined
    const page = req.query.page ? Number(req.query.page) : undefined
    const pageSize = req.query.pageSize ? Number(req.query.pageSize) : undefined
    const result = await eventService.listCompanyEvents(session.companyId, {
      q,
      from,
      to,
      page: Number.isFinite(page) ? page : undefined,
      pageSize: Number.isFinite(pageSize) ? pageSize : undefined,
      viewer: viewerFromSession(session),
    })
    res.json(result)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function getEvent(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  try {
    const item = await eventService.getCompanyEvent(
      session.companyId,
      String(req.params.id),
      viewerFromSession(session),
    )
    res.json(item)
  } catch (err) {
    handleServiceError(err, res)
  }
}

function bearerToken(req: CompanySessionRequest): string | undefined {
  const header = req.headers.authorization
  if (!header || typeof header !== 'string') return undefined
  const match = /^Bearer\s+(.+)$/i.exec(header.trim())
  return match?.[1]
}

export async function createEvent(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  try {
    const item = await eventService.createCompanyEvent(session.companyId, req.body, {
      accessToken: bearerToken(req),
    })
    res.status(201).json(item)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function updateEvent(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  try {
    const item = await eventService.updateCompanyEvent(
      session.companyId,
      String(req.params.id),
      req.body,
      { accessToken: bearerToken(req) },
    )
    res.json(item)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function deleteEvent(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  try {
    await eventService.deleteCompanyEvent(session.companyId, String(req.params.id))
    res.status(204).send()
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function listSessionTokens(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  try {
    const occurrenceDate = String(req.params.occurrenceDate)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate)) {
      res.status(400).json({ message: 'Invalid session date', code: 'REQUEST_FAILED' })
      return
    }
    const detail = await eventService.getSessionDetail(
      session.companyId,
      String(req.params.eventId),
      occurrenceDate,
      viewerFromSession(session),
    )
    res.json(detail)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function createSessionToken(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  try {
    const occurrenceDate = String(req.params.occurrenceDate)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate)) {
      res.status(400).json({ message: 'Invalid session date', code: 'REQUEST_FAILED' })
      return
    }
    const item = await eventService.createSessionToken(
      session.companyId,
      String(req.params.eventId),
      occurrenceDate,
      req.body,
    )
    res.status(201).json(item)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function completeSessionTokenWorkflow(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  try {
    const occurrenceDate = String(req.params.occurrenceDate)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate)) {
      res.status(400).json({ message: 'Invalid session date', code: 'REQUEST_FAILED' })
      return
    }
    const item = await eventService.completeSessionTokenWorkflow(
      session.companyId,
      String(req.params.eventId),
      occurrenceDate,
      String(req.params.tokenId),
      viewerFromSession(session),
    )
    res.json(item)
  } catch (err) {
    handleServiceError(err, res)
  }
}

function parseOccurrenceDate(
  req: CompanySessionRequest,
  res: Response,
): string | null {
  const occurrenceDate = String(req.params.occurrenceDate)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate)) {
    res.status(400).json({ message: 'Invalid session date', code: 'REQUEST_FAILED' })
    return null
  }
  return occurrenceDate
}

export async function getSession(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  const occurrenceDate = parseOccurrenceDate(req, res)
  if (!occurrenceDate) return
  try {
    const detail = await eventService.getSessionDetail(
      session.companyId,
      String(req.params.eventId),
      occurrenceDate,
      viewerFromSession(session),
    )
    res.json(detail)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function addDurationEventSession(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  try {
    const item = await eventService.addDurationEventSession(
      session.companyId,
      String(req.params.id),
      req.body,
    )
    res.status(201).json(item)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function confirmEventPendingAppointments(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  try {
    const item = await eventService.confirmEventPendingAppointments(
      session.companyId,
      String(req.params.id),
      { userId: session.userId, role: session.role },
    )
    res.json(item)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function confirmSession(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  const occurrenceDate = parseOccurrenceDate(req, res)
  if (!occurrenceDate) return
  try {
    const detail = await eventService.confirmSessionSchedule(
      session.companyId,
      String(req.params.eventId),
      occurrenceDate,
      { userId: session.userId, role: session.role },
    )
    res.json(detail)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function startSession(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  const occurrenceDate = parseOccurrenceDate(req, res)
  if (!occurrenceDate) return
  try {
    const detail = await eventService.startSession(
      session.companyId,
      String(req.params.eventId),
      occurrenceDate,
      req.user!.id,
    )
    res.json(detail)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function callNextSessionToken(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  const occurrenceDate = parseOccurrenceDate(req, res)
  if (!occurrenceDate) return
  try {
    const detail = await eventService.callNextSessionToken(
      session.companyId,
      String(req.params.eventId),
      occurrenceDate,
    )
    res.json(detail)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function callPreviousSessionToken(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  const occurrenceDate = parseOccurrenceDate(req, res)
  if (!occurrenceDate) return
  try {
    const detail = await eventService.callPreviousSessionToken(
      session.companyId,
      String(req.params.eventId),
      occurrenceDate,
    )
    res.json(detail)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function endSession(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  const occurrenceDate = parseOccurrenceDate(req, res)
  if (!occurrenceDate) return
  try {
    const detail = await eventService.endSession(
      session.companyId,
      String(req.params.eventId),
      occurrenceDate,
    )
    res.json(detail)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function changeSessionSchedule(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  const occurrenceDate = parseOccurrenceDate(req, res)
  if (!occurrenceDate) return
  try {
    const result = await eventService.changeSessionSchedule(
      session.companyId,
      String(req.params.eventId),
      occurrenceDate,
      { userId: session.userId, role: session.role },
      req.body,
    )
    res.json(result)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function cancelSession(req: CompanyAdminSessionRequest, res: Response) {
  if (!req.user || !req.sessionCompanyId) {
    res.status(401).json({ message: 'Unauthorized', code: 'UNAUTHORIZED' })
    return
  }
  const occurrenceDate = String(req.params.occurrenceDate)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate)) {
    res.status(400).json({ message: 'Invalid session date', code: 'REQUEST_FAILED' })
    return
  }
  try {
    const detail = await eventService.cancelSessionOccurrence(
      req.sessionCompanyId,
      String(req.params.eventId),
      occurrenceDate,
    )
    res.json(detail)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function reassignSessionStaff(req: CompanyAdminSessionRequest, res: Response) {
  if (!req.user || !req.sessionCompanyId) {
    res.status(401).json({ message: 'Unauthorized', code: 'UNAUTHORIZED' })
    return
  }
  const occurrenceDate = String(req.params.occurrenceDate)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate)) {
    res.status(400).json({ message: 'Invalid session date', code: 'REQUEST_FAILED' })
    return
  }
  try {
    const detail = await eventService.reassignSessionStaff(
      req.sessionCompanyId,
      String(req.params.eventId),
      occurrenceDate,
      String(req.body.staff_id ?? ''),
    )
    res.json(detail)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function listMySessionCheckIns(req: AuthenticatedRequest, res: Response) {
  if (!req.user) {
    res.status(401).json({ message: 'Unauthorized', code: 'UNAUTHORIZED' })
    return
  }
  const occurrenceDate = String(req.params.occurrenceDate)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate)) {
    res.status(400).json({ message: 'Invalid session date', code: 'REQUEST_FAILED' })
    return
  }
  try {
    const result = await eventService.listMySessionCheckIns(
      req.user.id,
      String(req.params.eventId),
      occurrenceDate,
    )
    res.json(result)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function createMySessionCheckIn(req: AuthenticatedRequest, res: Response) {
  if (!req.user) {
    res.status(401).json({ message: 'Unauthorized', code: 'UNAUTHORIZED' })
    return
  }
  const occurrenceDate = String(req.params.occurrenceDate)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate)) {
    res.status(400).json({ message: 'Invalid session date', code: 'REQUEST_FAILED' })
    return
  }
  try {
    const result = await eventService.createMySessionCheckIn(
      req.user.id,
      String(req.params.eventId),
      occurrenceDate,
    )
    res.json(result)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function listSessionCheckIns(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  const occurrenceDate = String(req.params.occurrenceDate)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate)) {
    res.status(400).json({ message: 'Invalid session date', code: 'REQUEST_FAILED' })
    return
  }
  try {
    const result = await eventService.listSessionCheckIns(
      session.companyId,
      String(req.params.eventId),
      occurrenceDate,
      viewerFromSession(session),
    )
    res.json(result)
  } catch (err) {
    handleServiceError(err, res)
  }
}

export async function createSessionCheckIn(req: CompanySessionRequest, res: Response) {
  const session = requireSession(req, res)
  if (!session) return
  const occurrenceDate = String(req.params.occurrenceDate)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate)) {
    res.status(400).json({ message: 'Invalid session date', code: 'REQUEST_FAILED' })
    return
  }
  try {
    const result = await eventService.createSessionCheckIn(
      session.companyId,
      String(req.params.eventId),
      occurrenceDate,
      viewerFromSession(session),
    )
    res.json(result)
  } catch (err) {
    handleServiceError(err, res)
  }
}
