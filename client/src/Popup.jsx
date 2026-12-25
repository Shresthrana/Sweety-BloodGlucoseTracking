import { useEffect, useRef } from 'react';

export default function Popup({ popup, onClose }) {
  const confirmButton = useRef(null);

  useEffect(() => {
    if (!popup) return undefined;

    const previousFocus = document.activeElement;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    confirmButton.current?.focus();

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [popup, onClose]);

  if (!popup) return null;

  function confirm() {
    const action = popup.onConfirm;
    onClose();
    action?.();
  }

  return (
    <div className="popup-backdrop">
      <section
        className="popup-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="popup-title"
        aria-describedby="popup-message"
      >
        <h2 id="popup-title">{popup.title}</h2>
        <p id="popup-message">{popup.message}</p>
        <div className="popup-actions">
          {popup.cancelLabel && (
            <button type="button" onClick={onClose}>{popup.cancelLabel}</button>
          )}
          <button ref={confirmButton} className="primary" type="button" onClick={confirm}>
            {popup.confirmLabel || 'OK'}
          </button>
        </div>
      </section>
    </div>
  );
}
