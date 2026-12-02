import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  hotel: vi.fn(), user: vi.fn(), rpc: vi.fn(), rescore: vi.fn(),
}))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/admin/rescore', () => ({ rescoreHotels: mocks.rescore }))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ single: mocks.hotel }) }) }),
    auth: { admin: { getUserById: mocks.user } }, rpc: mocks.rpc,
  }),
}))
import { applyEditSuggestion, decideClaim, requestClaim } from './store'

beforeEach(() => {
  vi.resetAllMocks()
  mocks.hotel.mockResolvedValue({ data: { website: 'https://hotel.test' }, error: null })
  mocks.user.mockResolvedValue({ data: { user: { email: 'info@hotel.test', email_confirmed_at: '2026-09-28' } }, error: null })
  mocks.rpc.mockResolvedValue({ data: 'pending', error: null })
})

const input = { hotelId: 'hotel', userId: 'user', mode: 'email' as const, message: null }
describe('claim authorization', () => {
  it('requires confirmation as well as matching e-mail domain', async () => {
    mocks.user.mockResolvedValue({ data: { user: { email: 'info@hotel.test', email_confirmed_at: null } }, error: null })
    await requestClaim(input)
    expect(mocks.rpc).toHaveBeenCalledWith('request_hotel_claim', expect.objectContaining({ p_automatic: false }))
  })
  it('allows confirmed matching addresses', async () => {
    await requestClaim(input)
    expect(mocks.rpc).toHaveBeenCalledWith('request_hotel_claim', expect.objectContaining({ p_automatic: true }))
  })
  it('honors a manual verification request even with a matching address', async () => {
    await requestClaim({ ...input, mode: 'phone', message: 'Please call reception' })
    expect(mocks.rpc).toHaveBeenCalledWith('request_hotel_claim', expect.objectContaining({ p_automatic: false }))
  })
  it('does not approve unrelated verified addresses', async () => {
    mocks.user.mockResolvedValue({ data: { user: { email: 'info@other.test', email_confirmed_at: '2026-09-28' } }, error: null })
    await requestClaim(input)
    expect(mocks.rpc).toHaveBeenCalledWith('request_hotel_claim', expect.objectContaining({ p_automatic: false }))
  })
  it('does not write if the auth lookup fails', async () => {
    mocks.user.mockResolvedValue({ data: { user: null }, error: { message: 'auth unavailable' } })
    await expect(requestClaim(input)).rejects.toThrow('auth unavailable')
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('surfaces transaction errors instead of claiming success', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: 'transaction failed' } })
    await expect(decideClaim('claim', true, 'editor')).rejects.toThrow('transaction failed')
  })
})

describe('proposal publication', () => {
  it('does not rescore a rejected/invalid proposal', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: 'invalid proposal value' } })
    await expect(applyEditSuggestion('proposal', true, 'editor')).rejects.toThrow('invalid proposal value')
    expect(mocks.rescore).not.toHaveBeenCalled()
  })
  it('retries rescoring after a transient failure in an approved proposal', async () => {
    mocks.rpc.mockResolvedValue({ data: 'hotel', error: null })
    mocks.rescore.mockRejectedValueOnce(new Error('unavailable')).mockResolvedValueOnce(undefined)
    await expect(applyEditSuggestion('proposal', true, 'editor')).rejects.toThrow('unavailable')
    await expect(applyEditSuggestion('proposal', true, 'editor')).resolves.toBeUndefined()
    expect(mocks.rescore).toHaveBeenLastCalledWith(['hotel'])
  })
})
