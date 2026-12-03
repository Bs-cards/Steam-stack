import { useEffect } from 'react';
import { initials, statusOf, STATUS_TXT } from '../lib/utils';

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const f = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label={title}>
        <div className="ph"><h2>{title}</h2><button className="btn sm" onClick={onClose}>Cerrar</button></div>
        {children}
      </div>
    </div>
  );
}
export const Thumb = ({ p }) => (p.image ? <img className="thumb" src={p.image} alt="" /> : <span className="thumb">{initials(p.name || '?')}</span>);
export const Pill = ({ p }) => { const s = statusOf(p); return <span className={'pill ' + s}>{STATUS_TXT[s]}</span>; };
export const Head = ({ title, sub, children }) => (
  <div className="head"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div><div className="row">{children}</div></div>
);
export const Field = ({ label, children }) => <label>{label}{children}</label>;
