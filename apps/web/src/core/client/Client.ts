import { RequestType, type RoundRequestData, type RoundResponseData } from './types';

const SESSION_STORAGE_KEY = 'wof_session_id';

function getOrCreateSessionId(): string {
  try {
    const existing = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && existing.trim().length > 0) return existing;
    const generated = crypto.randomUUID();
    window.localStorage.setItem(SESSION_STORAGE_KEY, generated);
    return generated;
  } catch {
    return crypto.randomUUID();
  }
}

function saveSessionId(id: string): void {
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, id);
  } catch {
    // ignore storage failures
  }
}

export interface ClientWrapper {
  request<T extends RequestType>(
    type: T,
    params?: RoundRequestData<T>
  ): Promise<RoundResponseData<T>>;
  requestRoundData(): Promise<RoundResponseData<RequestType.Spin>>;
  awaitRoundResponse(): Promise<RoundResponseData<RequestType.Spin> | undefined>;
}

export class Client implements ClientWrapper {
  private roundDataPromise?: Promise<RoundResponseData<RequestType.Spin>>;

  async request<T extends RequestType>(
    type: T,
    _params?: RoundRequestData<T>
  ): Promise<RoundResponseData<T>> {
    const sessionId = getOrCreateSessionId();
    const { url, method } = this.resolveEndpoint(type);

    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-session-id': sessionId,
      },
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(`API ${method} ${url} failed (${response.status}): ${errorText || response.statusText}`);
    }

    const payload = (await response.json()) as RoundResponseData<T> & { sessionId?: string };
    if (payload.sessionId) {
      saveSessionId(payload.sessionId);
    }
    return payload;
  }

  requestRoundData(): Promise<RoundResponseData<RequestType.Spin>> {
    if (!this.roundDataPromise) {
      this.roundDataPromise = this.request(RequestType.Spin, {});
    }
    return this.roundDataPromise;
  }

  async awaitRoundResponse(): Promise<RoundResponseData<RequestType.Spin> | undefined> {
    if (!this.roundDataPromise) return undefined;
    try {
      const data = await this.roundDataPromise;
      return data;
    } finally {
      this.roundDataPromise = undefined;
    }
  }

  private resolveEndpoint(type: RequestType): { url: string; method: 'GET' | 'POST' } {
    switch (type) {
      case RequestType.Default:
        return { url: '/api/init', method: 'GET' };
      case RequestType.Spin:
        return { url: '/api/round/spin', method: 'POST' };
      case RequestType.Reset:
        return { url: '/api/round/reset', method: 'POST' };
    }
  }
}
