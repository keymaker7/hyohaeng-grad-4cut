import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function Modal({title, close, children, variant=''}: {title:string; close:()=>void; children:ReactNode; variant?:string}) {
  const ref = useRef<HTMLDialogElement>(null);
  const label = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => { dialog.close(); document.body.style.overflow = overflow; };
  }, []);
  return <dialog ref={ref} className={variant} aria-labelledby={label} onCancel={e => {e.preventDefault(); close();}}
    onClick={e => {if (e.target === e.currentTarget) close();}}>
    <div className="modal-inner">
      <header><h2 id={label}>{title}</h2><button className="icon" aria-label="닫기" onClick={close}><X/></button></header>
      {children}
    </div>
  </dialog>;
}
