import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, POST } from './route';

describe('/api/v1/mentorship route (#7613)', () => {
  const originalInternalUrl = process.env.INTERNAL_API_URL;
  const originalPublicUrl = process.env.NEXT_PUBLIC_API_URL;

  beforeEach(() => {
    delete process.env.INTERNAL_API_URL;
    delete process.env.NEXT_PUBLIC_API_URL;
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env.INTERNAL_API_URL = originalInternalUrl;
    process.env.NEXT_PUBLIC_API_URL = originalPublicUrl;
  });

  it('delegates GET requests to backend mentorship endpoint when configured', async () => {
    process.env.INTERNAL_API_URL = 'http://backend.local/api/v1';
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ success: true, data: [{ id: 'db-1', username: 'ada' }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const req = new NextRequest('http://localhost/api/v1/mentorship?language=rust');
    const res = await GET(req);
    const json = (await res.json()) as { success: boolean; data: Array<{ id: string }> };

    expect(fetchSpy).toHaveBeenCalledWith(
      'http://backend.local/api/v1/mentorship?language=rust',
      expect.any(Object),
    );
    expect(json.success).toBe(true);
    expect(json.data[0].id).toBe('db-1');
  });

  it('falls back cleanly to mentor catalog filtering and supports POST updates', async () => {
    const getReq = new NextRequest('http://localhost/api/v1/mentorship?language=rust');
    const getRes = await GET(getReq);
    const getJson = (await getRes.json()) as {
      success: boolean;
      data: Array<{ matchingTech: string[]; topLanguages: Array<{ name: string }> }>;
    };

    expect(getJson.success).toBe(true);
    expect(Array.isArray(getJson.data)).toBe(true);

    const postReq = new NextRequest('http://localhost/api/v1/mentorship', {
      method: 'POST',
      body: JSON.stringify({
        isMentor: true,
        availableSlots: 4,
        username: 'test_mentor_7613',
        name: 'Test Mentor',
      }),
    });
    const postRes = await POST(postReq);
    const postJson = (await postRes.json()) as {
      success: boolean;
      data: { isMentor: boolean; availableSlots: number };
    };

    expect(postJson.success).toBe(true);
    expect(postJson.data).toEqual({ isMentor: true, availableSlots: 4 });
  });
});
