import { useState } from 'react';
import { Field, Head } from '../components/ui';
import { dfmt, fmt } from '../lib/utils';

export default function Sales({ data, st, actions, say }) {
  const [cart, setCart] = useState([]);
  const [sel, setSel] = useState('');
  const [cq, setCq] = useState(1);
  const [cust, setCust] = useState('');
  const [busy, setBusy] = useState(false);

  const prods = data.products.filter((p) => p.stock > 0).sort((a, b) => a.name.localeCompare(b.name));
  const stockOf = (id) => (data.products.find((p) => p.id === id) || { stock: 0 }).stock;
  const total = cart.reduce((a, l) => a + l.qty * l.price, 0);
  const bad = cart.some((l) => l.qty < 1 || l.qty > stockOf(l.productId));
  const best = st.top.slice(0, 3);

  const add = () => {
    const p = data.products.find((x) => x.id === sel);
    if (!p) return;
    const q = Math.max(1, Math.floor(Number(cq) || 1));
    setCart((c) => {
      const ex = c.find((l) => l.productId === p.id);
      const nq = Math.min(p.stock, (ex ? ex.qty : 0) + q);
      return ex ? c.map((l) => (l.productId === p.id ? { ...l, qty: nq } : l)) : [...c, { productId: p.id, name: p.name, qty: nq, price: p.price }];
    });
    setSel(''); setCq(1);
  };

  const confirm = async () => {
    setBusy(true);
    try { const t = await actions.sell(cart, cust); say('Venta registrada · ' + fmt(t)); setCart([]); setCust(''); }
    catch (e) { say(e.message); }
    setBusy(false);
  };

  return (
    <>
      <Head title="Ventas" sub="Registra una venta con uno o varios productos. El inventario se descuenta automáticamente." />
      <div className="grid g2">
        <div className="panel">
          <h2>Nueva venta</h2>
          <div className="row" style={{ alignItems: 'flex-end', flexWrap: 'nowrap' }}>
            <div style={{ flex: 1, minWidth: 0 }}><Field label="Producto"><select id="sl-p" value={sel} onChange={(e) => setSel(e.target.value)}><option value="">Seleccionar…</option>{prods.map((p) => <option key={p.id} value={p.id}>{p.name} · {fmt(p.price)} · {p.stock} disp.</option>)}</select></Field></div>
            <div style={{ width: 70 }}><Field label="Cant."><input id="sl-q" type="number" min="1" value={cq} onChange={(e) => setCq(e.target.value)} /></Field></div>
            <button className="btn" onClick={add} disabled={!sel}>Agregar</button>
          </div>
          <div style={{ margin: '12px 0' }}>
            {cart.length ? cart.map((l) => (
              <div className="cartline" key={l.productId}>
                <span>{l.name}</span>
                <input aria-label="Cantidad" type="number" min="1" max={stockOf(l.productId)} value={l.qty} onChange={(e) => setCart((c) => c.map((x) => (x.productId === l.productId ? { ...x, qty: Math.floor(Number(e.target.value) || 0) } : x)))} />
                <span className="sub mono" style={{ textAlign: 'right' }}>{fmt(l.qty * l.price)}</span>
                <button className="btn sm" aria-label="Quitar" onClick={() => setCart((c) => c.filter((x) => x.productId !== l.productId))}>×</button>
              </div>
            )) : <div className="empty">Agrega productos a la venta.</div>}
          </div>
          <Field label="Cliente (opcional)"><input id="sl-c" value={cust} onChange={(e) => setCust(e.target.value)} /></Field>
          <div className="ph" style={{ marginTop: 14 }}>
            <div><span className="note">Total</span><div style={{ font: '600 24px var(--f-display)' }}>{fmt(total)}</div></div>
            <button className="btn primary" disabled={!cart.length || bad || busy} onClick={confirm}>Registrar venta</button>
          </div>
          {bad && <p className="note">Alguna cantidad supera las existencias.</p>}
        </div>
        <div className="panel">
          <h2>Productos más vendidos</h2>
          {best.length ? <div className="bars">{best.map((x, i) => <div className="hb" key={x.p.id}><span>{i + 1}. {x.p.name}</span><span className="t"><i style={{ width: (x.q / best[0].q * 100) + '%' }} /></span><span className="mono">{x.q} u · {fmt(x.r)}</span></div>)}</div> : <div className="empty">Sin ventas en los últimos 30 días.</div>}
          <p className="note">Ingresos 30 días: <b>{fmt(st.income30)}</b> en {st.sales30} ventas.</p>
        </div>
      </div>
      <div className="panel">
        <h2>Historial de ventas</h2>
        {data.sales.length ? (
          <div className="tablewrap"><table><thead><tr><th>Fecha</th><th>Cliente</th><th>Productos</th><th className="num">Total</th></tr></thead><tbody>
            {data.sales.slice(0, 50).map((s) => <tr key={s.id}><td className="mono">{dfmt(s.ts)}</td><td>{s.customer || '—'}</td><td>{s.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</td><td className="num"><b>{fmt(s.total)}</b></td></tr>)}
          </tbody></table></div>
        ) : <div className="empty">Aún no hay ventas.</div>}
      </div>
    </>
  );
}
