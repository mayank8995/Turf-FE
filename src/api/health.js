import { http } from './client.js';

/**
 * GET /health: server status and whether the database is connected.
 *
 * Backend response: { status: 'ok', db: 'connected', uptime: <seconds> }
 *
 * Resolves even when the server reports itself unhealthy (e.g. 503), since that's an
 * answer, not an error. Rejects only if the server can't be reached.
 *
 * @returns {Promise<{ ok: boolean, status: string, dbConnected: boolean, db: string, uptime: number, raw: object }>}
 */
export async function getHealth({ signal } = {}) {
  const res = await http.get('/health', {
    signal,
    timeout: 5000,
    validateStatus: (status) => status < 600, // any HTTP answer is a health report
  });
  const data = res.data ?? {};
  const dbConnected = data.db === 'connected';
  return {
    ok: res.status === 200 && data.status === 'ok' && dbConnected,
    status: data.status ?? 'unknown',
    dbConnected,
    db: data.db ?? 'unknown',
    uptime: data.uptime,
    raw: data,
  };
}
