// "Yangi salon" oynasi; saqlangach shu oynada kirish ma'lumotlari ko'rsatiladi.
import { useState, type FormEvent } from 'react';
import { errorText } from '../../api/http';
import { Banner, Button, Modal, PhoneField, TextField } from '../../components/ui';
import { formatMoney, isValidPhone, toApiPhone } from '../../lib/format';
import { randomPin, subscriptionErrors, todayIso } from '../lib';
import type { Dealership, NewDealership } from '../types';
import { CredentialsCard, isPin, PaidUntilText, PinField } from './parts';
import { SubscriptionFields } from './SubscriptionFields';

export function CreateDealershipModal({ onCreate, onClose }: { onCreate: (n: NewDealership) => Promise<Dealership>; onClose: () => void }) {
  const [name, setName] = useState('');
  const [owner, setOwner] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState(() => randomPin());
  // A-1: obuna oyi va narxi majburiy (server ham 400 qaytaradi).
  const [months, setMonths] = useState(0);
  const [price, setPrice] = useState<number | null>(null);
  const subErrs = subscriptionErrors(months, price);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ d: Dealership; pin: string } | null>(null);

  const errs = {
    name: touched && name.trim().length < 2 ? 'Salon nomini kiriting' : null,
    owner: touched && owner.trim().length < 2 ? 'Egasining ismini kiriting' : null,
    phone: touched && !isValidPhone(phone) ? 'Telefon raqamini to‘liq kiriting' : null,
    pin: touched && !isPin(pin) ? 'PIN 4 ta raqam bo‘lishi kerak' : null,
    sub: touched ? subErrs : { months: null, price: null },
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (name.trim().length < 2 || owner.trim().length < 2 || !isValidPhone(phone) || !isPin(pin) || subErrs.months || subErrs.price || price === null) return;
    setBusy(true);
    setError(null);
    try {
      const d = await onCreate({ dealershipName: name.trim(), ownerName: owner.trim(), phone: toApiPhone(phone), password: pin, months, price });
      setCreated({ d, pin });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (created)
    return (
      <Modal title="Akkaunt ochildi" onClose={onClose} footer={<Button variant="ghost" onClick={onClose}>Yopish</Button>}>
        <p className="muted">
          <b>{created.d.dealershipName}</b> uchun kirish ma’lumotlari. Mijozga yuboring:
        </p>
        <p className="muted small">
          Obuna: <PaidUntilText d={created.d} />
          {created.d.subscriptionMonths != null && ` · ${created.d.subscriptionMonths} oy · ${formatMoney(created.d.subscriptionPrice ?? 0)}`}
        </p>
        <CredentialsCard dealershipName={created.d.dealershipName} phone={created.d.phone || toApiPhone(phone)} pin={created.pin} />
      </Modal>
    );

  return (
    <Modal
      title="Yangi salon"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Bekor qilish
          </Button>
          <Button type="submit" form="admin-create" loading={busy}>
            Akkaunt ochish
          </Button>
        </>
      }
    >
      <form id="admin-create" className="stack" onSubmit={submit} noValidate>
        <TextField label="Salon nomi" required value={name} onChange={setName} error={errs.name} placeholder="Masalan: Samarqand Motors" maxLength={120} />
        <TextField label="Egasining ismi" required value={owner} onChange={setOwner} error={errs.owner} placeholder="Ism Familiya" maxLength={120} />
        <PhoneField label="Telefon (login)" required value={phone} onChange={setPhone} error={errs.phone} />
        <PinField value={pin} onChange={setPin} error={errs.pin} />
        <div className="form-section">Obuna</div>
        <SubscriptionFields months={months} onMonths={setMonths} price={price} onPrice={setPrice} errors={errs.sub} base={todayIso()} />
        {error && <Banner tone="bad">{error}</Banner>}
      </form>
    </Modal>
  );
}
