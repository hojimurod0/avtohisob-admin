// Admin API mock (VITE_MOCK=1): backendsiz UI'ni sinash uchun xotiradagi ma'lumotlar.
// Kirish: login "admin", parol "admin1234".
import { AppError } from '../api/http';
import { addMonths, extendBase, isExpired, subscriptionErrors, todayIso } from './lib';
import type { AdminApi, Dealership, DealershipPage } from './types';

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
    ['Andijon Avtosalon', 'Bekzod Aliyev', '946667788', 'active', null, 5, 3, 7, null, null],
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
  }));
}

export function createMockAdminApi(_onUnauthorized: () => void): AdminApi {
  let db = seed();
  const find = (id: string) => {
    const d = db.find((x) => x.id === id);
    if (!d) throw new AppError('Avtosalon topilmadi', 404);
    return d;
  };

  // Server DTO kabi: months 1–120, price 0…10 000 000 butun — aks holda 400.
  const checkSub = (months: number, price: number) => {
    const e = subscriptionErrors(months, price);
    if (e.months || e.price) throw new AppError(e.months || e.price || 'Validatsiya xatoligi', 400, [], 'VALIDATION_ERROR');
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
      checkSub(n.months, n.price);
      if (db.some((d) => d.phone === n.phone)) throw new AppError('Bu telefon raqami bilan akkaunt allaqachon bor', 409);
      const d: Dealership = {
        id: `d${Date.now()}`,
        dealershipName: n.dealershipName,
        ownerName: n.ownerName,
        phone: n.phone,
        status: 'active',
        paidUntil: addMonths(todayIso(), n.months),
        createdAt: new Date().toISOString(),
        lastLoginAt: null,
        carsCount: 0,
        salesCount: 0,
        storageBytes: 0,
        subscriptionMonths: n.months,
        subscriptionPrice: n.price,
        subscriptionAt: new Date().toISOString(),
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
    async extend(id, months, price) {
      await delay(null, 400);
      checkSub(months, price);
      const cur = find(id);
      const next: Dealership = { ...cur, paidUntil: addMonths(extendBase(cur.paidUntil), months), subscriptionMonths: months, subscriptionPrice: price, subscriptionAt: new Date().toISOString() };
      db = db.map((d) => (d.id === id ? next : d));
      return next;
    },
    async resetPassword(id) {
      find(id);
      await delay(null, 400);
    },
  };
}
