import { PoolClient } from 'pg';
import { query } from '../../db/pool.js';
import { UserRole } from '../../utils/jwt.js';

export interface AuthUserRow {
  user_id: string;
  email: string;
  password_hash: string;
  role: UserRole;
  is_active: boolean;
  last_login_at: string | null;
  employee_id: string | null;
  employee_code: string | null;
  full_name: string | null;
  department: string | null;
  designation: string | null;
  employee_status: string | null;
}

export interface RefreshTokenRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: string;
  revoked_at: string | null;
}

const USER_WITH_EMPLOYEE_SELECT = `
  SELECT
    u.id AS user_id,
    u.email,
    u.password_hash,
    u.role,
    u.is_active,
    u.last_login_at,
    e.id AS employee_id,
    e.employee_code,
    e.full_name,
    e.department,
    e.designation,
    e.status AS employee_status
  FROM users u
  LEFT JOIN employees e ON e.user_id = u.id
`;

export async function findAuthUserByEmail(email: string): Promise<AuthUserRow | null> {
  const result = await query<AuthUserRow>(`${USER_WITH_EMPLOYEE_SELECT} WHERE LOWER(u.email) = LOWER($1)`, [
    email,
  ]);
  return result.rows[0] ?? null;
}

export async function findAuthUserById(userId: string): Promise<AuthUserRow | null> {
  const result = await query<AuthUserRow>(`${USER_WITH_EMPLOYEE_SELECT} WHERE u.id = $1`, [userId]);
  return result.rows[0] ?? null;
}

export async function updateLastLogin(userId: string): Promise<void> {
  await query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [userId]);
}

export async function saveRefreshToken(
  userId: string,
  tokenHash: string,
  expiresAt: Date,
  client?: PoolClient,
): Promise<void> {
  const sql = `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`;
  if (client) {
    await client.query(sql, [userId, tokenHash, expiresAt]);
  } else {
    await query(sql, [userId, tokenHash, expiresAt]);
  }
}

export async function findRefreshTokenByHash(
  tokenHash: string,
  client?: PoolClient,
): Promise<RefreshTokenRow | null> {
  const sql = `SELECT id, user_id, token_hash, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = $1`;
  const result = client
    ? await client.query<RefreshTokenRow>(sql, [tokenHash])
    : await query<RefreshTokenRow>(sql, [tokenHash]);
  return result.rows[0] ?? null;
}

export async function revokeRefreshTokenById(id: string, client?: PoolClient): Promise<void> {
  const sql = `UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1`;
  if (client) {
    await client.query(sql, [id]);
  } else {
    await query(sql, [id]);
  }
}

export async function revokeRefreshTokenByHash(tokenHash: string): Promise<void> {
  await query(`UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL`, [
    tokenHash,
  ]);
}

export async function updateUserPasswordHash(userId: string, passwordHash: string): Promise<void> {
  await query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [passwordHash, userId]);
}
