// Admin panel HTTP mijozi. Diler tokeni va refresh mantiqidan butunlay alohida:
// o'z localStorage kaliti, refresh yo'q (12 soatlik token tugasa — qayta kirish).
import { API_URL, IS_MOCK } from '../api';
import { AppError, httpRequest, listOf, mapOf } from '../api/http';
import { createMockAdminApi } from './mock';
import type { AdminApi, AdminStats, Dealership, DealershipPage, DealershipPatch, DealershipQuery, NewDealership, SubscriptionKind, SubscriptionTerm } from './types';

type Json = Record<string, unknown>;

// ---------- Token ----------
const ADMIN_TOKEN_KEY = 'avtohisob.admin.token.v1';

interface StoredToken {
  token: string;
  expiresAt: number;
}

export const adminTokenStore = {
  get(): string | null {
    try {
      const raw = localStorage.getItem(ADMIN_TOKEN_KEY);
      if (!raw) return null;
      const t = JSON.parse(raw) as StoredToken;
      if (!t?.token || Date.now() >= t.expiresAt) {
        localStorage.removeItem(ADMIN_TOKEN_KEY);
        return null;
      }
      return t.token;
    } catch {
      return null;
    }
  },
  set(token: string, expiresInSec: number) {
    try {
      const t: StoredToken = { token, expiresAt: Date.now() + Math.max(60, expiresInSec - 60) * 1000 };
      localStorage.setItem(ADMIN_TOKEN_KEY, JSON.stringify(t));
    } catch {
      /* ignore */
    }
  },
  clear() {
    try {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};

// ---------- Moslashtirgichlar (snake_case → camelCase) ----------
const str = (v: unknown) => (v == null ? '' : String(v));
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const dateOnly = (v: unknown) => (v ? String(v).slice(0, 10) : null);

function subKind(j: Json): SubscriptionKind | null {
  const k = j.subscription_kind;
  if (k === 'trial' || k === 'months' || k === 'manual') return k;
  // Eski server / eski salon: kind yo'q — oylar bo'lsa "oylar".
  return j.subscription_months == null ? null : 'months';
}

/** Muddat → so'rov maydoni (aynan bittasi). */
export function termBody(t: SubscriptionTerm): Json {
  return 'months' in t ? { months: t.months } : 'days' in t ? { days: t.days } : { until: t.until };
}

export function toDealership(j: Json): Dealership {
  return {
    id: str(j.id),
    dealershipName: str(j.dealership_name),
    ownerName: str(j.owner_name),
    phone: str(j.phone),
    status: j.status === 'blocked' || j.status === 'BLOCKED' ? 'blocked' : 'active',
    paidUntil: dateOnly(j.paid_until),
    createdAt: str(j.created_at),
    lastLoginAt: j.last_login_at ? String(j.last_login_at) : null,
    carsCount: num(j.cars_count),
    salesCount: num(j.sales_count),
    storageBytes: num(j.storage_bytes),
    subscriptionMonths: j.subscription_months == null ? null : num(j.subscription_months),
    subscriptionPrice: j.subscription_price == null ? null : num(j.subscription_price),
    subscriptionAt: j.subscription_at ? String(j.subscription_at) : null,
    subscriptionKind: subKind(j),
    subscriptionDays: j.subscription_days == null ? null : num(j.subscription_days),
    subscriptionUntil: dateOnly(j.subscription_until),
    lockedUntil: j.locked_until ? String(j.locked_until) : null,
    failedAttempts: num(j.failed_attempts),
  };
}

function toStats(j: Json): AdminStats {
  return {
    total: num(j.dealerships_total),
    active: num(j.active),
    blocked: num(j.blocked),
    expired: num(j.expired),
    storageBytesTotal: num(j.storage_bytes_total),
    diskFreeBytes: j.disk_free_bytes == null ? null : num(j.disk_free_bytes),
  };
}

function patchBody(p: DealershipPatch): Json {
  const b: Json = {};
  if (p.dealershipName !== undefined) b.dealership_name = p.dealershipName;
  if (p.ownerName !== undefined) b.owner_name = p.ownerName;
  if (p.status !== undefined) b.status = p.status;
  if (p.paidUntil !== undefined) b.paid_until = p.paidUntil;
  return b;
}

// ---------- Server ----------
function createRemoteAdminApi(baseUrl: string, onUnauthorized: () => void): AdminApi {
  async function request(method: string, path: string, body?: unknown, auth = true): Promise<unknown> {
    const token = auth ? adminTokenStore.get() : null;
    if (auth && !token) {
      onUnauthorized();
      throw new AppError('Sessiya tugadi. Qaytadan kiring', 401);
    }
    try {
      return await httpRequest(baseUrl, method, `/admin${path}`, body, token);
    } catch (e) {
      if (auth && e instanceof AppError && e.status === 401) {
        adminTokenStore.clear();
        onUnauthorized();
        throw new AppError('Sessiya tugadi. Qaytadan kiring', 401);
      }
      throw e;
    }
  }

  return {
    async login(login, password) {
      try {
        const d = mapOf(await request('POST', '/auth/login', { login, password }, false));
        const accessToken = str(d.access_token);
        if (!accessToken) throw new AppError('Server javobi noto‘g‘ri', 500);
        return { accessToken, expiresIn: num(d.expires_in) || 12 * 3600 };
      } catch (e) {
        if (e instanceof AppError && e.status === 404) throw new AppError('Admin panel serverda yoqilmagan', 404);
        if (e instanceof AppError && e.status === 401) throw new AppError('Login yoki parol noto‘g‘ri', 401);
        throw e;
      }
    },
    async stats() {
      return toStats(mapOf(await request('GET', '/stats')));
    },
    async list(q: DealershipQuery): Promise<DealershipPage> {
      const params = new URLSearchParams({ page: String(q.page), limit: '20' });
      if (q.search.trim()) params.set('search', q.search.trim());
      if (q.status !== 'all') params.set('status', q.status);
      const data = await request('GET', `/dealerships?${params}`);
      const meta = mapOf(mapOf(data).meta);
      const items = listOf(data).map(toDealership);
      return {
        items,
        page: num(meta.page) || q.page,
        totalPages: Math.max(1, num(meta.total_pages)),
        total: num(meta.total ?? items.length),
      };
    },
    async create(d: NewDealership) {
      try {
        const res = await request('POST', '/dealerships', {
          dealership_name: d.dealershipName,
          owner_name: d.ownerName,
          phone: d.phone,
          password: d.password,
          ...termBody(d.term),
          price: d.price,
        });
        return toDealership(mapOf(res));
      } catch (e) {
        if (e instanceof AppError && e.status === 409) throw new AppError('Bu telefon raqami bilan akkaunt allaqachon bor', 409, e.details, e.code);
        throw e;
      }
    },
    async update(id, patch) {
      return toDealership(mapOf(await request('PATCH', `/dealerships/${encodeURIComponent(id)}`, patchBody(patch))));
    },
    async extend(id, term, price) {
      return toDealership(mapOf(await request('POST', `/dealerships/${encodeURIComponent(id)}/subscription`, { ...termBody(term), price })));
    },
    async resetPassword(id, password) {
      await request('POST', `/dealerships/${encodeURIComponent(id)}/reset-password`, { password });
    },
    async unlockLogin(id) {
      await request('POST', `/dealerships/${encodeURIComponent(id)}/unlock`);
    },
  };
}

export function createAdminApi(onUnauthorized: () => void): AdminApi {
  return IS_MOCK ? createMockAdminApi(onUnauthorized) : createRemoteAdminApi(API_URL, onUnauthorized);
}
