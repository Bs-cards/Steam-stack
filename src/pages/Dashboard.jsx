import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Head, Pill } from '../components/ui';
import { fmt, statusOf, STATUS_TXT } from '../lib/utils';
import { notifyActivepieces } from '../lib/api';

const css = (v) => `var(${v})`;

export default function Dashboard({ data, st, go, say }) {
  const total = data.products.length;
  const pie = ['ok', 'bajo', 'agotado'].map((k) => ({ k, name: STATUS_TXT[k], value: st.status[k] })).filter((x) => x.value);
  const col = { ok: css('--ok'), bajo: css('--warn'), agotado: css('--bad') };
  const maxQ = Math.max(...st.top.map((x) => x.q), 1);
  const cats = Object.entries(st.byCat).sort((a, b) => b[1] - a[1]);
  const maxC = Math.max(...cats.map((c) => c[1]), 1);

  const sendAlert = async () => {
    const r = await notifyActivepieces('reposicion', { productos: st.restock.map((x) => ({ nombre: x.p.name, stock: x.p.stock, minimo: x.p.min, sugerido: x.suggest })) });
    say('Alerta enviada a Activepieces');
  };

  return (
    <>
      <Head title="Panel general" sub="Estado del inventario y de las ventas de los últimos 30 días." />
      <div className="grid g4">
        <div className="panel kpi"><div className="l">Valor del inventario</div><div className="v">{fmt(st.value)}</div><div className="s">{total} productos registrados</div></div>
        <div className="panel kpi"><div className="l">Ingresos 30 días</div><div className="v">{fmt(st.income30)}</div><div className="s">{st.sales30} ventas</div></div>
        <div className="panel kpi"><div className="l">Stock bajo</div><div className="v" style={{ color: st.status.bajo ? 'var(--warn)' : '' }}>{st.status.bajo}</div><div className="s">por debajo del mínimo</div></div>
        <div className="panel kpi"><div className="l">Agotados</div><div className="v" style={{ color: st.status.agotado ? 'var(--bad)' : '' }}>{st.status.agotado}</div><div className="s">sin existencias</div></div>
      </div>

      <div className="grid g2">
        <div className="panel">
          <div className="ph"><h2>Ingresos por día</h2><span className="note">Últimos 14 días</span></div>
          <div style={{ height: 220 }}>
            <ResponsiveContainer>
              <BarChart data={st.days} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: 'var(--muted)', fontSize: 11 }} interval={1} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: 'var(--muted)', fontSize: 11 }} tickFormatter={(v) => (v >= 1e6 ? v / 1e6 + ' M' : Math.round(v / 1e3) + ' mil')} width={52} tickLine={false} axisLine={false} />
                <Tooltip formatter={(v) => fmt(v)} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8 }} />
                <Bar dataKey="value" name="Ingresos" fill="var(--accent)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="panel">
          <h2>Disponibilidad</h2>
          <div style={{ height: 150 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={pie} dataKey="value" nameKey="name" innerRadius={42} outerRadius={64} stroke="var(--surface)">
                  {pie.map((x) => <Cell key={x.k} fill={col[x.k]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="legend">{pie.map((x) => <span key={x.k}><i style={{ background: col[x.k] }} />{x.name} {x.value}</span>)}</div>
          <h3 style={{ margin: '16px 0 10px' }}>Valor por categoría</h3>
          <div className="bars">
            {cats.map(([c, v]) => <div className="hb" key={c}><span>{c}</span><span className="t"><i style={{ width: (v / maxC * 100) + '%', background: 'var(--blue)' }} /></span><span className="mono">{fmt(v)}</span></div>)}
          </div>
        </div>
      </div>

      <div className="grid g2">
        <div className="panel">
          <div className="ph"><h2>Más vendidos</h2><span className="note">Unidades, 30 días</span></div>
          {st.top.length ? (
            <div className="bars">{st.top.slice(0, 7).map((x) => <div className="hb" key={x.p.id}><span title={x.p.name}>{x.p.name}</span><span className="t"><i style={{ width: (x.q / maxQ * 100) + '%' }} /></span><span className="mono">{x.q} u</span></div>)}</div>
          ) : <div className="empty">Aún no hay ventas registradas.</div>}
        </div>
        <div className="panel">
          <div className="ph"><h2>Reposición recomendada</h2>
            {st.restock.length > 0 && <button className="btn sm" onClick={sendAlert}>Enviar alerta (Activepieces)</button>}
          </div>
          {st.restock.length ? (
            <>
              <div className="tablewrap"><table><thead><tr><th>Producto</th><th className="num">Stock</th><th className="num">Días de stock</th><th className="num">Pedir</th></tr></thead><tbody>
                {st.restock.slice(0, 8).map((x) => <tr key={x.p.id}><td>{x.p.name}</td><td className="num"><span className={'pill ' + statusOf(x.p)}>{x.p.stock}</span></td><td className="num">{x.cover === Infinity ? '—' : Math.floor(x.cover)}</td><td className="num"><b>{x.suggest}</b></td></tr>)}
              </tbody></table></div>
              <p className="note" style={{ marginBottom: 0 }}>Cantidad = consumo de 30 días + mínimo − stock actual. <a href="#ia" onClick={() => go('ia')} style={{ color: 'var(--accent)' }}>Preguntar a la IA</a></p>
            </>
          ) : <div className="empty">Todo el inventario tiene cobertura suficiente.</div>}
        </div>
      </div>
    </>
  );
}
