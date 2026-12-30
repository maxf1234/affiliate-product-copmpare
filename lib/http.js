export async function getJson(url, { timeoutMs = 7000, ...opts } = {}) {
  const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) {
    // Host only: some of these URLs carry an API key.
    const err = new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export const money = (v) => {
  const n = Number(v);
  return v != null && Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
};
