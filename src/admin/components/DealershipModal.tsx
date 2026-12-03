// Bitta salon: ma'lumotlar va amallar (obuna, nomini tahrirlash, parolni tiklash, bloklash).
import { useState } from 'react';
import { Ban, CalendarClock, KeyRound, LockOpen, Pencil } from 'lucide-react';
import { errorText } from '../../api/http';
import { Banner, Button, DateField, KV, Modal, TextField } from '../../components/ui';
import { formatPhone } from '../../lib/format';
import { useUi } from '../../store/ui';
import { extendBase, formatBytes, lastLoginText, randomPin, subscriptionErrors, subscriptionText, todayIso, uzDate } from '../lib';
import type { Dealership, DealershipPatch } from '../types';
import { CredentialsCard, isPin, PaidUntilText, PinField, StatusPill } from './parts';
import { SubscriptionFields } from './SubscriptionFields';

type View = 'main' | 'edit' | 'reset' | 'reset-done';

interface Props {
  d: Dealership;
  onUpdate: (id: string, patch: DealershipPatch) => Promise<Dealership>;
  onExtend: (id: string, months: number, price: number) => Promise<Dealership>;
  onResetPassword: (id: string, pin: string) => Promise<void>;
  onClose: () => void;
}

export function DealershipModal({ d, onUpdate, onExtend, onResetPassword, onClose }: Props) {
  const { toast, confirm } = useUi();
  const [view, setView] = useState<View>('main');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(key: string, fn: () => Promise<unknown>, okText?: string) {
    setBusy(key);
    setError(null);
    try {
      await fn();
      if (okText) toast(okText);
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    } finally {
      setBusy(null);
    }
  }

  // ----- Obuna -----
  const [date, setDate] = useState(d.paidUntil ?? '');
  const base = extendBase(d.paidUntil);
  // A-1: uzaytirish — oy + narx (server muddatni hozirgi `paid_until` dan qo'shadi va AuditLog ga yozadi).
  const [months, setMonths] = useState(0);
  const [price, setPrice] = useState<number | null>(null);
  const [subTouched, setSubTouched] = useState(false);
  const subErrs = subscriptionErrors(months, price);
  async function extend() {
    setSubTouched(true);
    if (subErrs.months || subErrs.price || price === null) return;
    const ok = await run('extend', () => onExtend(d.id, months, price).then((n) => setDate(n.paidUntil ?? '')), `Obuna ${months} oyga uzaytirildi`);
    if (ok) {
      setMonths(0);
      setPrice(null);
      setSubTouched(false);
    }
  }
  const last = subscriptionText(d);
  const setPaid = (paidUntil: string | null, key: string) =>
    run(key, () => onUpdate(d.id, { paidUntil }), paidUntil ? `Obuna ${uzDate(paidUntil)} gacha` : 'Obuna muddatsiz qilindi').then((ok) => ok && setDate(paidUntil ?? ''));

  // ----- Bloklash -----
  async function toggleBlock() {
    const blocking = d.status === 'active';
    const ok = await confirm(
      blocking
        ? { title: 'Salonni bloklash?', message: `«${d.dealershipName}» xodimlari tizimga kira olmaydi. Ma’lumotlari o‘chmaydi — keyin blokdan chiqarish mumkin.`, confirmLabel: 'Bloklash', danger: true }
        : { title: 'Blokdan chiqarish?', message: `«${d.dealershipName}» yana tizimdan foydalana oladi.`, confirmLabel: 'Blokdan chiqarish' },
    );
    if (ok) await run('block', () => onUpdate(d.id, { status: blocking ? 'blocked' : 'active' }), blocking ? 'Salon bloklandi' : 'Salon blokdan chiqarildi');
  }

  // ----- Tahrirlash -----
  const [name, setName] = useState(d.dealershipName);
  const [owner, setOwner] = useState(d.ownerName);
  const editErr = name.trim().length < 2 ? 'Salon nomini kiriting' : owner.trim().length < 2 ? 'Egasining ismini kiriting' : null;

  // ----- Parolni tiklash -----
  const [pin, setPin] = useState(() => randomPin());

  if (view === 'edit')
    return (
      <Modal
        title="Ma’lumotlarni tahrirlash"
        onClose={onClose}
        footer={
          <>
            <Button variant="ghost" onClick={() => setView('main')} disabled={!!busy}>
              Orqaga
            </Button>
            <Button
              loading={busy === 'edit'}
              disabled={!!editErr}
              onClick={() => run('edit', () => onUpdate(d.id, { dealershipName: name.trim(), ownerName: owner.trim() }), 'Saqlandi').then((ok) => ok && setView('main'))}
            >
              Saqlash
            </Button>
          </>
        }
      >
        <div className="stack">
          <TextField label="Salon nomi" required value={name} onChange={setName} maxLength={120} error={name.trim().length < 2 ? 'Salon nomini kiriting' : null} />
          <TextField label="Egasining ismi" required value={owner} onChange={setOwner} maxLength={120} error={owner.trim().length < 2 ? 'Egasining ismini kiriting' : null} />
          {error && <Banner tone="bad">{error}</Banner>}
        </div>
      </Modal>
    );

  if (view === 'reset')
    return (
      <Modal
        title="Parolni tiklash"
        onClose={onClose}
        footer={
          <>
            <Button variant="ghost" onClick={() => setView('main')} disabled={!!busy}>
              Orqaga
            </Button>
            <Button loading={busy === 'reset'} disabled={!isPin(pin)} onClick={() => run('reset', () => onResetPassword(d.id, pin)).then((ok) => ok && setView('reset-done'))}>
              Yangi PIN o‘rnatish
            </Button>
          </>
        }
      >
        <div className="stack">
          <p className="muted">
            «{d.dealershipName}» uchun yangi PIN o‘rnatiladi. Eski PIN darhol ishlamay qoladi.
          </p>
          <PinField label="Yangi PIN" value={pin} onChange={setPin} error={pin && !isPin(pin) ? 'PIN 4 ta raqam bo‘lishi kerak' : null} />
          {error && <Banner tone="bad">{error}</Banner>}
        </div>
      </Modal>
    );

  if (view === 'reset-done')
    return (
      <Modal title="Yangi PIN o‘rnatildi" onClose={onClose} footer={<Button variant="ghost" onClick={onClose}>Yopish</Button>}>
        <CredentialsCard dealershipName={d.dealershipName} phone={d.phone} pin={pin} />
      </Modal>
    );

  return (
    <Modal title={d.dealershipName} onClose={onClose} wide>
      <div className="stack">
        <div className="row gap center-y wrap">
          <StatusPill d={d} />
          <span className="muted">{d.ownerName}</span>
          <span className="grow" />
          <Button size="sm" variant="ghost" icon={<Pencil size={16} />} onClick={() => setView('edit')}>
            Tahrirlash
          </Button>
        </div>

        <div className="admin-kv">
          <KV k="Telefon (login)" v={formatPhone(d.phone)} />
          <KV k="Obuna" v={<PaidUntilText d={d} />} />
          <KV k="Oxirgi obuna" v={last ? `${last}${d.subscriptionAt ? ` · ${uzDate(d.subscriptionAt)}` : ''}` : '—'} />
          <KV k="Mashinalar / sotuvlar" v={`${d.carsCount} / ${d.salesCount}`} />
          <KV k="Disk" v={formatBytes(d.storageBytes)} />
          <KV k="Oxirgi kirish" v={lastLoginText(d.lastLoginAt)} />
          <KV k="Ochilgan" v={uzDate(d.createdAt)} />
        </div>

        {error && <Banner tone="bad">{error}</Banner>}

        <section className="admin-section">
          <h3>
            <CalendarClock size={18} /> Obuna muddati
          </h3>
          <SubscriptionFields
            months={months}
            onMonths={setMonths}
            price={price}
            onPrice={setPrice}
            errors={subTouched ? subErrs : { months: null, price: null }}
            base={base}
          />
          <Button loading={busy === 'extend'} disabled={!!busy} onClick={() => void extend()}>
            Uzaytirish
          </Button>
          <div className="admin-date-row">
            <DateField label="Aniq sana" value={date} onChange={setDate} min={todayIso()} />
            <Button variant="outline" loading={busy === 'date'} disabled={!!busy || !date || date === d.paidUntil} onClick={() => setPaid(date, 'date')}>
              Saqlash
            </Button>
          </div>
          {d.paidUntil && (
            <Button size="sm" variant="ghost" loading={busy === 'none'} disabled={!!busy} onClick={() => setPaid(null, 'none')}>
              Muddatsiz qilish
            </Button>
          )}
        </section>

        <section className="admin-section admin-actions">
          <Button variant="outline" icon={<KeyRound size={18} />} disabled={!!busy} onClick={() => setView('reset')}>
            Parolni tiklash
          </Button>
          {d.status === 'active' ? (
            <Button variant="danger" icon={<Ban size={18} />} loading={busy === 'block'} disabled={!!busy} onClick={toggleBlock}>
              Bloklash
            </Button>
          ) : (
            <Button variant="primary" icon={<LockOpen size={18} />} loading={busy === 'block'} disabled={!!busy} onClick={toggleBlock}>
              Blokdan chiqarish
            </Button>
          )}
        </section>
      </div>
    </Modal>
  );
}
