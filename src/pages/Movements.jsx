import { useState } from 'react';
import { Field, Head } from '../components/ui';
import { dfmt } from '../lib/utils';

export default function Movements({ data, actions, say }) {
  const [f, setF] = useState({ productId: '', type: 'entrada', qty: 1, reason: 'Pérdida', note: '' });
  const [flt, setFlt] = useState('');
  const [busy, setBusy] = useState(false);
  const prods = [...data.products].sort((a, b) => a.name.localeCompare(b.name));
  const p = data.products.find((x) => x.id === f.productId);
  const qty = Math.floor(Number(f.qty) || 0);
  const adds = f.type === 'entrada' || (f.type === 'ajuste' && f.reason === 'Corrección (sumar)');

  let err = '';
  if (!p) err = 'Elige un producto.';
  else if (qty <= 0) err = 'La cantidad debe ser mayor que cero.';
  else if (!adds && qty > p.stock) err = `No hay existencias suficientes (${p.stock}).`;

  const rows = data.movements.filter((m) => !flt || m.type === flt).slice(0, 150);

  const submit = async (e) => {
    e.preventDefault();
    if (err || busy) return;
    setBusy(true);
    try {
      const note = f.type === 'ajuste' ? f.reason + (f.note ? ': ' + f.note : '') : f.note;
      const stock = await actions.move(p, f.type, adds ? qty : -qty, note);
      say('Movimiento registrado · stock ' + stock);
      setF({ ...f, qty: 1, note: '' });
    } catch (e2) { say(e2.message); }
    setBusy(false);
  };

  return (
    <>
      <Head title="Movimientos" sub="Entradas, salidas, ajustes y ventas. Cada movimiento actualiza las existencias." />
      <div className="panel">
        <h2>Registrar movimiento</h2>
        <form className="fields" onSubmit={submit}>
          <Field label="Producto"><select id="mv-p" value={f.productId} onChange={(e) => setF({ ...f, productId: e.target.value })}><option value="">Seleccionar…</option>{prods.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.stock})</option>)}</select></Field>
          <Field label="Tipo"><select id="mv-t" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="entrada">Entrada (compra / reposición)</option><option value="salida">Salida (uso en proyecto)</option><option value="ajuste">Ajuste (pérdida, daño, corrección)</option></select></Field>
          {f.type === 'ajuste' && <Field label="Motivo"><select id="mv-r" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })}><option>Pérdida</option><option>Daño</option><option>Corrección</option><option>Corrección (sumar)</option></select></Field>}
          <Field label="Cantidad"><input id="mv-q" type="number" min="1" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field>
          <div style={{ gridColumn: '1/-1' }}><Field label="Nota"><input id="mv-n" value={f.note} placeholder="Proveedor, proyecto, observación…" onChange={(e) => setF({ ...f, note: e.target.value })} /></Field></div>
          <div className="row" style={{ gridColumn: '1/-1' }}><button className="btn primary" type="submit" disabled={!!err || busy}>Registrar</button><span className="note">{err}</span></div>
        </form>
      </div>
      <div className="panel">
        <div className="ph"><h2>Historial</h2>
          <select id="mv-f" style={{ width: 'auto' }} value={flt} onChange={(e) => setFlt(e.target.value)}><option value="">Todos</option><option value="entrada">Entradas</option><option value="salida">Salidas</option><option value="ajuste">Ajustes</option><option value="venta">Ventas</option></select>
        </div>
        {rows.length ? (
          <div className="tablewrap"><table><thead><tr><th>Fecha</th><th>Producto</th><th>Tipo</th><th className="num">Cantidad</th><th>Nota</th></tr></thead><tbody>
            {rows.map((m) => <tr key={m.id}><td className="mono">{dfmt(m.ts)}</td><td>{m.productName}</td><td><span className="pill neutral">{m.type}</span></td><td className="num" style={{ color: m.delta > 0 ? 'var(--ok)' : 'var(--bad)', fontWeight: 600 }}>{m.delta > 0 ? '+' : ''}{m.delta}</td><td className="note">{m.note}</td></tr>)}
          </tbody></table></div>
        ) : <div className="empty">Sin movimientos todavía.</div>}
      </div>
    </>
  );
}
