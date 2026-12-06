import { describe, it, expect, vi, beforeEach } from 'vitest'
import handler from '@/pages/api/schedules'
import { createApiRequest } from '../helpers/mockRequest'
import createClient from '@/supabase/api'
import { resetRateLimits } from '@/services/rateLimitService'

vi.mock('@/supabase/api')

describe('API Route: /api/schedules', () => {
  let mockSupabase

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimits()
  })

  it('returns 401 when unauthenticated', async () => {
    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: new Error('Unauthorized') }),
      },
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req, res } = createApiRequest({ method: 'POST' })
    await handler(req, res)

    expect(res._getStatusCode()).toBe(401)
  })

  it('returns schedules list on POST (listing schedules)', async () => {
    const mockSchedules = [
      { id: 1, user_id: 'u-123', name: 'Main', is_active: true },
      { id: 2, user_id: 'u-123', name: 'Summer Term', is_active: false },
    ]

    const queryBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: mockSchedules, error: null }),
    }

    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-123' } }, error: null }),
      },
      from: vi.fn().mockReturnValue(queryBuilder),
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req, res } = createApiRequest({ method: 'POST' })
    await handler(req, res)

    expect(res._getStatusCode()).toBe(200)
    expect(res._getJSONData()).toEqual(mockSchedules)
  })

  it('returns 400 on PUT when schedule name is missing or empty', async () => {
    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-123' } }, error: null }),
      },
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req, res } = createApiRequest({ method: 'PUT', body: {} })
    await handler(req, res)

    expect(res._getStatusCode()).toBe(400)
    expect(res._getJSONData().error).toMatch(/Name is required/i)
  })

  it('creates new schedule on PUT with valid name', async () => {
    const createdSchedule = { id: 3, user_id: 'u-123', name: 'Fall 2026', is_active: false }

    const queryBuilder = {
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: createdSchedule, error: null }),
    }

    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-123' } }, error: null }),
      },
      from: vi.fn().mockReturnValue(queryBuilder),
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req, res } = createApiRequest({ method: 'PUT', body: { name: 'Fall 2026' } })
    await handler(req, res)

    expect(res._getStatusCode()).toBe(201)
    expect(res._getJSONData()).toEqual(createdSchedule)
  })

  it('prevents deleting the default schedule', async () => {
    const defaultSchedule = { id: 1, user_id: 'u-123', name: 'Main', is_default: true }

    const queryBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: defaultSchedule, error: null }),
    }

    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-123' } }, error: null }),
      },
      from: vi.fn().mockReturnValue(queryBuilder),
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req, res } = createApiRequest({ method: 'DELETE', body: { id: 1 } })
    await handler(req, res)

    expect(res._getStatusCode()).toBe(403)
    expect(res._getJSONData()).toEqual({ error: 'Cannot delete the default schedule.' })
  })

  it('allows deleting a non-default schedule even if named Main', async () => {
    const nonDefaultMain = { id: 1, user_id: 'u-123', name: 'Main', is_default: false }

    const selectBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: nonDefaultMain, error: null }),
    }
    const deleteBuilder = {
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ error: null }),
    }

    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-123' } }, error: null }),
      },
      from: vi.fn()
        .mockReturnValueOnce(selectBuilder)
        .mockReturnValueOnce(deleteBuilder),
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req, res } = createApiRequest({ method: 'DELETE', body: { id: 1 } })
    await handler(req, res)

    expect(res._getStatusCode()).toBe(200)
    expect(deleteBuilder.delete).toHaveBeenCalled()
  })

  it('sets a schedule as default on PATCH and unsets previous default', async () => {
    const updatedSchedule = { id: 2, user_id: 'u-123', name: 'Summer Term', is_default: true }

    const ownershipBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { user_id: 'u-123' }, error: null }),
    }
    const unsetBuilder = {
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
    }
    unsetBuilder.eq.mockReturnValueOnce(unsetBuilder).mockResolvedValueOnce({ error: null })

    const setBuilder = {
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: updatedSchedule, error: null }),
    }

    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-123' } }, error: null }),
      },
      from: vi.fn()
        .mockReturnValueOnce(ownershipBuilder)
        .mockReturnValueOnce(unsetBuilder)
        .mockReturnValueOnce(setBuilder),
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req, res } = createApiRequest({ method: 'PATCH', body: { id: 2, is_default: true } })
    await handler(req, res)

    expect(res._getStatusCode()).toBe(200)
    expect(res._getJSONData()).toEqual(updatedSchedule)
    expect(unsetBuilder.update).toHaveBeenCalledWith({ is_default: false })
    expect(setBuilder.update).toHaveBeenCalledWith({ is_default: true })
  })

  it('returns 400 on PATCH when is_default is false', async () => {
    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-123' } }, error: null }),
      },
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req, res } = createApiRequest({ method: 'PATCH', body: { id: 2, is_default: false } })
    await handler(req, res)

    expect(res._getStatusCode()).toBe(400)
  })

  it('returns 403 on PATCH when user does not own the schedule', async () => {
    const ownershipBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { user_id: 'other-user' }, error: null }),
    }

    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-123' } }, error: null }),
      },
      from: vi.fn().mockReturnValue(ownershipBuilder),
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req, res } = createApiRequest({ method: 'PATCH', body: { id: 2, is_default: true } })
    await handler(req, res)

    expect(res._getStatusCode()).toBe(403)
  })
})
