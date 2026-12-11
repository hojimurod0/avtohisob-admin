// Salonlar ro'yxati: kompyuterda jadval (saralanadigan sarlavhalar), telefonda kartalar (CSS bilan almashadi).
import { ArrowDown, ArrowUp, ChevronRight } from 'lucide-react';
import { Skeleton } from '../../components/ui';
import { formatPhone } from '../../lib/format';
import type { SortDir, SortKey } from '../filters';
import { formatBytes, lastLoginText, loginLockText, subscriptionText } from '../lib';
import type { Dealership } from '../types';
import { PaidUntilText, StatusPill, SubscriptionBadges } from './parts';

interface Props {
  items: Dealership[];
  onOpen: (d: Dealership) => void;
  sort: SortKey;
  dir: SortDir;
  onSort: (k: SortKey) => void;
}

function Th({ k, sort, dir, onSort, children, right }: { k?: SortKey; sort: SortKey; dir: SortDir; onSort: (k: SortKey) => void; children: string; right?: boolean }) {
  if (!k) return <th className={right ? 'r' : undefined}>{children}</th>;
  const on = sort === k;
  return (
    <th className={right ? 'r' : undefined} aria-sort={on ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className={`admin-th${on ? ' on' : ''}`} onClick={() => onSort(k)}>
        {children}
        {on && (dir === 'asc' ? <ArrowUp size={14} aria-hidden /> : <ArrowDown size={14} aria-hidden />)}
      </button>
    </th>
  );
}

export function DealershipList({ items, onOpen, sort, dir, onSort }: Props) {
  const th = { sort, dir, onSort };
  return (
    <>
      <div className="card table-card admin-table">
        <table className="table">
          <thead>
            <tr>
              <Th k="name" {...th}>Salon</Th>
              <Th {...th}>Telefon</Th>
              <Th {...th}>Holat</Th>
              <Th k="paidUntil" {...th}>Obuna</Th>
              <Th k="cars" right {...th}>Mashina</Th>
              <Th k="storage" right {...th}>Hajmi</Th>
              <Th k="lastLogin" {...th}>Oxirgi kirish</Th>
              <th aria-hidden />
            </tr>
          </thead>
          <tbody>
            {items.map((d) => (
              <tr key={d.id} className="clickable" onClick={() => onOpen(d)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen(d)}>
                <td>
                  <b>{d.dealershipName}</b>
                  <div className="muted small">{d.ownerName}</div>
                </td>
                <td className="nowrap">{formatPhone(d.phone)}</td>
                <td>
                  <StatusPill d={d} />
                  {loginLockText(d) && <div className="t-bad small">Kirish bloklangan</div>}
                </td>
                <td className="nowrap">
                  <PaidUntilText d={d} />
                  <SubscriptionBadges d={d} />
                  {subscriptionText(d) && <div className="muted small">{subscriptionText(d)}</div>}
                </td>
                <td className="r">
                  {d.carsCount}
                  <div className="muted small">{d.salesCount} sotuv</div>
                </td>
                <td className="r nowrap">{formatBytes(d.storageBytes)}</td>
                <td className="nowrap muted">{lastLoginText(d.lastLoginAt)}</td>
                <td className="r">
                  <ChevronRight size={18} className="muted" aria-hidden />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="admin-cards">
        {items.map((d) => (
          <button type="button" key={d.id} className="card clickable admin-card" onClick={() => onOpen(d)}>
            <div className="row gap center-y">
              <div className="grow min0">
                <b className="ellipsis">{d.dealershipName}</b>
                <div className="muted small ellipsis">
                  {d.ownerName} · {formatPhone(d.phone)}
                </div>
              </div>
              <StatusPill d={d} />
              <ChevronRight size={18} className="muted" aria-hidden />
            </div>
            <div className="admin-card-meta">
              {loginLockText(d) && <span className="t-bad">{loginLockText(d)}</span>}
              <span>
                <PaidUntilText d={d} /> <SubscriptionBadges d={d} />
                {subscriptionText(d) && <span className="muted"> · {subscriptionText(d)}</span>}
              </span>
              <span>
                {d.carsCount} mashina · {d.salesCount} sotuv · {formatBytes(d.storageBytes)}
              </span>
              <span className="muted">Oxirgi kirish: {lastLoginText(d.lastLoginAt)}</span>
            </div>
          </button>
        ))}
      </div>
    </>
  );
}

export function DealershipListSkeleton() {
  return (
    <div className="stack-s" aria-busy="true" aria-label="Yuklanmoqda...">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="card admin-skel-row">
          <div className="grow stack-s">
            <Skeleton width="40%" height={16} />
            <Skeleton width="60%" height={13} />
          </div>
          <Skeleton width={80} height={24} pill />
        </div>
      ))}
    </div>
  );
}
