export type ApiMode = 'demo' | 'live';

let currentToken: string | null = null;
let currentMode: ApiMode = 'demo';

export function setApiToken(token: string | null): void {
  currentToken = token;
}

export function getApiToken(): string | null {
  return currentToken;
}

export function setApiMode(mode: ApiMode): void {
  currentMode = mode;
}

export function getApiMode(): ApiMode {
  return currentMode;
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('x-kaam-mode', currentMode);
  if (currentToken) {
    headers.set('Authorization', `Bearer ${currentToken}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const text = await response.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = { error: text };
    }
  }

  if (!response.ok) {
    const message =
      (typeof json.error === 'string' && json.error) ||
      `Request failed with status ${response.status}`;
    throw new Error(message);
  }
  return json as T;
}
