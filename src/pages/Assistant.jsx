import { useEffect, useRef, useState } from 'react';
import { Head } from '../components/ui';
import { askAI } from '../lib/api';
import { inventoryContext } from '../lib/utils';

const IDEAS = [
  '¿Qué componentes están por agotarse?',
  '¿Qué debo reponer esta semana y cuántas unidades?',
  '¿Cuáles son los 3 productos más vendidos?',
  '¿Cuántos Arduino UNO quedan?',
  '¿Qué categoría concentra más valor en inventario?',
];

export default function Assistant({ data, st }) {
  const [msgs, setMsgs] = useState([{ role: 'assistant', content: 'Hola, soy el asistente de STEAM STACK. Pregúntame por existencias, reposición o ventas.' }]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const box = useRef(null);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [msgs]);

  const ask = async (text) => {
    text = (text || q).trim();
    if (!text || busy) return;
    setQ(''); setBusy(true);
    const hist = [...msgs, { role: 'user', content: text }];
    setMsgs(hist);
    const system = 'Eres el asistente de inventario de una academia STEAM. Responde en español, breve y concreto, usando SOLO los datos del inventario. Si algo no está en los datos, dilo.\n\n' + inventoryContext(data, st);
    try {
      const reply = await askAI(system, hist.slice(1));
      setMsgs([...hist, { role: 'assistant', content: reply }]);
    } catch (e) {
      setMsgs([...hist, { role: 'assistant', content: 'No pude responder: ' + e.message }]);
    }
    setBusy(false);
  };

  return (
    <>
      <Head title="Asistente de IA" sub="Consulta el inventario en lenguaje natural." />
      <div className="panel">
        <div className="chat" ref={box} aria-live="polite">
          {msgs.map((m, i) => <div key={i} className={'msg ' + (m.role === 'user' ? 'user' : 'ai')}>{m.content}</div>)}
          {busy && <div className="msg ai">Pensando…</div>}
        </div>
        <div className="chips" style={{ margin: '12px 0' }}>{IDEAS.map((i) => <button key={i} className="chip" disabled={busy} onClick={() => ask(i)}>{i}</button>)}</div>
        <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); ask(); }}>
          <input id="ai-q" placeholder="Escribe tu pregunta…" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn primary" type="submit" disabled={busy || !q.trim()}>Enviar</button>
        </form>
      </div>
    </>
  );
}
