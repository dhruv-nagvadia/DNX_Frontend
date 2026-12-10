import { useEffect } from 'react';

/**
 * Phones: when a text field gains focus, scroll it to the middle of the visible
 * area once the on-screen keyboard has finished opening, so it never sits
 * behind the keyboard. (The browser usually does this itself for plain pages;
 * this also covers fields inside scrolling dialogs and sticky layouts.)
 * Also re-centres when the visual viewport shrinks while a field is focused.
 */
export function useKeyboardAvoid(): void {
  useEffect(() => {
    // Only touch-first, narrow screens — desktops don't have an on-screen keyboard.
    const phone = window.matchMedia('(max-width: 900px) and (pointer: coarse)');
    let timer: number | undefined;

    const isField = (el: Element | null): el is HTMLElement =>
      !!el &&
      (el.tagName === 'TEXTAREA' ||
        el.tagName === 'SELECT' ||
        (el.tagName === 'INPUT' &&
          !/^(checkbox|radio|button|submit|range|file|color)$/.test((el as HTMLInputElement).type)));

    const reveal = () => {
      const el = document.activeElement;
      if (isField(el)) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    const schedule = () => {
      if (!phone.matches) return;
      window.clearTimeout(timer);
      // Wait for the keyboard animation (~250ms) before measuring.
      timer = window.setTimeout(reveal, 320);
    };

    const onFocusIn = (e: FocusEvent) => isField(e.target as Element) && schedule();
    const vv = window.visualViewport;
    document.addEventListener('focusin', onFocusIn);
    vv?.addEventListener('resize', schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('focusin', onFocusIn);
      vv?.removeEventListener('resize', schedule);
    };
  }, []);
}
