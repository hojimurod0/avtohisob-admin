import { useCallback, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Store } from 'lucide-react';
import { Banner, Button, Empty, PageHeader, SearchBox, Tabs, useDebounced } from '../../components/ui';
import { CreateDealershipModal } from '../components/CreateDealershipModal';
import { DealershipList, DealershipListSkeleton } from '../components/DealershipList';
import { DealershipModal } from '../components/DealershipModal';
import { StatsRow } from '../components/parts';
import { useDealerships } from '../store';
import type { DealershipFilter } from '../types';

export default function DealershipsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<DealershipFilter>('all');
  const q = useDebounced(search, 350);
  const { data, stats, loading, error, page, setPage, reload, update, extend, create, resetPassword, unlockLogin } = useDealerships(q, status);
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const closeDetail = useCallback(() => setOpenId(null), []);
  const closeCreate = useCallback(() => setCreating(false), []);
  const open = data?.items.find((d) => d.id === openId) ?? null;
  const filtered = !!q.trim() || status !== 'all';

  return (
    <div className="page">
      <PageHeader
        title="Avtosalonlar"
        subtitle={data ? `${data.total} ta salon` : 'Yuklanmoqda…'}
        actions={
          <>
            <Button variant="ghost" icon={<RefreshCw size={18} />} onClick={reload} disabled={loading} aria-label="Yangilash" />
            <Button icon={<Plus size={18} />} onClick={() => setCreating(true)}>
              Yangi salon
            </Button>
          </>
        }
      />

      <StatsRow stats={stats} />

      <div className="admin-filters">
        <SearchBox value={search} onChange={setSearch} placeholder="Nom yoki telefon bo‘yicha qidirish" />
        <Tabs
          value={status}
          onChange={setStatus}
          items={[
            { value: 'all', label: 'Hammasi' },
            { value: 'active', label: 'Faol' },
            { value: 'blocked', label: 'Bloklangan', badge: stats?.blocked, tone: 'bad' },
            { value: 'expired', label: 'Muddati o‘tgan', badge: stats?.expired, tone: 'warn' },
          ]}
        />
      </div>

      {error ? (
        <Banner tone="bad" action={<Button size="sm" variant="outline" onClick={reload}>Qayta urinish</Button>}>
          {error}
        </Banner>
      ) : !data ? (
        <DealershipListSkeleton />
      ) : data.items.length === 0 ? (
        <Empty
          icon={<Store size={28} />}
          title={filtered ? 'Hech narsa topilmadi' : 'Hali salon yo‘q'}
          message={filtered ? 'Qidiruv yoki filtrni o‘zgartirib ko‘ring' : 'Birinchi avtosalon akkauntini oching va mijozga kirish ma’lumotlarini yuboring'}
          action={!filtered ? <Button icon={<Plus size={18} />} onClick={() => setCreating(true)}>Yangi salon</Button> : undefined}
        />
      ) : (
        <div className={loading ? 'admin-dim' : undefined}>
          <DealershipList items={data.items} onOpen={(d) => setOpenId(d.id)} />
        </div>
      )}

      {data && data.totalPages > 1 && (
        <div className="admin-pager">
          <Button variant="outline" size="sm" icon={<ChevronLeft size={16} />} disabled={page <= 1 || loading} onClick={() => setPage(page - 1)} aria-label="Oldingi sahifa" />
          <span className="muted">
            {page} / {data.totalPages}
          </span>
          <Button variant="outline" size="sm" icon={<ChevronRight size={16} />} disabled={page >= data.totalPages || loading} onClick={() => setPage(page + 1)} aria-label="Keyingi sahifa" />
        </div>
      )}

      {open && <DealershipModal key={open.id} d={open} onUpdate={update} onExtend={extend} onResetPassword={resetPassword} onUnlockLogin={unlockLogin} onClose={closeDetail} />}
      {creating && <CreateDealershipModal onCreate={create} onClose={closeCreate} />}
    </div>
  );
}
