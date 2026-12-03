// Admin panel (server egasi) domen turlari — backend `/api/v1/admin/...` javoblaridan (snake_case → camelCase).

export type DealershipStatus = 'active' | 'blocked';
/** Ro'yxat filtri: `expired` — obuna muddati (`paidUntil`) bugundan oldin. */
export type DealershipFilter = 'all' | DealershipStatus | 'expired';

export interface Dealership {
  id: string;
  dealershipName: string;
  ownerName: string;
  /** "+998901234567" */
  phone: string;
  status: DealershipStatus;
  /** "YYYY-MM-DD" yoki null (cheklanmagan) */
  paidUntil: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  carsCount: number;
  salesCount: number;
  storageBytes: number;
  /** A-1: oxirgi obuna (ochish yoki uzaytirish) — necha oy va kelishilgan umumiy narx ($). Eski salonlarda null. */
  subscriptionMonths: number | null;
  subscriptionPrice: number | null;
  /** Oxirgi obuna qachon rasmiylashtirilgan (ISO). */
  subscriptionAt: string | null;
}

export interface DealershipQuery {
  search: string;
  status: DealershipFilter;
  page: number;
}

export interface DealershipPage {
  items: Dealership[];
  page: number;
  totalPages: number;
  total: number;
}

export interface AdminStats {
  total: number;
  active: number;
  blocked: number;
  expired: number;
  storageBytesTotal: number;
  /** Server diskida bo'sh joy; noma'lum bo'lsa null. */
  diskFreeBytes: number | null;
}

export interface NewDealership {
  dealershipName: string;
  ownerName: string;
  /** "+998901234567" */
  phone: string;
  /** 4 xonali PIN */
  password: string;
  /** Obuna: necha oy (1–120, majburiy). `paid_until` = bugun + months. */
  months: number;
  /** Shu muddat uchun kelishilgan umumiy narx, butun $ (≥ 0, majburiy). */
  price: number;
}

export interface DealershipPatch {
  dealershipName?: string;
  ownerName?: string;
  status?: DealershipStatus;
  paidUntil?: string | null;
}

export interface AdminApi {
  login(login: string, password: string): Promise<{ accessToken: string; expiresIn: number }>;
  stats(): Promise<AdminStats>;
  list(q: DealershipQuery): Promise<DealershipPage>;
  create(d: NewDealership): Promise<Dealership>;
  update(id: string, patch: DealershipPatch): Promise<Dealership>;
  /** Obunani uzaytirish: hozirgi `paid_until` dan (o'tgan/cheklanmagan bo'lsa — bugundan) + months. */
  extend(id: string, months: number, price: number): Promise<Dealership>;
  resetPassword(id: string, password: string): Promise<void>;
}
