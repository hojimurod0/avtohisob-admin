// Egasining kirish bloki (raqamga ko'p xato PIN): ko'rsatish va "Blokni ochish" (POST /admin/dealerships/:id/unlock).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminTokenStore, createAdminApi, toDealership } from '../admin/api';
import { isLoginLocked, loginLockText } from '../admin/lib';
import { createMockAdminApi } from '../admin/mock';

function reply(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const memoryStorage = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

afterEach(() => vi.unstubAllGlobals());

describe('toDealership: kirish bloki maydonlari', () => {
  it('locked_until va failed_attempts; eski server javobida — null va 0', () => {
    const d = toDealership({ id: 'd1', dealership_name: 'A', locked_until: '2026-12-10T10:15:00.000Z', failed_attempts: 15 });
    expect(d).toMatchObject({ lockedUntil: '2026-12-10T10:15:00.000Z', failedAttempts: 15 });
    expect(toDealership({ id: 'd2', dealership_name: 'B' })).toMatchObject({ lockedUntil: null, failedAttempts: 0 });
  });
});

describe('isLoginLocked / loginLockText', () => {
  // Mahalliy vaqt bilan (test qaysi vaqt mintaqasida ishlasa ham bir xil).
  const now = new Date(2026, 11, 10, 9, 30);
  const at = (h: number, m: number, day = 10) => new Date(2026, 11, day, h, m).toISOString();

  it('blok amalda — "Kirish bloklangan (HH:MM gacha)"', () => {
    const d = { lockedUntil: at(14, 5) };
    expect(isLoginLocked(d, now.getTime())).toBe(true);
    expect(loginLockText(d, now)).toBe('Kirish bloklangan (14:05 gacha)');
  });

  it('blok ertaga tugaydi (24 soatlik) — sana bilan', () => {
    expect(loginLockText({ lockedUntil: at(9, 0, 11) }, now)).toBe('Kirish bloklangan (11.12.2026 09:00 gacha)');
  });

  it('blok yo‘q yoki tugagan — null', () => {
    expect(loginLockText({ lockedUntil: null }, now)).toBeNull();
    expect(loginLockText({ lockedUntil: at(9, 29) }, now)).toBeNull();
    expect(isLoginLocked({ lockedUntil: 'noto‘g‘ri' }, now.getTime())).toBe(false);
  });
});

describe('admin API (server): blokni ochish', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
    adminTokenStore.set('admin-token', 3600);
  });

  it('POST /admin/dealerships/:id/unlock — tanasiz, admin tokeni bilan', async () => {
    const fetch = vi.fn().mockResolvedValue(reply(200, { success: true, data: { ok: true } }));
    vi.stubGlobal('fetch', fetch);
    await createAdminApi(() => undefined).unlockLogin('d1');
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit & { headers: Record<string, string> }];
    expect(url).toMatch(/\/admin\/dealerships\/d1\/unlock$/);
    expect(init.method).toBe('POST');
    expect(init.body).toBeUndefined();
    expect(init.headers.Authorization).toBe('Bearer admin-token');
  });

  it('server 404 — xato tashlanadi', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(404, { success: false, message: 'Avtosalon topilmadi', error: { code: 'DEALERSHIP_NOT_FOUND' } })));
    await expect(createAdminApi(() => undefined).unlockLogin('yoq')).rejects.toMatchObject({ status: 404 });
  });
});

describe('admin mock (VITE_MOCK): blokni ochish', () => {
  it('bloklangan salon bor; ochilgach ro‘yxatda blok yo‘q, PIN/obuna o‘zgarmaydi', async () => {
    const api = createMockAdminApi(() => undefined);
    const before = (await api.list({ search: '', status: 'all', page: 1 })).items;
    const locked = before.find((d) => isLoginLocked(d))!;
    expect(locked).toBeTruthy();
    await api.unlockLogin(locked.id);
    const after = (await api.list({ search: '', status: 'all', page: 1 })).items.find((d) => d.id === locked.id)!;
    expect(after).toEqual({ ...locked, lockedUntil: null, failedAttempts: 0 });
    await expect(api.unlockLogin('yoq')).rejects.toMatchObject({ status: 404 });
  });
});
