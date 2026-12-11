// 6-sessiya: A-1 (admin obuna oyi va narxi); xodimlar: qo'shish cheklanmagan, egasi o'chiradi.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError, httpRequest } from '../api/http';
import { adminTokenStore, createAdminApi, toDealership } from '../admin/api';
import { addDays, addMonths, daysLeft, expiryBadge, subscriptionErrors, subscriptionText, termEnd, termOf, todayIso } from '../admin/lib';
import { createMockAdminApi } from '../admin/mock';
import { formatMoney } from '../lib/format';

function reply(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const memoryStorage = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

afterEach(() => vi.unstubAllGlobals());

describe('subscriptionErrors (server DTO bilan bir xil chegaralar)', () => {
  const today = '2026-12-10';
  it('oy: 1–120 butun', () => {
    expect(subscriptionErrors({ months: 0 }, 100, today).term).toBeTruthy();
    expect(subscriptionErrors({ months: 121 }, 100, today).term).toContain('120');
    expect(subscriptionErrors({ months: 1.5 }, 100, today).term).toBeTruthy();
    expect(subscriptionErrors({ months: 1 }, 100, today).term).toBeNull();
    expect(subscriptionErrors({ months: 120 }, 100, today).term).toBeNull();
  });
  it('muddat tanlanmagan — xato; sinov 7 kun; qo‘lda sana faqat bugundan keyin', () => {
    expect(subscriptionErrors(null, 0, today).term).toContain('tanlang');
    expect(subscriptionErrors({ days: 7 }, 0, today).term).toBeNull();
    expect(subscriptionErrors({ days: 0 }, 0, today).term).toBeTruthy();
    expect(subscriptionErrors({ until: today }, 0, today).term).toBeTruthy();
    expect(subscriptionErrors({ until: '2026-12-09' }, 0, today).term).toBeTruthy();
    expect(subscriptionErrors({ until: '2026-12-11' }, 0, today).term).toBeNull();
    expect(subscriptionErrors({ until: '2037-01-01' }, 0, today).term).toBeTruthy();
  });
  it('narx: majburiy, 0 ruxsat (bepul), butun, ≤ 10 000 000', () => {
    const t = { months: 12 };
    expect(subscriptionErrors(t, null, today).price).toContain('Narxni kiriting');
    expect(subscriptionErrors(t, 0, today).price).toBeNull();
    expect(subscriptionErrors(t, -1, today).price).toBeTruthy();
    expect(subscriptionErrors(t, 10.5, today).price).toBeTruthy();
    expect(subscriptionErrors(t, 10_000_001, today).price).toBeTruthy();
    expect(subscriptionErrors(t, 10_000_000, today).price).toBeNull();
  });
});

describe('presetlar: termOf / termEnd / addDays', () => {
  it('1 hafta bepul = 7 kun; 1 oy; 1 yil = 12 oy; qo‘lda sana', () => {
    expect(termOf('trial', '')).toEqual({ days: 7 });
    expect(termOf('month', '')).toEqual({ months: 1 });
    expect(termOf('year', '')).toEqual({ months: 12 });
    expect(termOf('manual', '2027-03-31')).toEqual({ until: '2027-03-31' });
    expect(termOf('manual', '')).toBeNull();
    expect(termOf(null, '')).toBeNull();
  });
  it('tugash sanasi: kun qo‘shiladi, oy oxiri qisqartiriladi, qo‘lda sana o‘zi', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
    expect(termEnd('2026-12-10', { days: 7 })).toBe('2026-12-17');
    expect(termEnd('2027-01-31', { months: 1 })).toBe('2027-02-28');
    expect(termEnd('2026-12-10', { months: 12 })).toBe('2027-12-10');
    expect(termEnd('2026-12-10', { until: '2027-03-31' })).toBe('2027-03-31');
  });
});

describe('ro‘yxat belgilari: expiryBadge / daysLeft', () => {
  const today = '2026-12-10';
  const act = (paidUntil: string | null) => ({ status: 'active' as const, paidUntil });
  it('muddati tugagan, ≤ 7 kun qolgan, yetarli, muddatsiz, bloklangan', () => {
    expect(daysLeft('2026-12-13', today)).toBe(3);
    expect(daysLeft(null, today)).toBeNull();
    expect(expiryBadge(act('2026-12-09'), today)).toEqual({ tone: 'bad', text: 'Muddati tugagan' });
    expect(expiryBadge(act('2026-12-10'), today)).toEqual({ tone: 'warn', text: 'Bugun tugaydi' });
    expect(expiryBadge(act('2026-12-13'), today)).toEqual({ tone: 'warn', text: '3 kun qoldi' });
    expect(expiryBadge(act('2026-12-17'), today)).toEqual({ tone: 'warn', text: '7 kun qoldi' });
    expect(expiryBadge(act('2026-12-18'), today)).toBeNull();
    expect(expiryBadge(act(null), today)).toBeNull();
    expect(expiryBadge({ status: 'blocked', paidUntil: '2026-12-09' }, today)).toBeNull();
  });
});

describe('toDealership / subscriptionText', () => {
  it('subscription_* maydonlari; eski salonda null → "—" ko‘rsatiladi', () => {
    const d = toDealership({ id: 'd1', dealership_name: 'A', subscription_months: 12, subscription_price: 1200, subscription_at: '2026-12-02T10:00:00Z', paid_until: '2027-12-02' });
    expect(d).toMatchObject({ subscriptionMonths: 12, subscriptionPrice: 1200, subscriptionAt: '2026-12-02T10:00:00Z', paidUntil: '2027-12-02' });
    expect(subscriptionText(d)).toBe(`12 oy · ${formatMoney(1200)}`);
    const old = toDealership({ id: 'd2', dealership_name: 'B' });
    expect(old).toMatchObject({ subscriptionMonths: null, subscriptionPrice: null, subscriptionAt: null, subscriptionKind: null });
    expect(subscriptionText(old)).toBeNull();
    // Eski server (kind yo'q, oylar bor) — "oylar" deb o'qiladi.
    expect(d.subscriptionKind).toBe('months');
  });

  it('sinov va qo‘lda: matn va tur', () => {
    const trial = toDealership({ id: 't', dealership_name: 'T', subscription_kind: 'trial', subscription_days: 7, subscription_price: 0 });
    expect(trial).toMatchObject({ subscriptionKind: 'trial', subscriptionDays: 7, subscriptionMonths: null });
    expect(subscriptionText(trial)).toBe('Sinov · 7 kun · $0');
    const manual = toDealership({ id: 'm', dealership_name: 'M', subscription_kind: 'manual', subscription_until: '2027-03-31', subscription_price: 50 });
    expect(subscriptionText(manual)).toBe('Qo‘lda · 31.03.2027 gacha · $50');
    expect(subscriptionText(toDealership({ id: 'o', dealership_name: 'O', subscription_months: 1, subscription_price: 30 }))).toBe('1 oy · $30');
  });
});

describe('admin API (server)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
    adminTokenStore.set('admin-token', 3600);
  });

  it('POST /admin/dealerships — months va price yuboriladi', async () => {
    const fetch = vi.fn().mockResolvedValue(reply(201, { success: true, data: { id: 'd9', dealership_name: 'Yangi', subscription_months: 6, subscription_price: 300, paid_until: '2027-06-02' } }));
    vi.stubGlobal('fetch', fetch);
    const d = await createAdminApi(() => undefined).create({ dealershipName: 'Yangi', ownerName: 'Ega', phone: '+998901112233', password: '4821', term: { months: 6 }, price: 300 });
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/admin\/dealerships$/);
    expect(JSON.parse(String(init.body))).toMatchObject({ months: 6, price: 300, dealership_name: 'Yangi' });
    expect(d.subscriptionMonths).toBe(6);
  });

  it('uzaytirish — POST /admin/dealerships/:id/subscription {months, price}', async () => {
    const fetch = vi.fn().mockResolvedValue(reply(201, { success: true, data: { id: 'd1', dealership_name: 'A', subscription_months: 3, subscription_price: 150, paid_until: '2027-03-02' } }));
    vi.stubGlobal('fetch', fetch);
    const d = await createAdminApi(() => undefined).extend('d1', { months: 3 }, 150);
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/admin\/dealerships\/d1\/subscription$/);
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ months: 3, price: 150 });
    expect(d).toMatchObject({ paidUntil: '2027-03-02', subscriptionMonths: 3, subscriptionPrice: 150 });
  });

  it('muddat turlari: days (sinov) va until faqat bitta maydon sifatida yuboriladi', async () => {
    const fetch = vi.fn().mockImplementation(async () => reply(200, { success: true, data: { id: 'd1', dealership_name: 'A', subscription_kind: 'trial', subscription_days: 7, subscription_price: 0, paid_until: '2026-12-17' } }));
    vi.stubGlobal('fetch', fetch);
    const api = createAdminApi(() => undefined);
    const d = await api.extend('d1', { days: 7 }, 0);
    expect(JSON.parse(String((fetch.mock.calls[0] as [string, RequestInit])[1].body))).toEqual({ days: 7, price: 0 });
    expect(d.subscriptionKind).toBe('trial');
    await api.extend('d1', { until: '2027-03-31' }, 50);
    expect(JSON.parse(String((fetch.mock.calls[1] as [string, RequestInit])[1].body))).toEqual({ until: '2027-03-31', price: 50 });
    await api.create({ dealershipName: 'Y', ownerName: 'E', phone: '+998901112233', password: '4821', term: { days: 7 }, price: 0 });
    expect(JSON.parse(String((fetch.mock.calls[2] as [string, RequestInit])[1].body))).toMatchObject({ days: 7, price: 0 });
    expect(JSON.parse(String((fetch.mock.calls[2] as [string, RequestInit])[1].body))).not.toHaveProperty('months');
  });

  it('server 400 VALIDATION_ERROR — aniq xabar', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(400, { success: false, message: 'Validatsiya xatoligi', error: { code: 'VALIDATION_ERROR', details: [{ field: 'months', message: 'months 1 dan 120 gacha' }] } })));
    const e = await createAdminApi(() => undefined).extend('d1', { months: 0 }, 1).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(AppError);
    expect((e as AppError).status).toBe(400);
  });
});

describe('admin mock (VITE_MOCK) — server qoidalari', () => {
  const base = { dealershipName: 'X', ownerName: 'Y', phone: '+998900001122', password: '4821' };
  it('yaratish: muddat/narx majburiy; oy, sinov (7 kun), qo‘lda sana', async () => {
    const api = createMockAdminApi(() => undefined);
    await expect(api.create({ ...base, term: { months: 0 }, price: 10 })).rejects.toMatchObject({ status: 400 });
    const d = await api.create({ ...base, term: { months: 2 }, price: 0 });
    expect(d).toMatchObject({ paidUntil: addMonths(todayIso(), 2), subscriptionMonths: 2, subscriptionPrice: 0, subscriptionKind: 'months' });
    const t = await api.create({ ...base, phone: '+998900001123', term: { days: 7 }, price: 0 });
    expect(t).toMatchObject({ paidUntil: addDays(todayIso(), 7), subscriptionKind: 'trial', subscriptionDays: 7, subscriptionMonths: null });
    const until = addDays(todayIso(), 40);
    const m = await api.create({ ...base, phone: '+998900001124', term: { until }, price: 50 });
    expect(m).toMatchObject({ paidUntil: until, subscriptionKind: 'manual', subscriptionUntil: until });
    await expect(api.create({ ...base, phone: '+998900001125', term: { until: todayIso() }, price: 0 })).rejects.toMatchObject({ status: 400 });
  });

  it('uzaytirish: kelajakdagi muddatdan, o‘tgan bo‘lsa bugundan; sinov va qo‘lda', async () => {
    const api = createMockAdminApi(() => undefined);
    const { items } = await api.list({ search: '', status: 'all', page: 1 });
    const future = items.find((d) => d.paidUntil && d.paidUntil > todayIso())!;
    expect((await api.extend(future.id, { months: 1 }, 50)).paidUntil).toBe(addMonths(future.paidUntil!, 1));
    const expired = items.find((d) => d.paidUntil && d.paidUntil < todayIso())!;
    expect((await api.extend(expired.id, { months: 3 }, 90)).paidUntil).toBe(addMonths(todayIso(), 3));
    const t = await api.extend(expired.id, { days: 7 }, 0);
    expect(t).toMatchObject({ subscriptionKind: 'trial', subscriptionPrice: 0, paidUntil: addDays(addMonths(todayIso(), 3), 7) });
    const until = addDays(todayIso(), 90);
    expect(await api.extend(expired.id, { until }, 70)).toMatchObject({ paidUntil: until, subscriptionKind: 'manual', subscriptionPrice: 70 });
    await expect(api.extend(expired.id, { months: 1 }, -5)).rejects.toMatchObject({ status: 400 });
  });
});

describe('xodimni o‘chirish', () => {
  it('DELETE /staff/:id yuboriladi (token bilan)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(200, { success: true, data: { deleted: true } }));
    vi.stubGlobal('fetch', fetchMock);
    await httpRequest('http://x/api/v1', 'DELETE', '/staff/abc', undefined, 't');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://x/api/v1/staff/abc');
    expect(init.method).toBe('DELETE');
    expect(String(init.headers.Authorization ?? init.headers.authorization)).toContain('t');
  });
});
