import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { classifyEventSessionListTab } from '@/features/calendar/utils/eventSessionListTab'

const now = new Date('2026-08-20T12:00:00')

describe('classifyEventSessionListTab', () => {
  it('duration: overdue not started stays upcoming before end', () => {
    const placement = classifyEventSessionListTab(
      {
        start: '2026-08-20T11:00:00',
        end: '2026-08-20T13:00:00',
        runStatus: 'scheduled',
      },
      now,
      'duration',
    )
    assert.equal(placement, 'upcoming')
  })

  it('duration: not started moves to past after end', () => {
    const placement = classifyEventSessionListTab(
      {
        start: '2026-08-20T09:00:00',
        end: '2026-08-20T10:00:00',
        runStatus: 'scheduled',
      },
      now,
      'duration',
    )
    assert.equal(placement, 'past')
  })

  it('duration: run ended is past', () => {
    const placement = classifyEventSessionListTab(
      {
        start: '2026-08-20T14:00:00',
        end: '2026-08-20T15:00:00',
        runStatus: 'ended',
      },
      now,
      'duration',
    )
    assert.equal(placement, 'past')
  })

  it('window: not started past end is past', () => {
    const placement = classifyEventSessionListTab(
      {
        start: '2026-08-20T09:00:00',
        end: '2026-08-20T10:00:00',
        runStatus: 'scheduled',
      },
      now,
      'window',
    )
    assert.equal(placement, 'past')
  })
})