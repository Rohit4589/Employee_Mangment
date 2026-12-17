import { PoolClient } from 'pg';
import { query } from '../db/pool.js';

export async function recordAuditLog(
  params: {
    actorUserId: string;
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Record<string, unknown>;
  },
  client?: PoolClient,
): Promise<void> {
  const sql = `
    INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
    VALUES ($1, $2, $3, $4, $5::jsonb)
  `;
  const values = [
    params.actorUserId,
    params.action,
    params.entityType,
    params.entityId ?? null,
    JSON.stringify(params.metadata ?? {}),
  ];

  if (client) {
    await client.query(sql, values);
  } else {
    await query(sql, values);
  }
}
