import { useState } from 'react';
import { Field, Head } from '../components/ui';
import { askAIJson } from '../lib/api';
import { norm } from '../lib/utils';

export default function Projects({ data }) {
  const [level, setLevel] = useState('Principiante');
  const [topic, setTopic] = useState('Cualquiera');
  const [extra, setExtra] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');

  const match = (n) => data.products.find((p) => norm(p.name) === norm(n)) || data.products.find((p) => norm(p.name).includes(norm(n)) || norm(n).includes(norm(p.name)));

  const gen = async () => {
    setBusy(true); setErr(''); setRes(null);
    const inv = data.products.filter((p) => p.stock > 0).map((p) => `${p.name} (disponibles: ${p.stock})`).join('\n');
    const prompt = `Con SOLO estos materiales de la academia propón 3 proyectos educativos de nivel ${level}, área ${topic}. ${extra ? 'Pedido extra: ' + extra + '.' : ''}
Materiales disponibles:\n${inv}\n
Reglas: usa nombres EXACTOS de la lista en "materiales". Si el proyecto necesita algo que no está en la lista, ponlo también en "materiales" con su nombre genérico. Indica cantidades realistas. Ejemplo de idea: Arduino UNO + sensor ultrasónico + servomotor + protoboard = barrera automática de estacionamiento.
Forma del JSON: {"proyectos":[{"titulo":"","area":"electrónica|robótica|programación","descripcion":"","funcionamiento":"cómo funciona, breve","materiales":[{"nombre":"","cantidad":1}],"alternativas":["sustituciones con otros materiales disponibles"]}]}`;
    try {
      const r = await askAIJson('Eres un docente STEAM que diseña proyectos con los materiales disponibles de una academia.', prompt);
      setRes(r.proyectos || []);
    } catch (e) { setErr('No se pudo generar: ' + e.message); }
    setBusy(false);
  };

  return (
    <>
      <Head title="Generador de proyectos STEAM" sub="Ideas de electrónica, robótica y programación con los materiales que hay en inventario." />
      <div className="panel">
        <div className="fields">
          <Field label="Nivel"><select id="pj-l" value={level} onChange={(e) => setLevel(e.target.value)}><option>Principiante</option><option>Intermedio</option><option>Avanzado</option></select></Field>
          <Field label="Área"><select id="pj-t" value={topic} onChange={(e) => setTopic(e.target.value)}><option>Cualquiera</option><option>Electrónica</option><option>Robótica</option><option>Programación</option></select></Field>
          <div style={{ gridColumn: '1/-1' }}><Field label="Pedido opcional"><input id="pj-x" placeholder="Ej.: algo para feria de ciencias, con sensores" value={extra} onChange={(e) => setExtra(e.target.value)} /></Field></div>
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn primary" disabled={busy || !data.products.length} onClick={gen}>{busy ? 'Generando…' : 'Generar proyectos'}</button>
          {err && <span className="err">{err}</span>}
        </div>
      </div>
      {res && (
        <div className="grid g2">
          {res.map((p, i) => {
            const mats = (p.materiales || []).map((m) => { const pr = match(m.nombre); const need = Number(m.cantidad) || 1; return { ...m, need, pr, state: !pr ? 'falta' : pr.stock >= need ? 'ok' : 'poco' }; });
            const missing = mats.filter((m) => m.state !== 'ok');
            return (
              <div className="panel proj" key={i}>
                <div><div className="ph"><h2>{p.titulo}</h2><span className="pill neutral">{p.area}</span></div><p style={{ margin: '6px 0 0' }}>{p.descripcion}</p></div>
                <div><h3>Cómo funciona</h3><p style={{ margin: '4px 0 0' }}>{p.funcionamiento}</p></div>
                <div><h3>Materiales</h3>{mats.map((m, j) => (
                  <div className="mat" key={j}><span>{m.need}× {m.pr ? m.pr.name : m.nombre}</span>
                    <span className={'pill ' + (m.state === 'ok' ? 'ok' : m.state === 'poco' ? 'bajo' : 'agotado')}>{m.state === 'ok' ? 'Hay ' + m.pr.stock : m.state === 'poco' ? 'Solo ' + m.pr.stock : 'No está en inventario'}</span></div>
                ))}</div>
                <div><h3>Qué falta</h3>{missing.length
                  ? <ul>{missing.map((m, j) => <li key={j}>{m.pr ? `${m.need - m.pr.stock} más de ${m.pr.name}` : `${m.need}× ${m.nombre}`}</li>)}</ul>
                  : <p style={{ margin: '4px 0 0', color: 'var(--ok)' }}>Puedes construirlo hoy con lo disponible.</p>}</div>
                {(p.alternativas || []).length > 0 && <div><h3>Alternativas</h3><ul>{p.alternativas.map((a, j) => <li key={j}>{a}</li>)}</ul></div>}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
