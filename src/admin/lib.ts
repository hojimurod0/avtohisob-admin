// Admin panel uchun sof yordamchi funksiyalar (UI va tarmoqqa bog'liq emas).
import { formatMoney, formatPhone } from '../lib/format';
import type { Dealership, SubscriptionTerm } from './types';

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
/** "1 hafta bepul" sinovi: kunlar soni. */
export const TRIAL_DAYS = 7;

/** Tez tanlash: 1 hafta bepul | 1 oy | 1 yil | qo'lda sana. */
export type SubPreset = 'trial' | 'month' | 'year' | 'manual';

/** Sanaga kun qo'shadi ("YYYY-MM-DD"). */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return todayIso(new Date(y, m - 1, d + days));
}

/** Tanlangan preset va (qo'lda bo'lsa) sana → muddat; tanlanmagan yoki sana yo'q bo'lsa null. */
export function termOf(preset: SubPreset | null, until: string): SubscriptionTerm | null {
  if (preset === 'trial') return { days: TRIAL_DAYS };
  if (preset === 'month') return { months: 1 };
  if (preset === 'year') return { months: 12 };
  if (preset === 'manual') return until ? { until } : null;
  return null;
}

/** Muddat qo'llangandan keyingi tugash sanasi (serverdagi qoidalar bilan bir xil). */
export function termEnd(base: string, t: SubscriptionTerm): string {
  return 'months' in t ? addMonths(base, t.months) : 'days' in t ? addDays(base, t.days) : t.until;
}

/** Obuna maydonlari tekshiruvi. `price === null` — narx hali kiritilmagan (0 — bepul, ruxsat etilgan). */
export function subscriptionErrors(
  term: SubscriptionTerm | null,
  price: number | null,
  today = todayIso(),
): { term: string | null; price: string | null } {
  let termErr: string | null = null;
  if (!term) termErr = 'Muddatni tanlang';
  else if ('months' in term) termErr = !Number.isInteger(term.months) || term.months < 1 ? 'Necha oyligini kiriting' : term.months > SUB_MONTHS_MAX ? `Ko‘pi bilan ${SUB_MONTHS_MAX} oy` : null;
  else if ('days' in term) termErr = !Number.isInteger(term.days) || term.days < 1 || term.days > 366 ? 'Kunlar 1 dan 366 gacha bo‘lsin' : null;
  else termErr = term.until <= today ? 'Tugash sanasi bugundan keyin bo‘lishi kerak' : term.until > addMonths(today, SUB_MONTHS_MAX) ? `Ko‘pi bilan ${SUB_MONTHS_MAX} oydan keyin` : null;
  return {
    term: termErr,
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

type SubFields = Pick<Dealership, 'subscriptionMonths' | 'subscriptionPrice' | 'subscriptionKind' | 'subscriptionDays' | 'subscriptionUntil'>;

/** Sinov (1 hafta bepul) obunasimi. */
export const isTrial = (d: Pick<Dealership, 'subscriptionKind'>) => d.subscriptionKind === 'trial';

/** Oxirgi obuna: "Sinov · 7 kun · $0", "1 oy · $30", "Qo'lda · 31.03.2027 gacha · $50" yoki null (eski salon). */
export function subscriptionText(d: SubFields): string | null {
  const price = formatMoney(d.subscriptionPrice ?? 0);
  if (d.subscriptionKind === 'trial') return `Sinov · ${d.subscriptionDays ?? TRIAL_DAYS} kun · ${price}`;
  if (d.subscriptionKind === 'manual') return `Qo‘lda · ${d.subscriptionUntil ? `${uzDate(d.subscriptionUntil)} gacha · ` : ''}${price}`;
  if (d.subscriptionMonths == null) return null;
  return `${d.subscriptionMonths} oy · ${price}`;
}

/** Tugashiga necha kun qolgan (bugun — 0, o'tgan — manfiy); muddatsiz bo'lsa null. */
export function daysLeft(paidUntil: string | null, today = todayIso()): number | null {
  if (!paidUntil) return null;
  const ms = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  return Math.round((ms(paidUntil) - ms(today)) / 86_400_000);
}

export const EXPIRING_SOON_DAYS = 7;

/** Ro'yxat belgisi: muddati tugagan, yoki 7 kun va undan kam qolgan ("Bugun tugaydi" / "N kun qoldi"). Bloklangan salon uchun null. */
export function expiryBadge(d: Pick<Dealership, 'status' | 'paidUntil'>, today = todayIso()): { tone: 'bad' | 'warn'; text: string } | null {
  if (d.status === 'blocked') return null;
  const n = daysLeft(d.paidUntil, today);
  if (n === null) return null;
  if (n < 0) return { tone: 'bad', text: 'Muddati tugagan' };
  if (n === 0) return { tone: 'warn', text: 'Bugun tugaydi' };
  if (n <= EXPIRING_SOON_DAYS) return { tone: 'warn', text: `${n} kun qoldi` };
  return null;
}

/** "2026-11-06" → "06.11.2026" */
export function uzDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : '';
}

/** Mahalliy vaqt "HH:MM". */
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Oxirgi kirish: "bugun 14:05", "kecha", "06.11.2026" yoki "hali kirmagan". */
export function lastLoginText(iso: string | null, now = new Date()): string {
  if (!iso) return 'Hali kirmagan';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const hm = hhmm(d);
  const day = todayIso(d);
  if (day === todayIso(now)) return `Bugun ${hm}`;
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (day === todayIso(y)) return `Kecha ${hm}`;
  return uzDate(day);
}

/** Egasining kirish bloki (raqamga ko'p xato PIN) hozir amaldami. */
export function isLoginLocked(d: Pick<Dealership, 'lockedUntil'>, now = Date.now()): boolean {
  if (!d.lockedUntil) return false;
  const t = Date.parse(d.lockedUntil);
  return Number.isFinite(t) && t > now;
}

/**
 * "Kirish bloklangan (14:05 gacha)"; blok bugun tugamasa — sana bilan: "(11.12.2026 14:05 gacha)".
 * Blok amalda bo'lmasa null.
 */
export function loginLockText(d: Pick<Dealership, 'lockedUntil'>, now = new Date()): string | null {
  if (!isLoginLocked(d, now.getTime())) return null;
  const until = new Date(d.lockedUntil!);
  const day = todayIso(until);
  const when = day === todayIso(now) ? hhmm(until) : `${uzDate(day)} ${hhmm(until)}`;
  return `Kirish bloklangan (${when} gacha)`;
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
