export interface KeyRecord { id: string; sha256: string; limitPerMinute: number }
export function hashKey(key: string): string;
export function createApiKey(id: string, limitPerMinute?: number): { key: string; record: KeyRecord };
export function parseKeyConfig(raw?: string): KeyRecord[];
export function authenticateApi(authorization: string | null, entries: KeyRecord[]): { kind: 'public' } | { kind: 'invalid' } | { kind: 'key'; id: string; limitPerMinute: number };
