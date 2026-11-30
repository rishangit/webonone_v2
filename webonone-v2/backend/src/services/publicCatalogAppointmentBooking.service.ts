import * as catalogRepo from '../repositories/companyCatalog.repository.js'
import type { BookPublicDurationAppointmentBody } from '../schemas/companyEventSchemas.js'
import { createCompanyEvent, type CompanyEventDto } from './companyEvent.service.js'
import { getPublicCatalogItem } from './publicCatalogSearch.service.js'

function serviceError(message: string, statusCode: number): Error & { statusCode: number } {
  const err = new Error(message) as Error & { statusCode: number }
  err.statusCode = statusCode
  return err
}

function isConflictError(err: unknown): boolean {
  return (err as Error & { statusCode?: number }).statusCode === 409
}

async function resolvePublicDurationService(serviceId: string): Promise<{
  companyId: string
  catalogServiceId: string
}> {
  const item = await getPublicCatalogItem({ kind: 'services', id: serviceId })
  if (!item) {
    throw serviceError('Service not found', 404)
  }
  if (item.timeMode !== 'duration') {
    throw serviceError('Only Duration services support appointment booking', 400)
  }
  return { companyId: item.companyId, catalogServiceId: item.id }
}

async function resolveWorkflowBookingResources(
  companyId: string,
  catalogServiceId: string,
): Promise<{ spaceId: string | null; staffIds: string[] }> {
  const items = await catalogRepo.listWorkflowItems(companyId, catalogServiceId)
  const spaceId = items.map((item) => item.space_id).find((id): id is string => Boolean(id)) ?? null
  const itemIds = items.map((item) => item.id)
  const links = await catalogRepo.listWorkflowStaffByItemIds(itemIds)
  const staffIds = [...new Set(links.map((link) => link.staff_id))]
  return { spaceId, staffIds }
}

export type PublicDurationAppointmentDto = Pick<
  CompanyEventDto,
  'id' | 'startsOn' | 'startTime' | 'endTime' | 'recurrence' | 'recurrenceUntil' | 'staffId' | 'spaceId'
>

export async function bookPublicDurationAppointment(options: {
  serviceId: string
  userId: string
  body: BookPublicDurationAppointmentBody
}): Promise<PublicDurationAppointmentDto> {
  const { companyId, catalogServiceId } = await resolvePublicDurationService(options.serviceId)
  const { spaceId, staffIds } = await resolveWorkflowBookingResources(companyId, catalogServiceId)

  const baseBody = {
    service_id: catalogServiceId,
    starts_on: options.body.starts_on,
    start_time: options.body.start_time,
    weekdays: [] as number[],
    recurrence: options.body.recurrence,
    recurrence_until: options.body.recurrence_until,
    attendee_user_id: options.userId,
    space_id: spaceId ?? undefined,
  }

  if (options.body.staff_id) {
    if (!staffIds.includes(options.body.staff_id)) {
      throw serviceError('Staff member is not assigned to this service workflow', 400)
    }
    const created = await createCompanyEvent(
      companyId,
      {
        ...baseBody,
        staff_id: options.body.staff_id,
      },
      { sessionRunStatus: 'pending' },
    )
    return mapAppointmentDto(created)
  }

  const candidates = staffIds.length > 0 ? staffIds : [null]
  let lastConflict: Error | null = null
  for (const staffId of candidates) {
    try {
      const created = await createCompanyEvent(
        companyId,
        {
          ...baseBody,
          staff_id: staffId ?? undefined,
        },
        { sessionRunStatus: 'pending' },
      )
      return mapAppointmentDto(created)
    } catch (err) {
      if (isConflictError(err) && staffIds.length > 1) {
        lastConflict = err instanceof Error ? err : new Error(String(err))
        continue
      }
      throw err
    }
  }

  throw lastConflict ?? serviceError('No staff member is available at the selected time', 409)
}

function mapAppointmentDto(created: CompanyEventDto): PublicDurationAppointmentDto {
  return {
    id: created.id,
    startsOn: created.startsOn,
    startTime: created.startTime,
    endTime: created.endTime,
    recurrence: created.recurrence,
    recurrenceUntil: created.recurrenceUntil,
    staffId: created.staffId,
    spaceId: created.spaceId,
  }
}