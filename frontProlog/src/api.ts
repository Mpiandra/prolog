export type Meta = {
  suspects: string[];
  crimes: string[];
};

export type CheckPayload = {
  suspect: string;
  crime: string;
};

export type Explanation = {
  rule: string;
  facts_true: string[];
  facts_false: string[];
  reasoning: string[];
};

export type CheckResponse = {
  result: 'guilty' | 'not_guilty';
  explanation: Explanation;
};

export type ApiError = { error: string };

export async function fetchMeta(): Promise<Meta> {
  const res = await fetch('/api/meta');
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Meta failed: ${res.status} ${txt}`);
  }
  return res.json();
}

export async function checkGuilt(payload: CheckPayload): Promise<CheckResponse> {
  const res = await fetch('/api/check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const maybeErr: ApiError = await res.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(maybeErr.error || `HTTP ${res.status}`);
  }

  return res.json();
}
