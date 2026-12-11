// To'liq ekran (Fullscreen API) yordamchilari: brauzer qo'llasa ishlaydi, aks holda tugma yashiriladi.
import { useCallback, useEffect, useState } from 'react';

type FsDoc = Pick<Document, 'fullscreenElement' | 'exitFullscreen' | 'documentElement'> & { fullscreenEnabled?: boolean };

export const fullscreenSupported = (doc: FsDoc | undefined = typeof document !== 'undefined' ? document : undefined): boolean =>
  !!doc && typeof doc.documentElement?.requestFullscreen === 'function' && doc.fullscreenEnabled !== false;

export const isFullscreen = (doc: Pick<Document, 'fullscreenElement'> | undefined = typeof document !== 'undefined' ? document : undefined): boolean => !!doc?.fullscreenElement;

/** Rejimni almashtiradi; yangi holatni qaytaradi (true — to'liq ekranga o'tdi). */
export async function toggleFullscreen(doc: FsDoc = document): Promise<boolean> {
  if (doc.fullscreenElement) {
    await doc.exitFullscreen();
    return false;
  }
  await doc.documentElement.requestFullscreen();
  return true;
}

/** Holat Esc yoki brauzer orqali o'zgarganda ham yangilanadi (`fullscreenchange`). */
export function useFullscreen() {
  const [active, setActive] = useState(() => isFullscreen());
  const supported = fullscreenSupported();
  useEffect(() => {
    const on = () => setActive(isFullscreen());
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const toggle = useCallback(() => {
    toggleFullscreen().catch(() => undefined);
  }, []);
  return { supported, active, toggle };
}
