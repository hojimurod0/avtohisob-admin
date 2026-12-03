// 6-sessiya: A-1 (admin obuna oyi va narxi); xodimlar: qo'shish cheklanmagan, egasi o'chiradi.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError, httpRequest } from '../api/http';
import { adminTokenStore, createAdminApi, toDealership } from '../admin/api';
import { addMonths, subscriptionErrors, subscriptionText, todayIso } from '../admin/lib';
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
  it('oy: 1–120 butun, majburiy', () => {
    expect(subscriptionErrors(0, 100).months).toBeTruthy();
    expect(subscriptionErrors(121, 100).months).toContain('120');
    expect(subscriptionErrors(1.5, 100).months).toBeTruthy();
    expect(subscriptionErrors(1, 100).months).toBeNull();
    expect(subscriptionErrors(120, 100).months).toBeNull();
  });
  it('narx: majburiy, 0 ruxsat (bepul), butun, ≤ 10 000 000', () => {
    expect(subscriptionErrors(12, null).price).toContain('Narxni kiriting');
    expect(subscriptionErrors(12, 0).price).toBeNull();
    expect(subscriptionErrors(12, -1).price).toBeTruthy();
    expect(subscriptionErrors(12, 10.5).price).toBeTruthy();
    expect(subscriptionErrors(12, 10_000_001).price).toBeTruthy();
    expect(subscriptionErrors(12, 10_000_000).price).toBeNull();
  });
});

describe('toDealership / subscriptionText', () => {
  it('subscription_* maydonlari; eski salonda null → "—" ko‘rsatiladi', () => {
    const d = toDealership({ id: 'd1', dealership_name: 'A', subscription_months: 12, subscription_price: 1200, subscription_at: '2026-12-02T10:00:00Z', paid_until: '2027-12-02' });
    expect(d).toMatchObject({ subscriptionMonths: 12, subscriptionPrice: 1200, subscriptionAt: '2026-12-02T10:00:00Z', paidUntil: '2027-12-02' });
    expect(subscriptionText(d)).toBe(`12 oy · ${formatMoney(1200)}`);
    const old = toDealership({ id: 'd2', dealership_name: 'B' });
    expect(old).toMatchObject({ subscriptionMonths: null, subscriptionPrice: null, subscriptionAt: null });
    expect(subscriptionText(old)).toBeNull();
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
    const d = await createAdminApi(() => undefined).create({ dealershipName: 'Yangi', ownerName: 'Ega', phone: '+998901112233', password: '4821', months: 6, price: 300 });
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/admin\/dealerships$/);
    expect(JSON.parse(String(init.body))).toMatchObject({ months: 6, price: 300, dealership_name: 'Yangi' });
    expect(d.subscriptionMonths).toBe(6);
  });

  it('uzaytirish — POST /admin/dealerships/:id/subscription {months, price}', async () => {
    const fetch = vi.fn().mockResolvedValue(reply(201, { success: true, data: { id: 'd1', dealership_name: 'A', subscription_months: 3, subscription_price: 150, paid_until: '2027-03-02' } }));
    vi.stubGlobal('fetch', fetch);
    const d = await createAdminApi(() => undefined).extend('d1', 3, 150);
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/admin\/dealerships\/d1\/subscription$/);
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ months: 3, price: 150 });
    expect(d).toMatchObject({ paidUntil: '2027-03-02', subscriptionMonths: 3, subscriptionPrice: 150 });
  });

  it('server 400 VALIDATION_ERROR — aniq xabar', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(400, { success: false, message: 'Validatsiya xatoligi', error: { code: 'VALIDATION_ERROR', details: [{ field: 'months', message: 'months 1 dan 120 gacha' }] } })));
    const e = await createAdminApi(() => undefined).extend('d1', 0, 1).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(AppError);
    expect((e as AppError).status).toBe(400);
  });
});

describe('admin mock (VITE_MOCK) — server qoidalari', () => {
  it('yaratish: months/price majburiy; paid_until = bugun + months', async () => {
    const api = createMockAdminApi(() => undefined);
    await expect(api.create({ dealershipName: 'X', ownerName: 'Y', phone: '+998900001122', password: '4821', months: 0, price: 10 })).rejects.toMatchObject({ status: 400 });
    const d = await api.create({ dealershipName: 'X', ownerName: 'Y', phone: '+998900001122', password: '4821', months: 2, price: 0 });
    expect(d).toMatchObject({ paidUntil: addMonths(todayIso(), 2), subscriptionMonths: 2, subscriptionPrice: 0 });
  });

  it('uzaytirish: kelajakdagi muddatdan, o‘tgan/cheklanmagan bo‘lsa bugundan', async () => {
    const api = createMockAdminApi(() => undefined);
    const { items } = await api.list({ search: '', status: 'all', page: 1 });
    const future = items.find((d) => d.paidUntil && d.paidUntil > todayIso())!;
    expect((await api.extend(future.id, 1, 50)).paidUntil).toBe(addMonths(future.paidUntil!, 1));
    const expired = items.find((d) => d.paidUntil && d.paidUntil < todayIso())!;
    expect((await api.extend(expired.id, 3, 90)).paidUntil).toBe(addMonths(todayIso(), 3));
    const unlimited = items.find((d) => !d.paidUntil)!;
    const n = await api.extend(unlimited.id, 12, 500);
    expect(n).toMatchObject({ paidUntil: addMonths(todayIso(), 12), subscriptionMonths: 12, subscriptionPrice: 500 });
    await expect(api.extend(unlimited.id, 1, -5)).rejects.toMatchObject({ status: 400 });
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
