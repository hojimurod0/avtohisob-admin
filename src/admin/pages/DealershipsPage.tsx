// Salonlar (mode="all") va Obuna (mode="subs") sahifalari: bitta ro'yxat, turli boshlang'ich filtrlar.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, ChevronLeft, ChevronRight, Plus, RefreshCw, Store } from 'lucide-react';
import { Banner, Button, Empty, SearchBox, Tabs } from '../../components/ui';
import { CreateHost, DetailHost } from '../components/DetailHost';
import { DealershipList, DealershipListSkeleton } from '../components/DealershipList';
import { countSubs, filterDealerships, SORT_LABELS, sortDealerships, type SortDir, type SortKey, type StatusFilter, type SubFilter } from '../filters';
import { useDealershipsData } from '../store';

const PAGE_SIZE = 20;
const DEFAULT_DIR: Record<SortKey, SortDir> = { name: 'asc', paidUntil: 'asc', lastLogin: 'desc', cars: 'desc', storage: 'desc' };

export default function DealershipsPage({ mode }: { mode: 'all' | 'subs' }) {
  const { items, stats, loading, error, reload } = useDealershipsData();
  const subs = mode === 'subs';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [sub, setSub] = useState<SubFilter>(subs ? 'expiring' : 'all');
  const [sort, setSort] = useState<SortKey>(subs ? 'paidUntil' : 'name');
  const [dir, setDir] = useState<SortDir>(subs ? 'asc' : 'asc');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const closeDetail = useCallback(() => setOpenId(null), []);
  const closeCreate = useCallback(() => setCreating(false), []);

  useEffect(() => setPage(1), [search, status, sub, sort, dir, mode]);

  const counts = useMemo(() => countSubs(items ?? []), [items]);
  const rows = useMemo(() => sortDealerships(filterDealerships(items ?? [], { search, status, sub }), sort, dir), [items, search, status, sub, sort, dir]);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const cur = Math.min(page, totalPages);
  const pageRows = rows.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);
  const filtered = !!search.trim() || status !== 'all' || (!subs && sub !== 'all');

  const onSort = (k: SortKey) => {
    if (k === sort) setDir(dir === 'asc' ? 'desc' : 'asc');
    else {
      setSort(k);
      setDir(DEFAULT_DIR[k]);
    }
  };

  return (
    <div className="page">
      <div className="admin-pagehead">
        <div>
          <h2 className="admin-h">{subs ? 'Obuna muddatlari' : 'Avtosalonlar'}</h2>
          <div className="muted">{items ? `${rows.length} ta salon${rows.length !== items.length ? ` (jami ${items.length})` : ''}` : 'Yuklanmoqda…'}</div>
        </div>
        <div className="row gap">
          <Button variant="ghost" icon={<RefreshCw size={18} />} onClick={reload} disabled={loading} aria-label="Yangilash" />
          <Button icon={<Plus size={18} />} onClick={() => setCreating(true)}>
            Yangi salon
          </Button>
        </div>
      </div>

      {subs ? (
        <Tabs
          value={sub}
          onChange={setSub}
          items={[
            { value: 'expiring', label: 'Tez orada tugaydi', badge: counts.expiring, tone: 'warn' },
            { value: 'expired', label: 'Muddati tugagan', badge: counts.expired, tone: 'bad' },
            { value: 'trial', label: 'Sinov', badge: counts.trial },
            { value: 'unlimited', label: 'Muddatsiz', badge: counts.unlimited },
            { value: 'all', label: 'Hammasi' },
          ]}
        />
      ) : (
        <Tabs
          value={status}
          onChange={setStatus}
          items={[
            { value: 'all', label: 'Hammasi', badge: stats?.total },
            { value: 'active', label: 'Faol', badge: stats?.active },
            { value: 'blocked', label: 'Bloklangan', badge: stats?.blocked, tone: 'bad' },
            { value: 'locked', label: 'Kirish bloklangan' },
          ]}
        />
      )}

      <div className="admin-filters">
        <SearchBox value={search} onChange={setSearch} placeholder="Nom, ega yoki telefon bo‘yicha qidirish" />
        {!subs && (
          <label className="admin-select">
            <span>Obuna</span>
            <select value={sub} onChange={(e) => setSub(e.target.value as SubFilter)}>
              <option value="all">Hammasi</option>
              <option value="trial">Sinov</option>
              <option value="expiring">Tez orada tugaydi</option>
              <option value="expired">Muddati tugagan</option>
              <option value="unlimited">Muddatsiz</option>
            </select>
          </label>
        )}
        <label className="admin-select">
          <ArrowDownUp size={16} aria-hidden />
          <span>Saralash</span>
          <select value={sort} onChange={(e) => onSort(e.target.value as SortKey)}>
            {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {SORT_LABELS[k]}
              </option>
            ))}
          </select>
        </label>
        <Button variant="outline" size="sm" onClick={() => setDir(dir === 'asc' ? 'desc' : 'asc')} aria-label="Tartibni almashtirish">
          {dir === 'asc' ? 'O‘sish' : 'Kamayish'}
        </Button>
      </div>

      {error ? (
        <Banner tone="bad" action={<Button size="sm" variant="outline" onClick={reload}>Qayta urinish</Button>}>
          {error}
        </Banner>
      ) : !items ? (
        <DealershipListSkeleton />
      ) : rows.length === 0 ? (
        <Empty
          icon={<Store size={28} />}
          title={filtered || subs ? 'Hech narsa topilmadi' : 'Hali salon yo‘q'}
          message={filtered || subs ? 'Qidiruv yoki filtrni o‘zgartirib ko‘ring' : 'Birinchi avtosalon akkauntini oching va mijozga kirish ma’lumotlarini yuboring'}
          action={!filtered && !subs ? <Button icon={<Plus size={18} />} onClick={() => setCreating(true)}>Yangi salon</Button> : undefined}
        />
      ) : (
        <div className={loading ? 'admin-dim' : undefined}>
          <DealershipList items={pageRows} onOpen={(d) => setOpenId(d.id)} sort={sort} dir={dir} onSort={onSort} />
        </div>
      )}

      {totalPages > 1 && (
        <div className="admin-pager">
          <Button variant="outline" size="sm" icon={<ChevronLeft size={16} />} disabled={cur <= 1} onClick={() => setPage(cur - 1)} aria-label="Oldingi sahifa" />
          <span className="muted">
            {cur} / {totalPages}
          </span>
          <Button variant="outline" size="sm" icon={<ChevronRight size={16} />} disabled={cur >= totalPages} onClick={() => setPage(cur + 1)} aria-label="Keyingi sahifa" />
        </div>
      )}

      <DetailHost openId={openId} onClose={closeDetail} />
      <CreateHost open={creating} onClose={closeCreate} />
    </div>
  );
}
