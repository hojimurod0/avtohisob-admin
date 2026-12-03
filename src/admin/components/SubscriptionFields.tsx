// A-1: obuna maydonlari — "Necha oy" va "Narx ($)" (yangi salon va uzaytirish uchun bir xil).
import { cx } from '../../lib/format';
import { MoneyField, NumberField } from '../../components/ui';
import { addMonths, SUB_MONTHS_MAX, uzDate } from '../lib';

const QUICK_MONTHS = [1, 3, 6, 12];

interface Props {
  months: number;
  onMonths: (m: number) => void;
  /** null — narx hali kiritilmagan. */
  price: number | null;
  onPrice: (p: number) => void;
  errors: { months: string | null; price: string | null };
  /** Muddat qaysi sanadan hisoblanadi ("YYYY-MM-DD"). */
  base: string;
}

export function SubscriptionFields({ months, onMonths, price, onPrice, errors, base }: Props) {
  const valid = months >= 1 && months <= SUB_MONTHS_MAX;
  return (
    <div className="stack-s">
      <div className="preset-chips" role="group" aria-label="Tez tanlash">
        {QUICK_MONTHS.map((m) => (
          <button key={m} type="button" className={cx('chip', months === m && 'active')} onClick={() => onMonths(m)}>
            {m === 12 ? '1 yil' : `${m} oy`}
          </button>
        ))}
      </div>
      <div className="form-row">
        <NumberField label="Necha oy" required value={months} onChange={onMonths} max={SUB_MONTHS_MAX} error={errors.months} placeholder="12" />
        <MoneyField label="Narx ($)" required value={price ?? 0} onChange={onPrice} error={errors.price} hint="Shu muddat uchun kelishilgan umumiy summa" />
      </div>
      {valid && (
        <div className="muted small">
          Muddat: {uzDate(base)} → <b>{uzDate(addMonths(base, months))}</b> gacha
        </div>
      )}
    </div>
  );
}
