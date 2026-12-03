# STEAM STACK

Plataforma web de inventario para la academia: productos, movimientos, ventas, panel de estadísticas, asistente de IA y generador de proyectos STEAM.

| Requisito del documento | Dónde está |
|---|---|
| React (interfaz) | `src/` (Vite + React 18, gráficos con Recharts) |
| Firebase Authentication | `src/pages/Login.jsx`, `src/lib/AuthProvider.jsx` (correo/contraseña y Google) |
| Cloud Firestore | `src/lib/DataProvider.jsx` (tiempo real y transacciones), `firestore.rules` |
| AWS S3 (imágenes) | `worker/index.js` firma una URL (SigV4) y el navegador sube la imagen directo |
| Cloudflare (despliegue) | `wrangler.toml`: un Worker sirve la app compilada y la API `/api/*` |
| Activepieces | `/api/notify` envía a tu webhook cuando un producto queda en stock bajo o agotado |
| APIs de IA | `/api/ai` (Worker) → asistente (`Assistant.jsx`) y generador (`Projects.jsx`) |

## 1. Firebase
1. Crea un proyecto en https://console.firebase.google.com.
2. Authentication → Método de acceso: activa **Correo/contraseña** y **Google**.
3. Firestore Database → crear base de datos.
4. Configuración del proyecto → Tus apps → Web: copia los valores a `.env` (ver `.env.example`).
5. Publica las reglas: `npx firebase login && npx firebase use <tu-proyecto> && npm run rules`.
6. El primer usuario que entre queda como `staff`. Para ser administrador (puede eliminar productos), en Firestore abre `users/<tu uid>` y cambia `role` a `admin`.

## 2. AWS S3
1. Crea un bucket (por defecto `steam-stack-imagenes`, región `us-east-1`; ajusta `wrangler.toml`).
2. Lectura pública solo de `productos/*`. Política del bucket:
```json
{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":"*","Action":"s3:GetObject","Resource":"arn:aws:s3:::steam-stack-imagenes/productos/*"}]}
```
   (desactiva "Bloquear acceso público" solo para políticas de bucket).
3. CORS del bucket:
```json
[{"AllowedOrigins":["https://TU-DOMINIO","http://localhost:5173"],"AllowedMethods":["PUT"],"AllowedHeaders":["*"],"MaxAgeSeconds":3000}]
```
4. Crea un usuario IAM con permiso únicamente `s3:PutObject` sobre `arn:aws:s3:::steam-stack-imagenes/productos/*` y genera su clave de acceso.

## 3. Claves de IA y Activepieces
- IA: crea una clave en https://console.anthropic.com (el Worker llama a la API; la clave nunca llega al navegador). El modelo se cambia con `AI_MODEL` en `wrangler.toml`.
- Activepieces: crea un flujo con el disparador **Catch Webhook**, copia su URL y añade pasos de correo o WhatsApp. El Worker envía:
```json
{"source":"steam-stack","at":"…","event":"stock_bajo","productos":[{"nombre":"…","stock":2,"minimo":5}]}
```
  Eventos: `stock_bajo` (automático tras una venta o movimiento) y `reposicion` (botón del panel).

## 4. Desarrollo local
```bash
npm install
cp .env.example .env            # completa Firebase
cp .dev.vars.example .dev.vars  # completa secretos del Worker
npm run dev:api                 # terminal 1: Worker en :8787
npm run dev                     # terminal 2: app en :5173 (proxy a /api)
```
En el menú lateral, "Cargar datos de ejemplo" crea 18 productos y 30 días de ventas.

## 5. Despliegue en Cloudflare
```bash
npx wrangler login
npx wrangler secret put FIREBASE_PROJECT_ID
npx wrangler secret put AWS_ACCESS_KEY_ID
npx wrangler secret put AWS_SECRET_ACCESS_KEY
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put ACTIVEPIECES_WEBHOOK_URL
npm run deploy                  # compila (los VITE_* se leen de .env) y publica
```
Después añade el dominio de Cloudflare a Firebase → Authentication → Dominios autorizados.

## Notas de diseño
- Stock y movimientos se actualizan en una **transacción de Firestore**: no hay ventas con stock negativo ni historial sin descontar.
- El historial (`movements`, `sales`) es de solo anexar según las reglas.
- Las llamadas `/api/*` exigen un ID token de Firebase, verificado en el Worker.
# Steam-stack
