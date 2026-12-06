import { describe, it, expect, vi, beforeEach } from 'vitest'
import handler from '@/pages/api/alarms'
import { createApiRequest } from '../helpers/mockRequest'
import createClient from '@/supabase/api'
import { resetRateLimits } from '@/services/rateLimitService'

vi.mock('@/supabase/api')

describe('API Route: /api/alarms', () => {
  let mockSupabase

  beforeEach(() => {
    vi.restoreAllMocks()
    resetRateLimits()
  })

  it('returns 401 when user is unauthenticated', async () => {
    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: new Error('Unauthorized') }),
      },
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req, res } = createApiRequest({ method: 'POST', body: { schedule_id: 1 } })
    await handler(req, res)

    expect(res._getStatusCode()).toBe(401)
    expect(res._getJSONData()).toEqual({ error: 'Unauthorized' })
  })

  it('returns 400 when schedule_id is missing or invalid in GET', async () => {
    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-123' } }, error: null }),
      },
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req, res } = createApiRequest({ method: 'GET', query: {} })
    await handler(req, res)

    expect(res._getStatusCode()).toBe(400)
    expect(res._getJSONData().error).toMatch(/Schedule ID/i)
  })

  it('returns formatted alarms grouped by day of week on GET with schedule_id', async () => {
    const rawAlarms = [
      {
        id: 1,
        label: 'Math Class',
        day_of_week: 1, // Monday
        start_time: '09:00:00',
        end_time: '09:45:00',
        user_id: 'u-123',
        schedule_id: 1,
        play_sound: true,
        sound_id: 'snd-1',
        play_warning_sound: false,
        warning_sound_id: null,
      },
    ]

    const queryBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: rawAlarms, error: null }),
    }

    const soundsQueryBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ data: [{ id: 'snd-1', storage_url: 'https://example.com/sound.mp3' }], error: null }),
    }

    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-123' } }, error: null }),
      },
      from: vi.fn().mockImplementation((table) => {
        if (table === 'alarms') return queryBuilder;
        if (table === 'alarm_sounds') return soundsQueryBuilder;
      }),
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req, res } = createApiRequest({ method: 'GET', query: { schedule_id: '1' } })
    await handler(req, res)

    expect(res._getStatusCode()).toBe(200)
    const json = res._getJSONData()
    expect(json.Monday).toHaveLength(1)
    expect(json.Monday[0].label).toBe('Math Class')
    expect(json.Monday[0].sound_url).toBe('https://example.com/sound.mp3')
    expect(json.Tuesday).toEqual([])
  })

  it('returns 400 on PUT when required fields are missing or invalid', async () => {
    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-123' } }, error: null }),
      },
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req, res } = createApiRequest({ method: 'PUT', body: { label: 'Invalid' } })
    await handler(req, res)

    expect(res._getStatusCode()).toBe(400)
  })

  it('rejects PUT with invalid time format', async () => {
    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-123' } }, error: null }),
      },
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req, res } = createApiRequest({
      method: 'PUT',
      body: {
        day_of_week: 1,
        start_time: '25:00',
        end_time: '26:00',
        label: 'Bad Time',
        schedule_id: 1,
      },
    })
    await handler(req, res)

    expect(res._getStatusCode()).toBe(400)
    expect(res._getJSONData().error).toMatch(/Invalid time format/i)
  })

  it('rejects PUT with invalid block_color or block_emoji', async () => {
    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-123' } }, error: null }),
      },
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req: req1, res: res1 } = createApiRequest({
      method: 'PUT',
      body: {
        day_of_week: 1,
        start_time: '09:00',
        end_time: '10:00',
        label: 'Math',
        schedule_id: 1,
        block_color: 'not-hex',
      },
    })
    await handler(req1, res1)
    expect(res1._getStatusCode()).toBe(400)
    expect(res1._getJSONData().error).toMatch(/block_color/i)

    const { req: req2, res: res2 } = createApiRequest({
      method: 'PUT',
      body: {
        day_of_week: 1,
        start_time: '09:00',
        end_time: '10:00',
        label: 'Math',
        schedule_id: 1,
        block_emoji: 'notanemoji',
      },
    })
    await handler(req2, res2)
    expect(res2._getStatusCode()).toBe(400)
    expect(res2._getJSONData().error).toMatch(/block_emoji/i)
  })

  it('persists and clears block_color and block_emoji on PATCH', async () => {
    const updatedAlarm = {
      id: 1,
      user_id: 'u-123',
      block_color: null,
      block_emoji: null,
    }
    const updateSingle = vi.fn().mockResolvedValue({ data: updatedAlarm, error: null })
    const selectSingle = vi.fn().mockResolvedValue({ data: { id: 1, user_id: 'u-123', start_time: '09:00', end_time: '10:00' }, error: null })
    const updateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({ single: updateSingle }),
      }),
    })

    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-123' } }, error: null }),
      },
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({ single: selectSingle }),
        }),
        update: updateMock,
      }),
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req, res } = createApiRequest({
      method: 'PATCH',
      body: { id: 1, block_color: null, block_emoji: '' },
    })
    await handler(req, res)

    expect(res._getStatusCode()).toBe(200)
    expect(updateMock).toHaveBeenCalledWith({ block_color: null, block_emoji: null })
  })

  it('persists preset string IDs for sound_id and warning_sound_id on PATCH', async () => {
    const updatedAlarm = {
      id: 1,
      user_id: 'u-123',
      play_sound: true,
      sound_id: 'preset-bell',
      play_warning_sound: true,
      warning_sound_id: 'preset-piano',
    }
    const updateSingle = vi.fn().mockResolvedValue({ data: updatedAlarm, error: null })
    const selectSingle = vi.fn().mockResolvedValue({ data: { id: 1, user_id: 'u-123', start_time: '09:00', end_time: '10:00' }, error: null })
    const updateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({ single: updateSingle }),
      }),
    })

    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-123' } }, error: null }),
      },
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({ single: selectSingle }),
        }),
        update: updateMock,
      }),
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    const { req, res } = createApiRequest({
      method: 'PATCH',
      body: { id: 1, play_sound: true, sound_id: 'preset-bell', play_warning_sound: true, warning_sound_id: 'preset-piano' },
    })
    await handler(req, res)

    expect(res._getStatusCode()).toBe(200)
    expect(updateMock).toHaveBeenCalledWith({
      play_sound: true,
      sound_id: 'preset-bell',
      play_warning_sound: true,
      warning_sound_id: 'preset-piano',
    })
  })

  it('rejects PUT and PATCH with invalid warning_lead_minutes (boolean, 0, or 61)', async () => {
    mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-123' } }, error: null }),
      },
    }
    vi.mocked(createClient).mockReturnValue(mockSupabase)

    for (const invalidLead of [true, 0, 61]) {
      const { req: putReq, res: putRes } = createApiRequest({
        method: 'PUT',
        body: {
          day_of_week: 1,
          start_time: '09:00',
          end_time: '10:00',
          label: 'Math',
          schedule_id: 1,
          warning_lead_minutes: invalidLead,
        },
      })
      await handler(putReq, putRes)
      expect(putRes._getStatusCode()).toBe(400)
      expect(putRes._getJSONData().error).toMatch(/warning_lead_minutes/i)

      const { req: patchReq, res: patchRes } = createApiRequest({
        method: 'PATCH',
        body: {
          id: 1,
          warning_lead_minutes: invalidLead,
        },
      })
      await handler(patchReq, patchRes)
      expect(patchRes._getStatusCode()).toBe(400)
      expect(patchRes._getJSONData().error).toMatch(/warning_lead_minutes/i)
    }
  })
})
