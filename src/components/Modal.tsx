import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

// 브라우저 뒤로 가기를 누르면 현재 단계보다 열린 창을 먼저 닫는다.
let dismiss: (() => void) | undefined;
export function dismissModal() {
  if (!dismiss) return false;
  dismiss();
  return true;
}

export function Modal({title, close, children, variant=''}: {title:string; close:()=>void; children:ReactNode; variant?:string}) {
  const native = typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function';
  const ref = useRef<HTMLDialogElement>(null);
  const fallback = useRef<HTMLDivElement>(null);
  const onClose = useRef(close);
  onClose.current = close;
  const label = useId();

  useEffect(() => {
    const dialog = ref.current;
    const panel = fallback.current;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dismiss = () => onClose.current();
    if (dialog) dialog.showModal();
    else panel?.focus();
    function keydown(e: KeyboardEvent) {
      if (!panel) return;
      if (e.key === 'Escape') { e.preventDefault(); onClose.current(); }
      if (e.key !== 'Tab') return;
      const items = panel.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, [tabindex="0"]');
      const first = items[0], last = items[items.length-1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        e.preventDefault(); last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first?.focus();
      }
    }
    document.addEventListener('keydown', keydown);
    return () => {
      dismiss = undefined;
      document.removeEventListener('keydown', keydown);
      dialog?.close();
      document.body.style.overflow = overflow;
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({preventScroll:true});
    };
  }, []);

  const content = <div className="modal-inner">
    <header><h2 id={label}>{title}</h2><button className="icon" aria-label="닫기" onClick={close}><X/></button></header>
    {children}
  </div>;
  return createPortal(native ?
    <dialog ref={ref} className={variant} aria-labelledby={label} onCancel={e => {e.preventDefault(); close();}}
      onClick={e => {if (e.target === e.currentTarget) close();}}>{content}</dialog> :
    <div className="modal-shade" onClick={e => {if (e.target === e.currentTarget) close();}}>
      <div ref={fallback} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={label}
        className={'modal-fallback ' + variant}>{content}</div>
    </div>, document.body);
}
