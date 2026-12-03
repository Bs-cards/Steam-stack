import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection, doc, limit, onSnapshot, orderBy, query, runTransaction, setDoc, deleteDoc, writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { notifyActivepieces, uploadProductImage } from './api';
import { computeStats, statusOf } from './utils';
import { seedData } from './seed';

const Ctx = createContext(null);
export const useData = () => useContext(Ctx);

const snapRows = (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));

export function DataProvider({ children }) {
  const [data, setData] = useState({ products: [], movements: [], sales: [] });
  const [ready, setReady] = useState({ products: false, movements: false, sales: false });
  const [error, setError] = useState('');

  useEffect(() => {
    const sub = (name, q) => onSnapshot(q, (snap) => {
      setData((d) => ({ ...d, [name]: snapRows(snap) }));
      setReady((r) => ({ ...r, [name]: true }));
    }, (e) => setError(e.message));
    const unsubs = [
      sub('products', query(collection(db, 'products'), orderBy('name'))),
      sub('movements', query(collection(db, 'movements'), orderBy('ts', 'desc'), limit(500))),
      sub('sales', query(collection(db, 'sales'), orderBy('ts', 'desc'), limit(500))),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const stats = useMemo(() => computeStats(data), [data]);
  const loading = !(ready.products && ready.movements && ready.sales);

  // Avisa a Activepieces cuando un producto queda en stock bajo o agotado.
  const alertLow = useCallback((items) => {
    const low = items.filter((p) => statusOf(p) !== 'ok');
    if (low.length) notifyActivepieces('stock_bajo', { productos: low.map((p) => ({ nombre: p.name, stock: p.stock, minimo: p.min })) });
  }, []);

  const actions = useMemo(() => ({
    async saveProduct(f, isNew, imageFile) {
      let image = f.image || '';
      if (imageFile) image = await uploadProductImage(imageFile);
      const now = Date.now();
      if (isNew) {
        const ref = doc(collection(db, 'products'));
        const { stock, ...rest } = f;
        await runTransaction(db, async (tx) => {
          tx.set(ref, { ...rest, image, stock, createdAt: now, updatedAt: now });
          if (stock > 0) tx.set(doc(collection(db, 'movements')), { productId: ref.id, productName: f.name, type: 'entrada', delta: stock, note: 'Existencias iniciales', ts: now });
        });
      } else {
        const { id, stock, ...rest } = f; // el stock solo cambia con movimientos
        await setDoc(doc(db, 'products', id), { ...rest, image, updatedAt: now }, { merge: true });
      }
    },
    removeProduct: (p) => deleteDoc(doc(db, 'products', p.id)),

    async move(p, type, delta, note) {
      const ref = doc(db, 'products', p.id);
      const after = await runTransaction(db, async (tx) => {
        const s = await tx.get(ref);
        if (!s.exists()) throw new Error('El producto ya no existe');
        const stock = s.data().stock + delta;
        if (stock < 0) throw new Error('Existencias insuficientes');
        tx.update(ref, { stock, updatedAt: Date.now() });
        tx.set(doc(collection(db, 'movements')), { productId: p.id, productName: p.name, type, delta, note: note || '', ts: Date.now() });
        return { ...s.data(), id: p.id, stock };
      });
      alertLow([after]);
      return after.stock;
    },

    async sell(cart, customer) {
      const ts = Date.now();
      const total = cart.reduce((a, l) => a + l.qty * l.price, 0);
      const saleRef = doc(collection(db, 'sales'));
      const updated = await runTransaction(db, async (tx) => {
        const refs = cart.map((l) => doc(db, 'products', l.productId));
        const snaps = await Promise.all(refs.map((r) => tx.get(r)));
        snaps.forEach((s, i) => {
          if (!s.exists() || s.data().stock < cart[i].qty) throw new Error('Sin existencias suficientes de ' + cart[i].name);
        });
        const out = [];
        snaps.forEach((s, i) => {
          const stock = s.data().stock - cart[i].qty;
          tx.update(refs[i], { stock, updatedAt: ts });
          tx.set(doc(collection(db, 'movements')), { productId: cart[i].productId, productName: cart[i].name, type: 'venta', delta: -cart[i].qty, note: 'Venta ' + saleRef.id.slice(0, 6), ts });
          out.push({ ...s.data(), id: refs[i].id, stock });
        });
        tx.set(saleRef, { ts, customer: customer || '', items: cart, total });
        return out;
      });
      alertLow(updated);
      return total;
    },

    async seedDemo() {
      const s = seedData();
      const items = [
        ...s.products.map((o) => ['products', o]),
        ...s.movements.map((o) => ['movements', o]),
        ...s.sales.map((o) => ['sales', o]),
      ];
      for (let i = 0; i < items.length; i += 400) {
        const batch = writeBatch(db);
        items.slice(i, i + 400).forEach(([c, { id, ...rest }]) => batch.set(doc(db, c, id), rest));
        await batch.commit();
      }
    },
  }), [alertLow]);

  return <Ctx.Provider value={{ data, stats, loading, error, actions }}>{children}</Ctx.Provider>;
}
