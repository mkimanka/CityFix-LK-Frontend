import { api } from './client.js'

/**
 * Calls GET /api/health (public, no auth required) and measures round-trip latency.
 */
export async function fetchApiHealth() {
  const start = performance.now()
  const data = await api.get('/health', { auth: false })
  const latencyMs = Math.max(1, Math.round(performance.now() - start))
  return {
    ok: Boolean(data?.ok),
    latencyMs,
    checkedAt: new Date().toISOString(),
  }
}
