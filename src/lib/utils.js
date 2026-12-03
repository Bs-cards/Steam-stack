export const DAY = 86400000;
export const fmt = (n) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n || 0);
export const dfmt = (ts) => new Date(ts).toLocaleString('es-CO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
export const initials = (s) => s.split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase();
export const statusOf = (p) => (p.stock <= 0 ? 'agotado' : p.stock <= p.min ? 'bajo' : 'ok');
export const STATUS_TXT = { ok: 'Disponible', bajo: 'Stock bajo', agotado: 'Agotado' };
export const CATS = ['Microcontroladores', 'Sensores', 'Actuadores', 'Pasivos y LEDs', 'Prototipado', 'Energía', 'Pantallas', 'Herramientas'];
export const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

export function computeStats(data) {
  const now = Date.now(), since = now - 30 * DAY;
  const sold = {}, rev = {};
  data.sales.forEach((s) => { if (s.ts >= since) s.items.forEach((i) => { sold[i.productId] = (sold[i.productId] || 0) + i.qty; rev[i.productId] = (rev[i.productId] || 0) + i.qty * i.price; }); });
  const days = [];
  for (let d = 13; d >= 0; d--) { const st = new Date(now - d * DAY); st.setHours(0, 0, 0, 0); days.push({ start: st.getTime(), label: st.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' }), value: 0 }); }
  data.sales.forEach((s) => { const x = days.find((k) => s.ts >= k.start && s.ts < k.start + DAY); if (x) x.value += s.total; });
  const status = { ok: 0, bajo: 0, agotado: 0 };
  data.products.forEach((p) => status[statusOf(p)]++);
  const value = data.products.reduce((a, p) => a + p.stock * (p.cost || p.price), 0);
  const sales30 = data.sales.filter((s) => s.ts >= since);
  const income30 = sales30.reduce((a, s) => a + s.total, 0);
  const top = data.products.map((p) => ({ p, q: sold[p.id] || 0, r: rev[p.id] || 0 })).filter((x) => x.q > 0).sort((a, b) => b.q - a.q);
  const restock = data.products.map((p) => {
    const daily = (sold[p.id] || 0) / 30, cover = daily > 0 ? p.stock / daily : Infinity;
    const need = statusOf(p) !== 'ok' || cover < 14;
    return { p, daily, cover, need, suggest: Math.max(0, Math.ceil(daily * 30 + p.min - p.stock)), sold: sold[p.id] || 0 };
  }).filter((x) => x.need && x.suggest > 0)
    .sort((a, b) => (statusOf(b.p) === 'agotado') - (statusOf(a.p) === 'agotado') || a.cover - b.cover);
  const byCat = {};
  data.products.forEach((p) => { byCat[p.category] = (byCat[p.category] || 0) + p.stock * (p.cost || p.price); });
  return { sold, rev, days, status, value, income30, sales30: sales30.length, top, restock, byCat };
}

export function inventoryContext(data, st) {
  const lines = data.products.map((p) => `- ${p.name} | ${p.category} | stock ${p.stock} | mínimo ${p.min} | precio ${p.price} COP | vendidas 30d: ${st.sold[p.id] || 0}`).join('\n');
  return `INVENTARIO DE LA ACADEMIA (hoy ${new Date().toLocaleDateString('es-CO')}):\n${lines}\nIngresos 30 días: ${Math.round(st.income30)} COP en ${st.sales30} ventas.`;
}
