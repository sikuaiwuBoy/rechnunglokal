export const RL_LICENSE_STORAGE_KEY = 'rechnunglokal_pro_license_v1';
export const CREEM_CLIENT_ACTIVATE_URL = 'https://api.creem.io/v1/client/licenses/activate';
export const CREEM_CLIENT_VALIDATE_URL = 'https://api.creem.io/v1/client/licenses/validate';

export interface StoredLicense {
  key: string;
  instanceId: string;
  productId: string;
  activatedAt: string;
  lastValidatedAt: string;
}

export interface LicenseCheckResult {
  ok: boolean;
  offlineKept?: boolean;
  license?: StoredLicense;
  error?: string;
}

interface CreemLicenseApiResponse {
  key?: string;
  status?: string;
  product_id?: string;
  instance?: {
    id?: string;
    name?: string;
    status?: string;
  };
  message?: string;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

function getDefaultStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadStoredLicense(storage: Storage | null = getDefaultStorage()): StoredLicense | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(RL_LICENSE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLicense>;
    if (typeof parsed.key === 'string' && typeof parsed.instanceId === 'string' && parsed.key && parsed.instanceId) {
      return {
        key: parsed.key,
        instanceId: parsed.instanceId,
        productId: typeof parsed.productId === 'string' ? parsed.productId : '',
        activatedAt: typeof parsed.activatedAt === 'string' ? parsed.activatedAt : new Date().toISOString(),
        lastValidatedAt:
          typeof parsed.lastValidatedAt === 'string' ? parsed.lastValidatedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredLicense(
  license: StoredLicense,
  storage: Storage | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(RL_LICENSE_STORAGE_KEY, JSON.stringify(license));
  } catch {
    // ignore quota errors
  }
}

export function clearStoredLicense(storage: Storage | null = getDefaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(RL_LICENSE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function isResponseActive(data: CreemLicenseApiResponse): boolean {
  if (data.status && data.status.toLowerCase() !== 'active') return false;
  if (data.instance?.status && data.instance.status.toLowerCase() !== 'active') return false;
  if (!data.status && !data.instance?.status) return false;
  return true;
}

export function getDefaultInstanceName(): string {
  try {
    if (typeof navigator !== 'undefined') {
      const platform = navigator.platform || 'browser';
      return `rl-web-${platform.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`;
    }
  } catch {
    // ignore
  }
  return 'rl-web-device';
}

export async function activateLicenseKey(
  rawKey: string,
  allowedProductIds: string[] = [],
  options?: {
    instanceName?: string;
    fetchFn?: FetchLike;
    storage?: Storage | null;
  }
): Promise<LicenseCheckResult> {
  const key = rawKey.trim().toUpperCase();
  if (!key || key.length < 6) {
    return { ok: false, error: 'Bitte geben Sie einen gültigen Lizenzschlüssel ein.' };
  }

  const fetchImpl = options?.fetchFn ?? globalThis.fetch;
  if (!fetchImpl) {
    return { ok: false, error: 'Browser network API unavailable.' };
  }

  try {
    const res = await fetchImpl(CREEM_CLIENT_ACTIVATE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key,
        instance_name: options?.instanceName ?? getDefaultInstanceName(),
      }),
    });

    if (!res.ok) {
      let msg = 'Lizenzschlüssel konnte nicht aktiviert werden.';
      try {
        const errBody = (await res.json()) as CreemLicenseApiResponse;
        if (errBody.message) msg = errBody.message;
      } catch {
        // ignore
      }
      return { ok: false, error: msg };
    }

    const data = (await res.json()) as CreemLicenseApiResponse;
    const validIds = allowedProductIds.filter(Boolean);
    if (validIds.length > 0 && data.product_id && !validIds.includes(data.product_id)) {
      return { ok: false, error: 'Dieser Schlüssel gehört zu einem anderen Produkt.' };
    }
    if (!isResponseActive(data)) {
      return { ok: false, error: 'Dieser Lizenzschlüssel ist inaktiv oder erstattet.' };
    }
    const instanceId = data.instance?.id;
    if (!instanceId) {
      return { ok: false, error: 'Keine Aktivierungs-ID erhalten.' };
    }

    const now = new Date().toISOString();
    const license: StoredLicense = {
      key: data.key ?? key,
      instanceId,
      productId: data.product_id ?? validIds[0] ?? '',
      activatedAt: now,
      lastValidatedAt: now,
    };
    saveStoredLicense(license, options?.storage);
    return { ok: true, license };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : 'Netzwerkfehler bei der Lizenzprüfung.',
    };
  }
}

export async function validateStoredLicense(
  allowedProductIds: string[] = [],
  options?: {
    fetchFn?: FetchLike;
    storage?: Storage | null;
  }
): Promise<LicenseCheckResult> {
  const storage = options?.storage ?? getDefaultStorage();
  const stored = loadStoredLicense(storage);
  if (!stored) return { ok: false };

  const fetchImpl = options?.fetchFn ?? globalThis.fetch;
  if (!fetchImpl) return { ok: true, offlineKept: true, license: stored };

  try {
    const res = await fetchImpl(CREEM_CLIENT_VALIDATE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: stored.key,
        instance_id: stored.instanceId,
      }),
    });

    if (res.status === 400 || res.status === 404) {
      clearStoredLicense(storage);
      return { ok: false, error: 'Gespeicherte Lizenz ungültig.' };
    }
    if (!res.ok) {
      return { ok: true, offlineKept: true, license: stored };
    }

    const data = (await res.json()) as CreemLicenseApiResponse;
    const validIds = allowedProductIds.filter(Boolean);
    if (validIds.length > 0 && data.product_id && !validIds.includes(data.product_id)) {
      clearStoredLicense(storage);
      return { ok: false, error: 'Produkt-ID stimmt nicht überein.' };
    }
    if (!isResponseActive(data)) {
      clearStoredLicense(storage);
      return { ok: false, error: 'Lizenz inaktiv.' };
    }

    const updated: StoredLicense = {
      ...stored,
      productId: data.product_id ?? stored.productId,
      lastValidatedAt: new Date().toISOString(),
    };
    saveStoredLicense(updated, storage);
    return { ok: true, license: updated };
  } catch {
    return { ok: true, offlineKept: true, license: stored };
  }
}
