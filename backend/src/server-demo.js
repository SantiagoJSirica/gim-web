// MODO DEMOSTRACIÓN: datos ficticios, sin base de datos y sin archivo .env.
// Las rutinas y entrenamientos se guardan en memoria (se borran al cerrar).
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearRouterEjercicios, crearRouterRutinas } from './rutinas/router.js';
import { crearStoreMemoria } from './rutinas/storeMemoria.js';

const app = express();
app.use(express.json());

let logueado = false; // demo de un solo usuario

const fmt = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const sumar = (d, n) => {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
};

function resumen() {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const ingresos = [];
  for (let atras = 1; atras <= 90; atras++) {
    const dow = sumar(hoy, -atras).getDay(); // 1 = lunes, 3 = miércoles, 5 = viernes
    if ([1, 3, 5].includes(dow) && atras % 6 !== 0) {
      ingresos.push({ dia: fmt(sumar(hoy, -atras)), hora: `18:${String(atras % 45).padStart(2, '0')}:00` });
    }
  }
  const pagos = [18, 48, 78, 108, 138].map((atras) => ({ fecha: fmt(sumar(hoy, -atras)), monto: '25000.00' }));

  return {
    socio: {
      nombre: 'Lucía', apellido: 'Fernández', plan: 'Mensual', precio: '25000.00',
      vence: fmt(sumar(hoy, 12)), diasRestantes: 12, estado: 'al_dia', hoy: fmt(hoy),
    },
    ingresos,
    pagos,
  };
}

function requireAuth(req, res, next) {
  if (!logueado) return res.status(401).json({ error: 'No autenticado' });
  req.idSocio = 1;
  next();
}

app.post('/api/auth/login', (req, res) => { logueado = true; res.json({ ok: true }); });
app.post('/api/auth/registro', (req, res) => { logueado = true; res.status(201).json({ ok: true }); });
app.post('/api/auth/logout', (req, res) => { logueado = false; res.json({ ok: true }); });

app.get('/api/mi/resumen', requireAuth, (req, res) => res.json(resumen()));

app.use('/api/ejercicios', crearRouterEjercicios());
app.use('/api/rutinas', crearRouterRutinas({ store: crearStoreMemoria(), requireAuth }));

const dirActual = path.dirname(fileURLToPath(import.meta.url));
app.use(express.static(path.join(dirActual, '../../frontend/dist')));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

app.listen(3000, () => {
  console.log('MODO DEMOSTRACIÓN (datos ficticios, sin base de datos) en http://localhost:3000');
});
