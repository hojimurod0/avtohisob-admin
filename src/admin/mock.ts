// Admin API mock (VITE_MOCK=1): backendsiz UI'ni sinash uchun xotiradagi ma'lumotlar.
// Kirish: login "admin", parol "admin1234".
import { AppError } from '../api/http';
import { addDays, addMonths, extendBase, isExpired, subscriptionErrors, termEnd, todayIso } from './lib';
import type { AdminApi, Dealership, DealershipPage, SubscriptionKind, SubscriptionTerm } from './types';

const delay = <T>(v: T, ms = 350) => new Promise<T>((r) => setTimeout(() => r(v), ms));
const MB = 1024 * 1024;

function seed(): Dealership[] {
  const today = todayIso();
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  // Oxirgi ustun — oxirgi obuna [oy, narx $] (null — eski salon, obuna ma'lumoti yo'q).
  const rows: [string, string, string, Dealership['status'], string | null, number, number, number, number | null, [number, number] | null][] = [
    ['Samarqand Motors', 'Jasur Karimov', '901234567', 'active', addMonths(today, 5), 42, 118, 310, 0, [6, 300]],
    ['Toshkent Avto Savdo', 'Dilshod Rahimov', '935556677', 'active', addMonths(today, 1), 17, 39, 96, 1, [1, 60]],
    ['Farg‘ona Avto', 'Aziza Yusupova', '977771122', 'blocked', addMonths(today, 2), 9, 12, 41, 12, [3, 150]],
    ['Buxoro Car Center', 'Sardor Toshev', '991112233', 'active', addMonths(today, -1), 23, 61, 188, 40, null],
    ['Andijon Avtosalon', 'Bekzod Aliyev', '946667788', 'active', addDays(today, 3), 5, 3, 7, null, [0, 0]],
    ['Namangan Moto', 'Otabek Usmonov', '903334455', 'active', addMonths(today, 12), 31, 74, 230, 3, [12, 500]],
  ];
  return rows.map(([name, owner, phone, status, paid, cars, sales, mb, login, sub], i) => ({
    id: `d${i + 1}`,
    dealershipName: name,
    ownerName: owner,
    phone: `+998${phone}`,
    status,
    paidUntil: paid,
    createdAt: ago(200 - i * 25),
    lastLoginAt: login == null ? null : ago(login),
    carsCount: cars,
    salesCount: sales,
    storageBytes: mb * MB,
    subscriptionMonths: sub ? sub[0] : null,
    subscriptionPrice: sub ? sub[1] : null,
    subscriptionAt: sub ? ago(30) : null,
    subscriptionKind: sub ? (sub[0] === 0 ? 'trial' : 'months') : null,
    subscriptionDays: sub && sub[0] === 0 ? 7 : null,
    subscriptionUntil: null,
    // Ikkinchi salon egasining raqami ko'p xato PIN tufayli 40 daqiqaga bloklangan ("Blokni ochish" sinovi uchun).
    lockedUntil: i === 1 ? new Date(Date.now() + 40 * 60_000).toISOString() : null,
    failedAttempts: i === 1 ? 15 : 0,
  }));
}

export function createMockAdminApi(_onUnauthorized: () => void): AdminApi {
  let db = seed();
  const find = (id: string) => {
    const d = db.find((x) => x.id === id);
    if (!d) throw new AppError('Avtosalon topilmadi', 404);
    return d;
  };

  // Server DTO kabi: oy 1–120 | kunlar | kelajakdagi sana; narx 0…10 000 000 butun — aks holda 400.
  const checkSub = (term: SubscriptionTerm, price: number) => {
    const e = subscriptionErrors(term, price);
    if (e.term || e.price) throw new AppError(e.term || e.price || 'Validatsiya xatoligi', 400, [], 'VALIDATION_ERROR');
  };
  const subFields = (term: SubscriptionTerm, price: number): Pick<Dealership, 'subscriptionKind' | 'subscriptionMonths' | 'subscriptionDays' | 'subscriptionUntil' | 'subscriptionPrice' | 'subscriptionAt'> => {
    const kind: SubscriptionKind = 'months' in term ? 'months' : 'days' in term ? 'trial' : 'manual';
    return {
      subscriptionKind: kind,
      subscriptionMonths: 'months' in term ? term.months : null,
      subscriptionDays: 'days' in term ? term.days : null,
      subscriptionUntil: 'until' in term ? term.until : null,
      subscriptionPrice: price,
      subscriptionAt: new Date().toISOString(),
    };
  };

  return {
    async login(login, password) {
      await delay(null, 500);
      if (login.trim() !== 'admin' || password !== 'admin1234') throw new AppError('Login yoki parol noto‘g‘ri', 401);
      return { accessToken: 'mock-admin-token', expiresIn: 12 * 3600 };
    },
    async stats() {
      const storage = db.reduce((s, d) => s + d.storageBytes, 0);
      return delay({
        total: db.length,
        active: db.filter((d) => d.status === 'active').length,
        blocked: db.filter((d) => d.status === 'blocked').length,
        expired: db.filter((d) => d.status === 'active' && isExpired(d)).length,
        storageBytesTotal: storage,
        diskFreeBytes: 38 * 1024 * MB,
      });
    },
    async list(q): Promise<DealershipPage> {
      const s = q.search.trim().toLowerCase();
      const digits = s.replace(/\D/g, '');
      const rows = db
        .filter((d) => !s || d.dealershipName.toLowerCase().includes(s) || d.ownerName.toLowerCase().includes(s) || (digits.length >= 3 && d.phone.includes(digits)))
        .filter((d) => (q.status === 'all' ? true : q.status === 'expired' ? d.status === 'active' && isExpired(d) : d.status === q.status))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const limit = 20;
      const totalPages = Math.max(1, Math.ceil(rows.length / limit));
      return delay({ items: rows.slice((q.page - 1) * limit, q.page * limit), page: q.page, totalPages, total: rows.length }, 450);
    },
    async create(n) {
      await delay(null, 500);
      checkSub(n.term, n.price);
      if (db.some((d) => d.phone === n.phone)) throw new AppError('Bu telefon raqami bilan akkaunt allaqachon bor', 409);
      const d: Dealership = {
        id: `d${Date.now()}`,
        dealershipName: n.dealershipName,
        ownerName: n.ownerName,
        phone: n.phone,
        status: 'active',
        paidUntil: termEnd(todayIso(), n.term),
        createdAt: new Date().toISOString(),
        lastLoginAt: null,
        carsCount: 0,
        salesCount: 0,
        storageBytes: 0,
        ...subFields(n.term, n.price),
        lockedUntil: null,
        failedAttempts: 0,
      };
      db = [d, ...db];
      return d;
    },
    async update(id, patch) {
      await delay(null, 400);
      const next = { ...find(id), ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) } as Dealership;
      db = db.map((d) => (d.id === id ? next : d));
      return next;
    },
    async extend(id, term, price) {
      await delay(null, 400);
      checkSub(term, price);
      const cur = find(id);
      const next: Dealership = { ...cur, paidUntil: termEnd(extendBase(cur.paidUntil), term), ...subFields(term, price) };
      db = db.map((d) => (d.id === id ? next : d));
      return next;
    },
    async resetPassword(id) {
      find(id);
      await delay(null, 400);
    },
    async unlockLogin(id) {
      await delay(null, 400);
      const next: Dealership = { ...find(id), lockedUntil: null, failedAttempts: 0 };
      db = db.map((d) => (d.id === id ? next : d));
    },
  };
}
