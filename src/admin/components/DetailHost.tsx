// Tanlangan salon yon paneli va "Yangi salon" oynasi — barcha sahifalar uchun umumiy.
import { useCallback } from 'react';
import { useDealershipsData } from '../store';
import { CreateDealershipModal } from './CreateDealershipModal';
import { DealershipModal } from './DealershipModal';

export function DetailHost({ openId, onClose }: { openId: string | null; onClose: () => void }) {
  const { items, update, extend, resetPassword, unlockLogin } = useDealershipsData();
  const d = items?.find((x) => x.id === openId) ?? null;
  if (!d) return null;
  return <DealershipModal key={d.id} d={d} onUpdate={update} onExtend={extend} onResetPassword={resetPassword} onUnlockLogin={unlockLogin} onClose={onClose} />;
}

export function CreateHost({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { create } = useDealershipsData();
  const close = useCallback(() => onClose(), [onClose]);
  return open ? <CreateDealershipModal onCreate={create} onClose={close} /> : null;
}
