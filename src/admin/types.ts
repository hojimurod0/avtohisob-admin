// Admin panel (server egasi) domen turlari — backend `/api/v1/admin/...` javoblaridan (snake_case → camelCase).

export type DealershipStatus = 'active' | 'blocked';
/** Ro'yxat filtri: `expired` — obuna muddati (`paidUntil`) bugundan oldin. */
export type DealershipFilter = 'all' | DealershipStatus | 'expired';

export type SubscriptionKind = 'trial' | 'months' | 'manual';

/** Obuna muddati: oylar | sinov kunlari | qo'lda aniq tugash sanasi (aynan bittasi serverga ketadi). */
export type SubscriptionTerm = { months: number } | { days: number } | { until: string };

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
  /** Oxirgi obuna turi: sinov (kunlar), oylar yoki qo'lda sana. Eski salonda — oylar bo'lsa 'months', aks holda null. */
  subscriptionKind: SubscriptionKind | null;
  subscriptionDays: number | null;
  /** Qo'lda kiritilgan tugash sanasi "YYYY-MM-DD". */
  subscriptionUntil: string | null;
  /** Egasining kirish bloki (raqamga ko'p xato PIN): tugash vaqti (ISO); blok amalda bo'lmasa null. */
  lockedUntil: string | null;
  /** Raqamga joriy oynadagi xato PIN urinishlari (barcha IP'lardan). */
  failedAttempts: number;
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
  /** Obuna muddati (oy | sinov kunlari | qo'lda sana). */
  term: SubscriptionTerm;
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
  /** Obunani uzaytirish: oy/kunlar hozirgi `paid_until` dan (o'tgan/cheklanmagan bo'lsa — bugundan) qo'shiladi; `until` — aniq sana. */
  extend(id: string, term: SubscriptionTerm, price: number): Promise<Dealership>;
  resetPassword(id: string, password: string): Promise<void>;
  /** Egasining kirish blokini olish (ko'p xato PIN): PIN o'zgarmaydi, sessiyalar yopilmaydi. */
  unlockLogin(id: string): Promise<void>;
}
