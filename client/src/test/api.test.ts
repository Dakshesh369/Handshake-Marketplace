import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from '../lib/api';

function mockResponse(
  status: number,
  payload: unknown,
  headers: Record<string, string> = {},
): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    json: async () => payload,
  } as Response;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('API client', () => {
  it('returns the parsed JSON payload on success', async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockResponse(200, { project: { id: 'p1' } }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await api.get<{ project: { id: string } }>('/projects/p1');

    expect(result.project.id).toBe('p1');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/projects/p1',
      expect.objectContaining({
        method: 'GET',
        credentials: 'include',
      }),
    );
  });

  it('preserves validation fields, error code, and request id', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      mockResponse(
        400,
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Please fix the highlighted fields.',
            fields: { budgetMaxCents: ['Maximum budget is too low.'] },
            requestId: 'req_123',
          },
        },
        { 'x-request-id': 'req_123' },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const promise = api.post('/projects', { title: 'x' });
    await expect(promise).rejects.toBeInstanceOf(ApiError);
    const error = (await promise.catch((caught: unknown) => caught)) as ApiError;

    expect(error.status).toBe(400);
    expect(error.isValidation).toBe(true);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.fields.budgetMaxCents).toEqual(['Maximum budget is too low.']);
    expect(error.requestId).toBe('req_123');
  });

  it('emits a session-expired event for authenticated requests but not silent ones', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        mockResponse(401, { error: { code: 'UNAUTHENTICATED', message: 'Sign in first.' } }),
      );
    vi.stubGlobal('fetch', fetchMock);
    const handler = vi.fn();
    window.addEventListener('handshake:session-expired', handler);

    await expect(api.get('/users/profile')).rejects.toBeInstanceOf(ApiError);
    expect(handler).toHaveBeenCalledTimes(1);

    await expect(api.get('/auth/me', { silentAuth: true })).rejects.toBeInstanceOf(ApiError);
    expect(handler).toHaveBeenCalledTimes(1);

    window.removeEventListener('handshake:session-expired', handler);
  });

  it('handles 204 responses without attempting to parse a body', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      headers: new Headers(),
      json: vi.fn(),
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(api.delete('/ai/conversations/c1')).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalled();
  });

  it('turns a network failure into a stable ApiError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    const error = (await api.get('/projects').catch((caught: unknown) => caught)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.code).toBe('NETWORK_ERROR');
    expect(error.message).toMatch(/could not reach the server/i);
  });
});
