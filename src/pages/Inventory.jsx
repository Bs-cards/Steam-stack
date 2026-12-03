import { useMemo, useState } from 'react';
import { Field, Head, Modal, Pill, Thumb } from '../components/ui';
import { CATS, fmt } from '../lib/utils';

function ProductForm({ initial, cats, onSave, onClose }) {
  const [f, setF] = useState(initial || { name: '', category: cats[0], desc: '', price: 0, cost: 0, stock: 0, min: 5, image: '' });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(initial?.image || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ok = f.name.trim() && Number(f.price) >= 0;

  const submit = async (e) => {
    e.preventDefault();
    if (!ok) return;
    setBusy(true); setErr('');
    try {
      await onSave({
        ...f, name: f.name.trim(), price: Number(f.price) || 0, cost: Number(f.cost) || 0,
        stock: Math.max(0, Math.floor(Number(f.stock) || 0)), min: Math.max(0, Math.floor(Number(f.min) || 0)),
      }, file);
    } catch (e2) { setErr(e2.message); setBusy(false); }
  };

  return (
    <Modal title={initial ? 'Editar producto' : 'Nuevo producto'} onClose={onClose}>
      <form className="fields" onSubmit={submit}>
        <div style={{ gridColumn: '1/-1' }}><Field label="Nombre"><input id="pf-name" value={f.name} onChange={set('name')} required /></Field></div>
        <Field label="Categoría"><input id="pf-cat" list="catlist" value={f.category} onChange={set('category')} /><datalist id="catlist">{cats.map((c) => <option key={c} value={c} />)}</datalist></Field>
        <Field label="Precio de venta (COP)"><input id="pf-price" type="number" min="0" value={f.price} onChange={set('price')} /></Field>
        <Field label="Costo (COP)"><input id="pf-cost" type="number" min="0" value={f.cost} onChange={set('cost')} /></Field>
        <Field label={initial ? 'Existencias (cámbialas en Movimientos)' : 'Existencias iniciales'}><input id="pf-stock" type="number" min="0" value={f.stock} onChange={set('stock')} disabled={!!initial} /></Field>
        <Field label="Stock mínimo"><input id="pf-min" type="number" min="0" value={f.min} onChange={set('min')} /></Field>
        <div style={{ gridColumn: '1/-1' }}><Field label="Descripción"><textarea id="pf-desc" rows="2" value={f.desc} onChange={set('desc')} /></Field></div>
        <div style={{ gridColumn: '1/-1' }} className="row">
          <Thumb p={{ ...f, image: preview }} />
          <Field label="Imagen (se sube a AWS S3)"><input id="pf-img" type="file" accept="image/*" onChange={(e) => { const x = e.target.files[0]; if (x) { setFile(x); setPreview(URL.createObjectURL(x)); } }} /></Field>
        </div>
        {err && <div className="err" style={{ gridColumn: '1/-1' }} role="alert">{err}</div>}
        <div style={{ gridColumn: '1/-1' }} className="row">
          <button className="btn primary" type="submit" disabled={!ok || busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
          <button className="btn" type="button" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Inventory({ data, st, actions, say, isAdmin }) {
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [stf, setStf] = useState('');
  const [edit, setEdit] = useState(null), [armed, setArmed] = useState(null);
  const cats = useMemo(() => [...new Set([...CATS, ...data.products.map((p) => p.category)])], [data.products]);
  const rows = data.products
    .filter((p) => (!q || ((p.name || '') + (p.desc || '')).toLowerCase().includes(q.toLowerCase())) && (!cat || p.category === cat))
    .filter((p) => !stf || (stf === 'agotado' ? p.stock <= 0 : stf === 'bajo' ? p.stock > 0 && p.stock <= p.min : p.stock > p.min));

  const remove = async (p) => {
    if (armed !== p.id) { setArmed(p.id); setTimeout(() => setArmed((a) => (a === p.id ? null : a)), 3000); return; }
    try { await actions.removeProduct(p); say('Producto eliminado (el historial se conserva)'); } catch (e) { say('No tienes permiso para eliminar'); }
    setArmed(null);
  };

  return (
    <>
      <Head title="Inventario" sub={`${data.products.length} productos · ${fmt(st.value)} en existencias`}>
        <button className="btn primary" onClick={() => setEdit('new')}>Nuevo producto</button>
      </Head>
      <div className="panel">
        <div className="fields" style={{ marginBottom: 12 }}>
          <Field label="Buscar"><input id="inv-q" placeholder="Nombre o descripción" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
          <Field label="Categoría"><select id="inv-cat" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Todas</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Estado"><select id="inv-st" value={stf} onChange={(e) => setStf(e.target.value)}><option value="">Todos</option><option value="ok">Disponibles</option><option value="bajo">Stock bajo</option><option value="agotado">Agotados</option></select></Field>
        </div>
        {rows.length ? (
          <div className="tablewrap"><table><thead><tr><th>Producto</th><th>Categoría</th><th className="num">Stock</th><th className="num">Mín.</th><th className="num">Precio</th><th>Estado</th><th /></tr></thead><tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td><div className="pname"><Thumb p={p} /><div><b>{p.name}</b><small>{p.desc}</small></div></div></td>
                <td>{p.category}</td><td className="num"><b>{p.stock}</b></td><td className="num">{p.min}</td><td className="num">{fmt(p.price)}</td><td><Pill p={p} /></td>
                <td><div className="row" style={{ flexWrap: 'nowrap' }}>
                  <button className="btn sm" onClick={() => setEdit(p)}>Editar</button>
                  {isAdmin && <button className={'btn sm danger' + (armed === p.id ? ' armed' : '')} onClick={() => remove(p)}>{armed === p.id ? 'Confirmar' : 'Eliminar'}</button>}
                </div></td>
              </tr>
            ))}
          </tbody></table></div>
        ) : <div className="empty">{data.products.length ? 'Ningún producto coincide con los filtros.' : 'Todavía no hay productos. Crea el primero o carga datos de ejemplo desde el menú lateral.'}</div>}
      </div>
      {edit && <ProductForm initial={edit === 'new' ? null : edit} cats={cats} onClose={() => setEdit(null)}
        onSave={async (f, file) => { await actions.saveProduct(f, edit === 'new', file); say(edit === 'new' ? 'Producto creado' : 'Cambios guardados'); setEdit(null); }} />}
    </>
  );
}
