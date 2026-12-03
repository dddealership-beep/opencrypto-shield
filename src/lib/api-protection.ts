type Entry = {
  count: number;
  expires: number;
};

const requests = new Map<string, Entry>();

const WINDOW = 60000;
const LIMIT = 30;
const MAX_ENTRIES = 10000;

let totalRequests = 0;
let blockedRequests = 0;

export function protectRequest(key: string, limit = LIMIT) {
  const now = Date.now();

  totalRequests++;

  for (const [id, entry] of requests) {
    if (entry.expires <= now) {
      requests.delete(id);
    }
  }

  let entry = requests.get(key);

  if (!entry) {
    if (requests.size >= MAX_ENTRIES) {
      blockedRequests++;

      return {
        allowed: false,
        remaining: 0,
        retryAfter: 60
      };
    }

    entry = {
      count: 0,
      expires: now + WINDOW
    };

    requests.set(key, entry);
  }

  entry.count++;

  const allowed = entry.count <= limit;

  if (!allowed) {
    blockedRequests++;
  }

  return {
    allowed,
    remaining: Math.max(0, limit - entry.count),
    retryAfter: Math.max(
      1,
      Math.ceil((entry.expires - now) / 1000)
    )
  };
}

export function getApiStats() {
  return {
    totalRequests,
    blockedRequests,
    activeBuckets: requests.size,
    limitPerMinute: LIMIT,
    storage: "PROCESS_MEMORY",
    persistent: false
  };
}
