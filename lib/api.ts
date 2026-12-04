export async function postJson(path: string, body: unknown, { headers = {}, timeoutMs = 30_000 } = {}) {
  let res: Response;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    throw new Error(
      (e as Error).name === 'TimeoutError'
        ? 'The server took too long to answer. Reload and check before trying again.'
        : 'Could not reach the server. Check your connection.',
    );
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      data.error ||
        (res.status === 429
          ? 'Too many requests. Please wait a minute.'
          : res.status >= 500
            ? 'The server had a problem. Please try again.'
            : `Request failed (${res.status}).`),
    );
  }
  return data;
}
