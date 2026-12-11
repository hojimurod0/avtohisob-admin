// Admin panel holati: sessiya (kontekst) va salonlar ro'yxati (hook). Sahifalar faqat shular orqali ishlaydi.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { errorText } from '../api/http';
import { adminTokenStore, createAdminApi } from './api';
import type { AdminApi, AdminStats, Dealership, DealershipPatch, NewDealership, SubscriptionTerm } from './types';

interface AdminSession {
  api: AdminApi;
  authed: boolean;
  login: (login: string, password: string) => Promise<void>;
  logout: () => void;
}

const Ctx = createContext<AdminSession | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const [authed, setAuthed] = useState(() => !!adminTokenStore.get());
  const api = useMemo(() => createAdminApi(() => setAuthed(false)), []);

  const login = useCallback(
    async (l: string, p: string) => {
      const { accessToken, expiresIn } = await api.login(l, p);
      adminTokenStore.set(accessToken, expiresIn);
      setAuthed(true);
    },
    [api],
  );
  const logout = useCallback(() => {
    adminTokenStore.clear();
    setAuthed(false);
  }, []);

  const value = useMemo(() => ({ api, authed, login, logout }), [api, authed, login, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAdmin(): AdminSession {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAdmin AdminProvider ichida ishlatilishi kerak');
  return v;
}

const MAX_PAGES = 50;

/** Barcha salonlar (sahifalab yuklanadi — API o'zgarmagan), statistika va ular ustidagi amallar. Filtr/saralash mijoz tomonida. */
export function useDealerships() {
  const { api } = useAdmin();
  const [items, setItems] = useState<Dealership[] | null>(null);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const loadList = useCallback(async () => {
    const my = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const first = await api.list({ search: '', status: 'all', page: 1 });
      let all = first.items;
      for (let p = 2; p <= Math.min(first.totalPages, MAX_PAGES); p++) {
        all = all.concat((await api.list({ search: '', status: 'all', page: p })).items);
      }
      if (my === seq.current) setItems(all);
    } catch (e) {
      if (my === seq.current) setError(errorText(e));
    } finally {
      if (my === seq.current) setLoading(false);
    }
  }, [api]);

  const loadStats = useCallback(() => {
    api.stats().then(setStats, () => undefined);
  }, [api]);

  useEffect(() => {
    void loadList();
  }, [loadList]);
  useEffect(() => loadStats(), [loadStats]);

  const reload = useCallback(() => {
    loadStats();
    void loadList();
  }, [loadList, loadStats]);

  const replace = (d: Dealership) => setItems((cur) => (cur ? cur.map((x) => (x.id === d.id ? d : x)) : cur));

  const update = useCallback(
    async (id: string, patch: DealershipPatch) => {
      const d = await api.update(id, patch);
      replace(d);
      loadStats();
      return d;
    },
    [api, loadStats],
  );

  const extend = useCallback(
    async (id: string, term: SubscriptionTerm, price: number) => {
      const d = await api.extend(id, term, price);
      replace(d);
      loadStats();
      return d;
    },
    [api, loadStats],
  );

  const create = useCallback(
    async (n: NewDealership) => {
      const d = await api.create(n);
      reload();
      return d;
    },
    [api, reload],
  );

  const resetPassword = useCallback((id: string, pin: string) => api.resetPassword(id, pin), [api]);

  // Server faqat `{ ok: true }` qaytaradi: blok darhol olib tashlanadi, keyin ro'yxat serverdan qayta o'qiladi.
  const unlockLogin = useCallback(
    async (id: string) => {
      await api.unlockLogin(id);
      setItems((cur) => (cur ? cur.map((x) => (x.id === id ? { ...x, lockedUntil: null, failedAttempts: 0 } : x)) : cur));
      void loadList();
    },
    [api, loadList],
  );

  return { items, stats, loading, error, reload, update, extend, create, resetPassword, unlockLogin };
}

type DealershipsCtx = ReturnType<typeof useDealerships>;
const DataCtx = createContext<DealershipsCtx | null>(null);

/** Menyudagi sahifalar bitta ma'lumotni baham ko'radi (sahifa almashganda qayta yuklanmaydi). */
export function DealershipsProvider({ children }: { children: ReactNode }) {
  const v = useDealerships();
  return <DataCtx.Provider value={v}>{children}</DataCtx.Provider>;
}

export function useDealershipsData(): DealershipsCtx {
  const v = useContext(DataCtx);
  if (!v) throw new Error('DealershipsProvider topilmadi');
  return v;
}
