import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, POST } from '../app/api/monitoring/route';
import { DataStore } from '../lib/db/store';

describe('/api/monitoring API', () => {
  it('returns 401 when not logged in', async () => {
    const getReq = new NextRequest('http://localhost:3000/api/monitoring?companyId=test');
    const getRes = await GET(getReq);
    expect(getRes.status).toBe(401);

    const postReq = new NextRequest('http://localhost:3000/api/monitoring', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyId: 'test', enabled: true }),
    });
    const postRes = await POST(postReq);
    expect(postRes.status).toBe(401);
  });
});
