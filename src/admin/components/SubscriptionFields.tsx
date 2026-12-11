// A-1: obuna muddati — "1 hafta bepul / 1 oy / 1 yil / Qo'lda" + narx (yangi salon va uzaytirish uchun bir xil).
import { useState } from 'react';
import { DateField, Field, MoneyField, Segmented } from '../../components/ui';
import { addDays, subscriptionErrors, termEnd, termOf, todayIso, uzDate, type SubPreset } from '../lib';
import type { SubscriptionTerm } from '../types';

const PRESETS: { value: SubPreset; label: string }[] = [
  { value: 'trial', label: '1 hafta bepul' },
  { value: 'month', label: '1 oy' },
  { value: 'year', label: '1 yil' },
  { value: 'manual', label: 'Qo‘lda' },
];

/** Forma holati: preset, qo'lda sana, narx; undan muddat va xatolar hisoblanadi. */
export function useSubscriptionForm() {
  const [preset, setPreset] = useState<SubPreset | null>(null);
  const [until, setUntil] = useState('');
  const [price, setPrice] = useState<number | null>(null);
  const term: SubscriptionTerm | null = termOf(preset, until);
  const errors = subscriptionErrors(term, price);
  return {
    preset,
    until,
    price,
    term,
    errors,
    valid: !errors.term && !errors.price && price !== null,
    pick(p: SubPreset) {
      setPreset(p);
      if (p === 'trial') setPrice(0); // 1 hafta bepul — narx 0 (xohlasa o'zgartiradi)
    },
    setUntil,
    setPrice,
    reset() {
      setPreset(null);
      setUntil('');
      setPrice(null);
    },
  };
}

export type SubscriptionForm = ReturnType<typeof useSubscriptionForm>;

interface Props {
  form: SubscriptionForm;
  /** Xatolar faqat "Saqlash" bosilgandan keyin ko'rsatiladi. */
  showErrors: boolean;
  /** Muddat qaysi sanadan hisoblanadi ("YYYY-MM-DD"). */
  base: string;
}

export function SubscriptionFields({ form, showErrors, base }: Props) {
  const { preset, term, errors } = form;
  const termErr = showErrors ? errors.term : null;
  const end = term && !errors.term ? termEnd(base, term) : null;
  return (
    <div className="stack-s">
      <Field label="Muddat" required error={preset === 'manual' ? null : termErr}>
        <Segmented value={(preset ?? '') as SubPreset} onChange={form.pick} items={PRESETS} />
      </Field>
      <div className="form-row">
        {preset === 'manual' && <DateField label="Tugash sanasi" required value={form.until} onChange={form.setUntil} min={addDays(todayIso(), 1)} error={termErr} hint="Shu kun oxirigacha amal qiladi" />}
        <MoneyField label="Narx ($)" required value={form.price ?? 0} onChange={form.setPrice} error={showErrors ? errors.price : null} hint={preset === 'trial' ? 'Bepul sinov — 0' : 'Shu muddat uchun kelishilgan umumiy summa'} />
      </div>
      {end && (
        <div className="muted small" data-testid="sub-preview">
          Muddat: {uzDate(base)} → <b>{uzDate(end)}</b> gacha
        </div>
      )}
    </div>
  );
}
