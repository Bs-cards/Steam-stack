import { collection, getDocs, query, where } from 'firebase/firestore';
import { auth, db } from './firebase';

async function call(path, body) {
  const token = await auth.currentUser?.getIdToken();
  const r = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Error ' + r.status);
  return data;
}

// Reduce la imagen en el navegador y la sube directo a S3 con una URL prefirmada.
export async function uploadProductImage(file) {
  const blob = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 900 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo procesar la imagen'))), 'image/jpeg', 0.82);
    };
    img.onerror = () => reject(new Error('Archivo de imagen no válido'));
    img.src = URL.createObjectURL(file);
  });
  const { uploadUrl, publicUrl } = await call('upload-url', { contentType: 'image/jpeg' });
  const put = await fetch(uploadUrl, { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: blob });
  if (!put.ok) throw new Error('S3 rechazó la subida (revisa CORS del bucket)');
  return publicUrl;
}

export const askAI = (system, messages, maxTokens) => call('ai', { system, messages, maxTokens }).then((d) => d.text);

export async function askAIJson(system, prompt) {
  const text = await askAI(system + '\nResponde únicamente con JSON válido, sin texto adicional ni bloques de código.', [{ role: 'user', content: prompt }], 3500);
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('La IA no devolvió JSON');
  return JSON.parse(m[0]);
}

// Activepieces: se ejecuta sin bloquear la operación principal.
// Correos de los usuarios con rol admin (Firestore: users/{uid}.role == 'admin').
async function adminEmails() {
  const snap = await getDocs(query(collection(db, 'users'), where('role', '==', 'admin')));
  return [...new Set(snap.docs.map((d) => d.data().email).filter(Boolean))];
}

// Activepieces: el aviso incluye los correos de los administradores como destinatarios.
// Se ejecuta sin bloquear la operación principal.
export async function notifyActivepieces(event, payload) {
  try {
    const emails = await adminEmails();
    await call('notify', { event, adminEmails: emails, adminEmailsTexto: emails.join(','), ...payload });
  } catch (e) { /* un fallo en el aviso no debe frenar la venta */ }
}