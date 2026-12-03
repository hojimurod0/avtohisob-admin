// Admin panel uchun sof yordamchi funksiyalar (UI va tarmoqqa bog'liq emas).
import { formatMoney, formatPhone } from '../lib/format';
import type { Dealership } from './types';

/** Bugungi sana "YYYY-MM-DD" (mahalliy vaqt). */
export function todayIso(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Obuna muddati o'tganmi: `paidUntil` bugundan oldin. */
export const isExpired = (d: Pick<Dealership, 'paidUntil'>, today = todayIso()) => !!d.paidUntil && d.paidUntil < today;

export type DisplayStatus = 'active' | 'blocked' | 'expired';
export function displayStatus(d: Pick<Dealership, 'status' | 'paidUntil'>): DisplayStatus {
  if (d.status === 'blocked') return 'blocked';
  return isExpired(d) ? 'expired' : 'active';
}

/** Sanaga oy qo'shadi; oy oxiri to'g'ri hisoblanadi (31-yanvar + 1 oy → 28/29-fevral). */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(y, m - 1 + months, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d, last));
  return todayIso(target);
}

/** Uzaytirish boshlanadigan sana: muddat hali tugamagan bo'lsa — o'sha sanadan, aks holda bugundan. */
export const extendBase = (paidUntil: string | null, today = todayIso()) => (paidUntil && paidUntil > today ? paidUntil : today);

/** A-1 chegaralari (backend DTO bilan bir xil). */
export const SUB_MONTHS_MAX = 120;
export const SUB_PRICE_MAX = 10_000_000;

/** Obuna maydonlari tekshiruvi. `price === null` — narx hali kiritilmagan (0 — bepul, ruxsat etilgan). */
export function subscriptionErrors(months: number, price: number | null): { months: string | null; price: string | null } {
  return {
    months: !Number.isInteger(months) || months < 1 ? 'Necha oyligini kiriting' : months > SUB_MONTHS_MAX ? `Ko‘pi bilan ${SUB_MONTHS_MAX} oy` : null,
    price:
      price === null
        ? 'Narxni kiriting (bepul bo‘lsa — 0)'
        : !Number.isInteger(price) || price < 0
          ? 'Narx butun son bo‘lishi kerak'
          : price > SUB_PRICE_MAX
            ? `Ko‘pi bilan ${formatMoney(SUB_PRICE_MAX)}`
            : null,
  };
}

/** Oxirgi obuna: "12 oy · $1 200" yoki null (eski salon). */
export function subscriptionText(d: Pick<Dealership, 'subscriptionMonths' | 'subscriptionPrice'>): string | null {
  if (d.subscriptionMonths == null) return null;
  return `${d.subscriptionMonths} oy · ${formatMoney(d.subscriptionPrice ?? 0)}`;
}

/** "2026-11-06" → "06.11.2026" */
export function uzDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : '';
}

/** Oxirgi kirish: "bugun 14:05", "kecha", "06.11.2026" yoki "hali kirmagan". */
export function lastLoginText(iso: string | null, now = new Date()): string {
  if (!iso) return 'Hali kirmagan';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const day = todayIso(d);
  if (day === todayIso(now)) return `Bugun ${hm}`;
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (day === todayIso(y)) return `Kecha ${hm}`;
  return uzDate(day);
}

/** Baytlarni MB/GB da: "12,4 MB". */
export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return '—';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(1).replace('.', ',')} GB`;
  if (mb >= 10) return `${Math.round(mb)} MB`;
  return `${mb.toFixed(1).replace('.', ',')} MB`;
}

/** Kriptografik tasodifiy 4 xonali PIN (oson ketma-ketliklarsiz: 1111, 1234 ...). */
export function randomPin(): string {
  for (;;) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const pin = String(buf[0] % 10000).padStart(4, '0');
    if (!isWeakPin(pin)) return pin;
  }
}

export function isWeakPin(pin: string): boolean {
  if (/^(\d)\1{3}$/.test(pin)) return true;
  const ds = pin.split('').map(Number);
  const step = ds[1] - ds[0];
  return Math.abs(step) === 1 && ds.every((v, i) => i === 0 || v - ds[i - 1] === step);
}

/** Mijozga yuboriladigan kirish ma'lumotlari matni. */
export function credentialsText(c: { dealershipName: string; phone: string; pin: string; siteUrl: string }): string {
  return [
    `AvtoHisob — ${c.dealershipName}`,
    `Sayt: ${c.siteUrl}`,
    `Login (telefon): ${formatPhone(c.phone)}`,
    `Parol (PIN): ${c.pin}`,
    '',
    'Parolni hech kimga bermang.',
  ].join('\n');
}

/** Diler ilovasi manzili (shu domen). */
export const siteUrl = () => (typeof window !== 'undefined' ? window.location.origin : '');
