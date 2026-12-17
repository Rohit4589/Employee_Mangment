import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { signAccessToken } from '../utils/jwt.js';

describe('Auth & RBAC API guards', () => {
  const app = createApp();

  const employeeToken = signAccessToken({
    sub: '11111111-1111-4111-8111-111111111111',
    email: 'employee@company.com',
    role: 'EMPLOYEE',
    employeeId: '22222222-2222-4222-8222-222222222222',
  });

  const adminToken = signAccessToken({
    sub: '33333333-3333-4333-8333-333333333333',
    email: 'admin@company.com',
    role: 'ADMIN',
    employeeId: '44444444-4444-4444-8444-444444444444',
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/v1/dashboard/employee');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('blocks EMPLOYEE role from accessing Admin endpoints with 403', async () => {
    const endpoints = [
      { method: 'get' as const, path: '/api/v1/dashboard/admin' },
      { method: 'get' as const, path: '/api/v1/employees' },
      { method: 'get' as const, path: '/api/v1/attendance' },
      { method: 'post' as const, path: '/api/v1/payroll/generate' },
    ];

    for (const ep of endpoints) {
      const res = await request(app)[ep.method](ep.path)
        .set('Authorization', `Bearer ${employeeToken}`)
        .send({ month: 12, year: 2026 });

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('FORBIDDEN');
    }
  });

  it('validates login request body before hitting database', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'not-an-email',
      password: '123',
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('validates employee creation payload for ADMIN before DB operations', async () => {
    const res = await request(app)
      .post('/api/v1/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: 'bad-email',
        baseSalary: -100,
      });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});
