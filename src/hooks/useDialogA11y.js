import { useEffect, useRef } from 'react';

// Dialogs that are open right now, in the order they opened. Only the last one
// answers the keyboard, so Escape in a confirm dialog that sits on top of a form
// closes the confirm dialog and leaves the form open.
const openDialogs = [];

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const focusableIn = (node) =>
  Array.from(node.querySelectorAll(FOCUSABLE)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement
  );

// A Radix select, dropdown or popover that is open inside the dialog closes
// itself on Escape; the dialog must wait for the next press.
const popupIsOpen = () => Boolean(document.querySelector('[data-radix-popper-content-wrapper]'));

/**
 * Keyboard behaviour shared by every modal: Escape closes it, Tab stays inside
 * it, and focus goes back to the control that opened it.
 *
 * Attach the returned ref to the dialog panel (not the backdrop), together with
 * role="dialog", aria-modal="true" and tabIndex={-1}.
 *
 * @param {object} options
 * @param {boolean} [options.isOpen=true] Whether the dialog is shown.
 * @param {() => void} options.onClose The same handler as the dialog's close button.
 * @param {boolean} [options.disabled=false] Ignore Escape, e.g. while saving.
 */
export function useDialogA11y({ isOpen = true, onClose, disabled = false }) {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const disabledRef = useRef(disabled);

  useEffect(() => {
    onCloseRef.current = onClose;
    disabledRef.current = disabled;
  });

  useEffect(() => {
    if (!isOpen) return undefined;

    const token = {};
    openDialogs.push(token);
    const opener = document.activeElement;

    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) {
      panel.focus({ preventScroll: true });
    }

    const handleKeyDown = (event) => {
      if (openDialogs[openDialogs.length - 1] !== token) return;
      const node = panelRef.current;

      if (event.key === 'Escape') {
        if (event.defaultPrevented || disabledRef.current || popupIsOpen()) return;
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }

      if (event.key === 'Tab' && node) {
        const items = focusableIn(node);
        if (items.length === 0) {
          event.preventDefault();
          node.focus({ preventScroll: true });
          return;
        }
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || active === node || !node.contains(active))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (active === last || !node.contains(active))) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const index = openDialogs.indexOf(token);
      if (index !== -1) openDialogs.splice(index, 1);
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  return panelRef;
}
