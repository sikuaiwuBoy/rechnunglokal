import { SITE_CONFIG } from '../config/site';
import type { ProBatchExporter } from './freePreviewExport';

export const RL_LICENSE_STORAGE_KEY = 'rechnunglokal_pro_license_v1';
export const LICENSE_GATE_URL = `${SITE_CONFIG.supabaseApiBase}/license-gate`;

export interface StoredLicense {
  key: string;
  instanceId: string;
  productId: string;
  tier?: 'pro' | 'team';
  activatedAt: string;
  lastValidatedAt: string;
}

export interface LicenseCheckResult {
  ok: boolean;
  license?: StoredLicense;
  proEngine?: ProBatchExporter;
  error?: string;
}

interface LicenseGateResponse {
  ok?: boolean;
  tier?: 'pro' | 'team';
  error?: string;
  license?: {
    key?: string;
    instanceId?: string;
    productId?: string;
    validatedAt?: string;
  };
  proRuntime?: string;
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
        tier: parsed.tier === 'team' ? 'team' : 'pro',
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

export function compileProRuntime(source: unknown): ProBatchExporter | null {
  if (typeof source !== 'string' || source.length < 100) return null;
  try {
    const fn = new Function(`"use strict"; return (${source});`);
    const mod = fn() as Partial<ProBatchExporter> | null;
    if (
      mod &&
      typeof mod.exportDatev === 'function' &&
      typeof mod.exportSummary === 'function' &&
      typeof mod.exportLines === 'function'
    ) {
      return {
        exportDatev: mod.exportDatev,
        exportSummary: mod.exportSummary,
        exportLines: mod.exportLines,
        exportJson:
          typeof mod.exportJson === 'function'
            ? mod.exportJson
            : (results) =>
                JSON.stringify(
                  results.map(({ rawXml: _omit, ...rest }) => rest),
                  null,
                  2
                ),
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Zero-Trust Server-Side License Activation:
 * Verifies the Creem license key via our Frankfurt Supabase Edge Function (`license-gate`).
 * Unlimited batch export runtime is ONLY delivered by the server after Creem confirms active status.
 * Zero invoice files ever touch the server.
 */
export async function activateLicenseKey(
  rawKey: string,
  _allowedProductIds: string[] = [],
  options?: {
    instanceName?: string;
    fetchFn?: FetchLike;
    storage?: Storage | null;
    gateUrl?: string;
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
    const res = await fetchImpl(options?.gateUrl ?? LICENSE_GATE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'activate',
        key,
        instanceName: options?.instanceName ?? getDefaultInstanceName(),
      }),
    });

    const data = (await res.json().catch(() => ({}))) as LicenseGateResponse;
    if (!res.ok || !data.ok || !data.license?.instanceId) {
      return {
        ok: false,
        error: data.error || 'Lizenzschlüssel konnte nicht aktiviert werden.',
      };
    }

    const proEngine = compileProRuntime(data.proRuntime);
    if (!proEngine) {
      return {
        ok: false,
        error: 'Pro-Exportmodul konnte nicht geladen werden. Bitte erneut versuchen.',
      };
    }

    const now = data.license.validatedAt || new Date().toISOString();
    const license: StoredLicense = {
      key: data.license.key || key,
      instanceId: data.license.instanceId,
      productId: data.license.productId || '',
      tier: data.tier === 'team' ? 'team' : 'pro',
      activatedAt: now,
      lastValidatedAt: now,
    };
    saveStoredLicense(license, options?.storage);
    return { ok: true, license, proEngine };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : 'Netzwerkfehler bei der Lizenzprüfung.',
    };
  }
}

/**
 * Zero-Trust Startup Validation:
 * Never unlocks Pro from localStorage alone. Always validates the cached key against
 * `license-gate` and requires a fresh server-delivered `proRuntime` in memory.
 */
export async function validateStoredLicense(
  _allowedProductIds: string[] = [],
  options?: {
    fetchFn?: FetchLike;
    storage?: Storage | null;
    gateUrl?: string;
  }
): Promise<LicenseCheckResult> {
  const storage = options?.storage ?? getDefaultStorage();
  const stored = loadStoredLicense(storage);
  if (!stored) return { ok: false };

  const fetchImpl = options?.fetchFn ?? globalThis.fetch;
  if (!fetchImpl) return { ok: false, error: 'Offline-Webprüfung nicht verfügbar.' };

  try {
    const res = await fetchImpl(options?.gateUrl ?? LICENSE_GATE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'validate',
        key: stored.key,
        instanceId: stored.instanceId,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as LicenseGateResponse;
    if (!res.ok || !data.ok) {
      // Any rejection (including forged localStorage entries) immediately wipes local cache
      if (res.status === 400 || res.status === 403 || res.status === 404) {
        clearStoredLicense(storage);
      }
      return { ok: false, error: data.error || 'Gespeicherte Lizenz ungültig.' };
    }

    const proEngine = compileProRuntime(data.proRuntime);
    if (!proEngine) {
      return { ok: false, error: 'Pro-Exportmodul ungültig.' };
    }

    const updated: StoredLicense = {
      ...stored,
      productId: data.license?.productId || stored.productId,
      tier: data.tier === 'team' ? 'team' : stored.tier || 'pro',
      lastValidatedAt: data.license?.validatedAt || new Date().toISOString(),
    };
    saveStoredLicense(updated, storage);
    return { ok: true, license: updated, proEngine };
  } catch {
    // Zero-trust: do NOT unlock web Pro when verification cannot reach server
    // (Paid buyers have the standalone air-gapped Offline HTML edition for offline use.)
    return { ok: false, error: 'Lizenzprüfung offline nicht möglich.' };
  }
}
