// Bitta salon: ma'lumotlar va amallar (obuna, nomini tahrirlash, parolni tiklash, kirish blokini ochish, bloklash).
import { useState } from 'react';
import { Ban, CalendarClock, KeyRound, LockOpen, Pencil } from 'lucide-react';
import { errorText } from '../../api/http';
import { Banner, Button, DateField, KV, Modal, TextField } from '../../components/ui';
import { formatPhone } from '../../lib/format';
import { useUi } from '../../store/ui';
import { extendBase, formatBytes, lastLoginText, loginLockText, randomPin, subscriptionText, todayIso, uzDate } from '../lib';
import type { Dealership, DealershipPatch, SubscriptionTerm } from '../types';
import { CredentialsCard, isPin, PaidUntilText, PinField, StatusPill, SubscriptionBadges } from './parts';
import { SubscriptionFields, useSubscriptionForm } from './SubscriptionFields';

type View = 'main' | 'edit' | 'reset' | 'reset-done';

interface Props {
  d: Dealership;
  onUpdate: (id: string, patch: DealershipPatch) => Promise<Dealership>;
  onExtend: (id: string, term: SubscriptionTerm, price: number) => Promise<Dealership>;
  onResetPassword: (id: string, pin: string) => Promise<void>;
  onUnlockLogin: (id: string) => Promise<void>;
  onClose: () => void;
}

export function DealershipModal({ d, onUpdate, onExtend, onResetPassword, onUnlockLogin, onClose }: Props) {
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
  // A-1: uzaytirish — preset yoki qo'lda sana + narx (server muddatni hisoblaydi va AuditLog ga yozadi).
  const sub = useSubscriptionForm();
  const [subTouched, setSubTouched] = useState(false);
  async function extend() {
    setSubTouched(true);
    if (!sub.valid || !sub.term) return;
    const term = sub.term;
    const okText = 'until' in term ? `Obuna ${uzDate(term.until)} gacha uzaytirildi` : 'days' in term ? `Sinov ${term.days} kunga berildi` : `Obuna ${term.months} oyga uzaytirildi`;
    const ok = await run('extend', () => onExtend(d.id, term, sub.price!).then((n) => setDate(n.paidUntil ?? '')), okText);
    if (ok) {
      sub.reset();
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

  // ----- Kirish bloki (raqamga ko'p xato PIN) -----
  const lockText = loginLockText(d);
  async function unlockLogin() {
    const ok = await confirm({
      title: 'Kirish blokini ochish?',
      message: `«${d.dealershipName}» egasi (${formatPhone(d.phone)}) yana PIN bilan kira oladi. PIN o‘zgarmaydi, ochiq sessiyalar yopilmaydi.`,
      confirmLabel: 'Blokni ochish',
    });
    if (ok) await run('unlock', () => onUnlockLogin(d.id), 'Kirish bloki ochildi');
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
        side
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
        side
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
      <Modal title="Yangi PIN o‘rnatildi" side onClose={onClose} footer={<Button variant="ghost" onClick={onClose}>Yopish</Button>}>
        <CredentialsCard dealershipName={d.dealershipName} phone={d.phone} pin={pin} />
      </Modal>
    );

  return (
    <Modal title={d.dealershipName} onClose={onClose} side>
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
          <KV k="Obuna" v={<><PaidUntilText d={d} /> <SubscriptionBadges d={d} /></>} />
          <KV k="Oxirgi obuna" v={last ? `${last}${d.subscriptionAt ? ` · ${uzDate(d.subscriptionAt)}` : ''}` : '—'} />
          <KV k="Mashinalar / sotuvlar" v={`${d.carsCount} / ${d.salesCount}`} />
          <KV k="Disk" v={formatBytes(d.storageBytes)} />
          <KV k="Oxirgi kirish" v={lastLoginText(d.lastLoginAt)} />
          <KV k="Ochilgan" v={uzDate(d.createdAt)} />
        </div>

        {lockText && (
          <Banner
            tone="warn"
            action={
              <Button size="sm" variant="outline" icon={<LockOpen size={16} />} loading={busy === 'unlock'} disabled={!!busy} onClick={() => void unlockLogin()}>
                Blokni ochish
              </Button>
            }
          >
            <b>{lockText}</b>
            <div className="small">Egasining raqamiga ko‘p marta noto‘g‘ri PIN kiritilgan. Ilgari kirgan qurilmalari ishlashda davom etadi, yangi qurilmadan esa kira olmaydi.</div>
          </Banner>
        )}

        {error && <Banner tone="bad">{error}</Banner>}

        <section className="admin-section">
          <h3>
            <CalendarClock size={18} /> Obuna muddati
          </h3>
          <SubscriptionFields form={sub} showErrors={subTouched} base={base} />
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
