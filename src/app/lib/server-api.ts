export class StoreApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'StoreApiError';
  }
}

export async function storeApi<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch('/api/store/' + path, {
      method,
      cache: 'no-store',
      headers: body === undefined ? undefined : {'Content-Type': 'application/json'},
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new StoreApiError('ارتباط شبکه با سایت برقرار نشد. (NETWORK)', 0);
  }
  let result;
  try {
    result = await response.json();
  } catch {
    throw new StoreApiError(`پاسخ سرور معتبر نیست. (HTTP ${response.status})`, response.status);
  }
  if (!response.ok) {
    throw new StoreApiError(result?.error || `ارتباط با سرور ناموفق بود. (HTTP ${response.status})`, response.status);
  }
  return result as T;
}
