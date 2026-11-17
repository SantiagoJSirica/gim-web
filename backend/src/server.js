import express from 'express';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';
import { router as authRouter, requireAuth } from './auth.js';
import { crearRouterEjercicios, crearRouterRutinas } from './rutinas/router.js';
import { crearStoreDB } from './rutinas/storeDB.js';

const app = express();
app.set('trust proxy', 1);
app.use(express.json());
app.use(cookieParser());

app.get('/api/health', async (req, res) => {
  const [filas] = await pool.query('SELECT NOW() AS horaServidor');
  res.json({ estado: 'ok', baseDeDatos: 'conectada', horaServidor: filas[0].horaServidor });
});

app.get('/api/planes', async (req, res) => {
  const [planes] = await pool.query(
    'SELECT IdPlan, Nombre, Precio, DuracionDias FROM Planes ORDER BY Nombre'
  );
  res.json(planes);
});

// Registro, login y logout, con límite de intentos por IP
app.use(
  '/api/auth',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Demasiados intentos. Probá de nuevo en unos minutos.' },
  }),
  authRouter
);

// Biblioteca de ejercicios y rutinas
app.use('/api/ejercicios', crearRouterEjercicios());
app.use('/api/rutinas', crearRouterRutinas({ store: crearStoreDB(pool), requireAuth }));

// Resumen del socio logueado (el id sale de la sesión, nunca de la URL)
app.get('/api/mi/resumen', requireAuth, async (req, res) => {
  // "Hoy" en Argentina (UTC-3), sin depender de la zona horaria del servidor
  const HOY = 'DATE(DATE_SUB(UTC_TIMESTAMP(), INTERVAL 3 HOUR))';

  const [socios] = await pool.query(
    `SELECT s.Nombre, s.Apellido, s.FechaVencimiento,
            p.Nombre AS Plan, p.Precio,
            ${HOY} AS Hoy,
            DATEDIFF(s.FechaVencimiento, ${HOY}) AS DiasRestantes
     FROM Socios s JOIN Planes p ON p.IdPlan = s.IdPlan
     WHERE s.IdSocio = ?`,
    [req.idSocio]
  );
  if (socios.length === 0) {
    return res.status(404).json({ error: 'Socio no encontrado' });
  }
  const s = socios[0];

  const [ingresos] = await pool.query(
    `SELECT DATE(FechaHora) AS dia, MIN(TIME(FechaHora)) AS hora
     FROM Ingresos
     WHERE IdSocio = ? AND FechaHora >= DATE_SUB(${HOY}, INTERVAL 90 DAY)
     GROUP BY DATE(FechaHora)
     ORDER BY dia DESC`,
    [req.idSocio]
  );

  const [pagos] = await pool.query(
    `SELECT Fecha AS fecha, Monto AS monto
     FROM Pagos WHERE IdSocio = ?
     ORDER BY Fecha DESC, IdPago DESC LIMIT 10`,
    [req.idSocio]
  );

  const dias = s.DiasRestantes === null ? null : Number(s.DiasRestantes);
  let estado = 'sin_pagos';
  if (dias !== null) {
    estado = dias < 0 ? 'vencida' : dias <= 5 ? 'por_vencer' : 'al_dia';
  }

  res.json({
    socio: {
      nombre: s.Nombre,
      apellido: s.Apellido,
      plan: s.Plan,
      precio: s.Precio,
      vence: s.FechaVencimiento,
      diasRestantes: dias,
      estado,
      hoy: s.Hoy,
    },
    ingresos,
    pagos,
  });
});

// Sirve la web compilada (frontend/dist), para la demo con un solo programa
const dirActual = path.dirname(fileURLToPath(import.meta.url));
app.use(express.static(path.join(dirActual, '../../frontend/dist')));

// Manejo de errores: siempre al final
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`API escuchando en http://localhost:${PORT}`);
});
