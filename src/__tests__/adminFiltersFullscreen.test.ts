import { describe, expect, it, vi } from 'vitest';
import { countSubs, filterDealerships, matchesSub, sortDealerships } from '../admin/filters';
import { fullscreenSupported, toggleFullscreen } from '../admin/fullscreen';
import type { Dealership } from '../admin/types';

const base: Dealership = {
  id: '1', dealershipName: 'Alfa Avto', ownerName: 'Ali', phone: '+998901234567', status: 'active', paidUntil: null, createdAt: '2026-01-01',
  lastLoginAt: null, carsCount: 0, salesCount: 0, storageBytes: 0, subscriptionMonths: null, subscriptionPrice: null, subscriptionAt: null,
  subscriptionKind: null, subscriptionDays: null, subscriptionUntil: null, lockedUntil: null, failedAttempts: 0,
};
const mk = (o: Partial<Dealership>): Dealership => ({ ...base, ...o });
const today = '2026-12-11';

const a = mk({ id: 'a', dealershipName: 'Beta', paidUntil: '2026-12-14', carsCount: 5, lastLoginAt: '2026-12-10T10:00:00Z' });
const b = mk({ id: 'b', dealershipName: 'alfa', paidUntil: '2026-12-01', carsCount: 9, status: 'blocked' });
const c = mk({ id: 'c', dealershipName: 'Gamma', paidUntil: '2027-05-01', subscriptionKind: 'trial', carsCount: 1, phone: '+998935550011' });
const d = mk({ id: 'd', dealershipName: 'Delta', paidUntil: null, carsCount: 3, lockedUntil: '2999-01-01T00:00:00Z' });
const all = [a, b, c, d];

describe('filterDealerships', () => {
  it('obuna holati', () => {
    expect(matchesSub(a, 'expiring', today)).toBe(true);
    expect(filterDealerships(all, { search: '', status: 'all', sub: 'expired' }, 0, today).map((x) => x.id)).toEqual(['b']);
    expect(filterDealerships(all, { search: '', status: 'all', sub: 'trial' }, 0, today).map((x) => x.id)).toEqual(['c']);
    expect(filterDealerships(all, { search: '', status: 'all', sub: 'unlimited' }, 0, today).map((x) => x.id)).toEqual(['d']);
  });
  it('holat va qidiruv (nom, telefon)', () => {
    expect(filterDealerships(all, { search: '', status: 'blocked', sub: 'all' }, 0, today).map((x) => x.id)).toEqual(['b']);
    expect(filterDealerships(all, { search: '', status: 'locked', sub: 'all' }, Date.now(), today).map((x) => x.id)).toEqual(['d']);
    expect(filterDealerships(all, { search: 'ALFA', status: 'all', sub: 'all' }, 0, today).map((x) => x.id)).toEqual(['b']);
    expect(filterDealerships(all, { search: '93 555', status: 'all', sub: 'all' }, 0, today).map((x) => x.id)).toEqual(['c']);
  });
  it('hisoblagichlar', () => {
    expect(countSubs(all, today)).toEqual({ trial: 1, expiring: 1, expired: 1, unlimited: 1 });
  });
});

describe('sortDealerships', () => {
  it('nom bo‘yicha va soni bo‘yicha kamayish', () => {
    expect(sortDealerships(all, 'name', 'asc').map((x) => x.id)).toEqual(['b', 'a', 'd', 'c']);
    expect(sortDealerships(all, 'cars', 'desc').map((x) => x.id)).toEqual(['b', 'a', 'd', 'c']);
  });
  it('bo‘sh qiymatlar har doim oxirida', () => {
    expect(sortDealerships(all, 'paidUntil', 'asc').map((x) => x.id)).toEqual(['b', 'a', 'c', 'd']);
    expect(sortDealerships(all, 'paidUntil', 'desc').map((x) => x.id)).toEqual(['c', 'a', 'b', 'd']);
    expect(sortDealerships(all, 'lastLogin', 'desc')[0].id).toBe('a');
  });
});

describe('fullscreen', () => {
  const mkDoc = (el: unknown) => {
    const doc = {
      fullscreenElement: el,
      fullscreenEnabled: true,
      exitFullscreen: vi.fn(async () => undefined),
      documentElement: { requestFullscreen: vi.fn(async () => undefined) },
    };
    return doc as unknown as Parameters<typeof toggleFullscreen>[0] & typeof doc;
  };
  it('kirish va chiqish', async () => {
    const off = mkDoc(null);
    expect(await toggleFullscreen(off)).toBe(true);
    expect(off.documentElement.requestFullscreen).toHaveBeenCalled();
    const on = mkDoc({});
    expect(await toggleFullscreen(on)).toBe(false);
    expect(on.exitFullscreen).toHaveBeenCalled();
  });
  it('qo‘llab-quvvatlanmasa false', () => {
    expect(fullscreenSupported({ documentElement: {} } as never)).toBe(false);
    expect(fullscreenSupported(mkDoc(null))).toBe(true);
    expect(fullscreenSupported({ ...mkDoc(null), fullscreenEnabled: false } as never)).toBe(false);
  });
});
