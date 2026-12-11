// Salonlar ro'yxati: qidiruv, holat/obuna filtrlari va saralash (mijoz tomonida, API o'zgarmaydi).
import { daysLeft, EXPIRING_SOON_DAYS, isLoginLocked, isTrial, todayIso } from './lib';
import type { Dealership } from './types';

export type StatusFilter = 'all' | 'active' | 'blocked' | 'locked';
/** Obuna holati: sinov | 7 kun ichida tugaydi | muddati tugagan | muddatsiz. */
export type SubFilter = 'all' | 'trial' | 'expiring' | 'expired' | 'unlimited';
export type SortKey = 'name' | 'paidUntil' | 'lastLogin' | 'cars' | 'storage';
export type SortDir = 'asc' | 'desc';

export const SORT_LABELS: Record<SortKey, string> = {
  name: 'Nomi',
  paidUntil: 'Obuna tugashi',
  lastLogin: 'Oxirgi kirish',
  cars: 'Mashinalar soni',
  storage: 'Hajmi',
};

export function matchesStatus(d: Dealership, f: StatusFilter, now = Date.now()): boolean {
  if (f === 'all') return true;
  if (f === 'locked') return isLoginLocked(d, now);
  return d.status === f;
}

export function matchesSub(d: Dealership, f: SubFilter, today = todayIso()): boolean {
  if (f === 'all') return true;
  const n = daysLeft(d.paidUntil, today);
  if (f === 'trial') return isTrial(d);
  if (f === 'unlimited') return n === null;
  if (f === 'expired') return n !== null && n < 0;
  return n !== null && n >= 0 && n <= EXPIRING_SOON_DAYS; // 'expiring'
}

export function matchesSearch(d: Dealership, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  const digits = s.replace(/\D/g, '');
  return d.dealershipName.toLowerCase().includes(s) || d.ownerName.toLowerCase().includes(s) || (digits.length > 0 && d.phone.replace(/\D/g, '').includes(digits));
}

export interface ListQuery {
  search: string;
  status: StatusFilter;
  sub: SubFilter;
}

export const filterDealerships = (items: Dealership[], q: ListQuery, now = Date.now(), today = todayIso()): Dealership[] =>
  items.filter((d) => matchesSearch(d, q.search) && matchesStatus(d, q.status, now) && matchesSub(d, q.sub, today));

/** Qiymati yo'q (null) qatorlar tartibdan qat'i nazar oxirida turadi. */
export function sortDealerships(items: Dealership[], key: SortKey, dir: SortDir): Dealership[] {
  const sign = dir === 'asc' ? 1 : -1;
  const val = (d: Dealership): string | number | null => {
    switch (key) {
      case 'name':
        return d.dealershipName.toLowerCase();
      case 'paidUntil':
        return d.paidUntil;
      case 'lastLogin':
        return d.lastLoginAt;
      case 'cars':
        return d.carsCount;
      case 'storage':
        return d.storageBytes;
    }
  };
  return [...items].sort((a, b) => {
    const x = val(a);
    const y = val(b);
    if (x === null && y === null) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    return x < y ? -sign : x > y ? sign : 0;
  });
}

export interface SubCounts {
  trial: number;
  expiring: number;
  expired: number;
  unlimited: number;
}

export function countSubs(items: Dealership[], today = todayIso()): SubCounts {
  const c: SubCounts = { trial: 0, expiring: 0, expired: 0, unlimited: 0 };
  for (const d of items) {
    if (matchesSub(d, 'trial', today)) c.trial++;
    if (matchesSub(d, 'expiring', today)) c.expiring++;
    if (matchesSub(d, 'expired', today)) c.expired++;
    if (matchesSub(d, 'unlimited', today)) c.unlimited++;
  }
  return c;
}
