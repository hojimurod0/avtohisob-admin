// Salonlar ro'yxati: kompyuterda jadval, telefonda kartalar (CSS bilan almashadi).
import { ChevronRight } from 'lucide-react';
import { Skeleton } from '../../components/ui';
import { formatPhone } from '../../lib/format';
import { formatBytes, lastLoginText, loginLockText, subscriptionText } from '../lib';
import type { Dealership } from '../types';
import { PaidUntilText, StatusPill, SubscriptionBadges } from './parts';

export function DealershipList({ items, onOpen }: { items: Dealership[]; onOpen: (d: Dealership) => void }) {
  return (
    <>
      <div className="card table-card admin-table">
        <table className="table">
          <thead>
            <tr>
              <th>Salon</th>
              <th>Telefon</th>
              <th>Holat</th>
              <th>Obuna</th>
              <th className="r">Mashina</th>
              <th className="r">Sotuv</th>
              <th className="r">Disk</th>
              <th>Oxirgi kirish</th>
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
                  {loginLockText(d) && <div className="t-bad small nowrap">{loginLockText(d)}</div>}
                </td>
                <td className="nowrap">
                  <PaidUntilText d={d} />
                  <SubscriptionBadges d={d} />
                  {subscriptionText(d) && <div className="muted small">{subscriptionText(d)}</div>}
                </td>
                <td className="r">{d.carsCount}</td>
                <td className="r">{d.salesCount}</td>
                <td className="r nowrap">{formatBytes(d.storageBytes)}</td>
                <td className="nowrap muted">{lastLoginText(d.lastLoginAt)}</td>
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
