// Umumiy ko'rinish: hisoblagichlar va e'tibor talab qiladigan salonlar.
import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Plus, RefreshCw } from 'lucide-react';
import { Banner, Button, Pill } from '../../components/ui';
import { formatPhone } from '../../lib/format';
import { CreateHost, DetailHost } from '../components/DetailHost';
import { StatsRow, SubscriptionBadges } from '../components/parts';
import { filterDealerships, sortDealerships } from '../filters';
import { loginLockText } from '../lib';
import { useDealershipsData } from '../store';
import type { Dealership } from '../types';

function Group({ title, hint, items, to, onOpen, lock }: { title: string; hint: string; items: Dealership[]; to: string; onOpen: (d: Dealership) => void; lock?: boolean }) {
  return (
    <section className="card admin-group">
      <header className="admin-group-head">
        <div className="grow min0">
          <h2>
            {title} <Pill tone={items.length ? 'warn' : 'ok'}>{items.length}</Pill>
          </h2>
          <div className="muted small">{hint}</div>
        </div>
        <Link to={to} className="admin-link">
          Hammasi
        </Link>
      </header>
      {items.length === 0 ? (
        <div className="muted small admin-group-empty">Hozircha yo‘q</div>
      ) : (
        <ul className="admin-mini">
          {items.slice(0, 5).map((d) => (
            <li key={d.id}>
              <button type="button" onClick={() => onOpen(d)}>
                <span className="grow min0">
                  <b className="ellipsis">{d.dealershipName}</b>
                  <span className="muted small ellipsis">{lock ? loginLockText(d) : formatPhone(d.phone)}</span>
                </span>
                {!lock && <SubscriptionBadges d={d} />}
                <ChevronRight size={16} className="muted" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function OverviewPage() {
  const { items, stats, loading, error, reload } = useDealershipsData();
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const closeDetail = useCallback(() => setOpenId(null), []);
  const closeCreate = useCallback(() => setCreating(false), []);
  const groups = useMemo(() => {
    const all = items ?? [];
    const pick = (q: Parameters<typeof filterDealerships>[1], by: 'paidUntil' | 'lastLogin' = 'paidUntil') =>
      sortDealerships(filterDealerships(all, q), by, 'asc');
    return {
      expired: pick({ search: '', status: 'active', sub: 'expired' }),
      expiring: pick({ search: '', status: 'active', sub: 'expiring' }),
      locked: pick({ search: '', status: 'locked', sub: 'all' }),
    };
  }, [items]);

  return (
    <div className="page">
      <div className="admin-pagehead">
        <div>
          <h2 className="admin-h">Avtosalonlar holati</h2>
          <div className="muted">Bugungi ahvol bir qarashda</div>
        </div>
        <div className="row gap">
          <Button variant="ghost" icon={<RefreshCw size={18} />} onClick={reload} disabled={loading} aria-label="Yangilash" />
          <Button icon={<Plus size={18} />} onClick={() => setCreating(true)}>
            Yangi salon
          </Button>
        </div>
      </div>
      <StatsRow stats={stats} />
      {error && (
        <Banner tone="bad" action={<Button size="sm" variant="outline" onClick={reload}>Qayta urinish</Button>}>
          {error}
        </Banner>
      )}
      <div className="admin-groups">
        <Group title="Muddati tugagan" hint="Obunasi o‘tib ketgan salonlar" items={groups.expired} to="/admin/obuna" onOpen={(d) => setOpenId(d.id)} />
        <Group title="Tez orada tugaydi" hint="7 kun ichida" items={groups.expiring} to="/admin/obuna" onOpen={(d) => setOpenId(d.id)} />
        <Group title="Kirish bloklangan" hint="Ko‘p xato PIN kiritilgan" items={groups.locked} to="/admin/salonlar" onOpen={(d) => setOpenId(d.id)} lock />
      </div>
      <DetailHost openId={openId} onClose={closeDetail} />
      <CreateHost open={creating} onClose={closeCreate} />
    </div>
  );
}
