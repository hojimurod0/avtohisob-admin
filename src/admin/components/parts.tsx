// Admin panelning kichik umumiy bo'laklari.
import { useState } from 'react';
import { Ban, CheckCircle2, Clock3, Copy, Dices, HardDrive, Send, Store } from 'lucide-react';
import { Banner, Button, Field, Pill, Stat, StatsGroupSkeleton } from '../../components/ui';
import { formatPhone } from '../../lib/format';
import { copyText, telegramShareHref } from '../../lib/texts';
import { useUi } from '../../store/ui';
import { credentialsText, displayStatus, expiryBadge, formatBytes, isTrial, randomPin, siteUrl, uzDate } from '../lib';
import type { AdminStats, Dealership } from '../types';

export function StatusPill({ d }: { d: Pick<Dealership, 'status' | 'paidUntil'> }) {
  const s = displayStatus(d);
  if (s === 'blocked') return <Pill tone="bad">Bloklangan</Pill>;
  if (s === 'expired') return <Pill tone="warn">Muddati o‘tgan</Pill>;
  return <Pill tone="ok">Faol</Pill>;
}

export function PaidUntilText({ d }: { d: Pick<Dealership, 'status' | 'paidUntil'> }) {
  if (!d.paidUntil) return <span className="muted">Muddatsiz</span>;
  return <span className={displayStatus(d) === 'expired' ? 't-warn' : undefined}>{uzDate(d.paidUntil)} gacha</span>;
}

/** Obuna belgilari: "Sinov", "Muddati tugagan" yoki "N kun qoldi" (7 kun va kam). */
export function SubscriptionBadges({ d }: { d: Pick<Dealership, 'status' | 'paidUntil' | 'subscriptionKind'> }) {
  const exp = expiryBadge(d);
  if (!isTrial(d) && !exp) return null;
  return (
    <span className="sub-badges">
      {isTrial(d) && <Pill tone="accent">Sinov</Pill>}
      {exp && <Pill tone={exp.tone}>{exp.text}</Pill>}
    </span>
  );
}

export function StatsRow({ stats }: { stats: AdminStats | null }) {
  if (!stats) return <StatsGroupSkeleton count={5} />;
  return (
    <div className="grid admin-stats">
      <Stat label="Jami salonlar" value={String(stats.total)} icon={<Store size={18} />} tone="accent" />
      <Stat label="Faol" value={String(stats.active)} icon={<CheckCircle2 size={18} />} tone="ok" />
      <Stat label="Bloklangan" value={String(stats.blocked)} icon={<Ban size={18} />} tone="bad" />
      <Stat label="Muddati o‘tgan" value={String(stats.expired)} icon={<Clock3 size={18} />} tone="warn" />
      <Stat
        label="Disk"
        value={formatBytes(stats.storageBytesTotal)}
        sub={stats.diskFreeBytes != null ? `Bo‘sh: ${formatBytes(stats.diskFreeBytes)}` : undefined}
        icon={<HardDrive size={18} />}
        tone="muted"
      />
    </div>
  );
}

/** 4 xonali PIN maydoni + "Tasodifiy" tugmasi. */
export function PinField({ value, onChange, error, label = 'Parol (PIN)' }: { value: string; onChange: (v: string) => void; error?: string | null; label?: string }) {
  return (
    <Field label={label} required error={error} htmlFor="admin-pin" hint="4 ta raqam. Mijoz shu bilan ilovaga kiradi">
      <div className="row gap">
        <input
          id="admin-pin"
          className="input pin grow"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          placeholder="••••"
          value={value}
          aria-invalid={!!error}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
        />
        <Button type="button" variant="outline" icon={<Dices size={18} />} onClick={() => onChange(randomPin())}>
          Tasodifiy
        </Button>
      </div>
    </Field>
  );
}

export const isPin = (v: string) => /^\d{4}$/.test(v);

/** Kirish ma'lumotlari: sayt, telefon, PIN + nusxa olish / Telegram. */
export function CredentialsCard({ dealershipName, phone, pin }: { dealershipName: string; phone: string; pin: string }) {
  const { toast } = useUi();
  const [copied, setCopied] = useState(false);
  const text = credentialsText({ dealershipName, phone, pin, siteUrl: siteUrl() });

  async function copy() {
    const ok = await copyText(text);
    setCopied(ok);
    toast(ok ? 'Nusxa olindi' : 'Nusxa olib bo‘lmadi', !ok);
  }

  return (
    <div className="stack">
      <div className="admin-creds">
        <div>
          <span>Sayt</span>
          <b>{siteUrl()}</b>
        </div>
        <div>
          <span>Login (telefon)</span>
          <b>{formatPhone(phone)}</b>
        </div>
        <div>
          <span>Parol (PIN)</span>
          <b className="admin-creds-pin">{pin}</b>
        </div>
      </div>
      <Banner tone="warn">PIN keyin qayta ko‘rsatilmaydi — hozir nusxa oling yoki mijozga yuboring. Unutilsa, «Parolni tiklash» orqali yangisi beriladi.</Banner>
      <div className="admin-cred-actions">
        <Button type="button" variant={copied ? 'soft' : 'primary'} icon={<Copy size={18} />} onClick={copy}>
          {copied ? 'Nusxa olindi' : 'Nusxa olish'}
        </Button>
        <a className="btn outline" href={telegramShareHref(text)} target="_blank" rel="noopener noreferrer">
          <Send size={18} />
          <span>Telegram orqali yuborish</span>
        </a>
      </div>
    </div>
  );
}
