import express from 'express';
import { pool } from './db.js';

const app = express();
app.use(express.json());

// Puerta 1: comprueba que el servidor y la base funcionan
app.get('/api/health', async (req, res) => {
  const [filas] = await pool.query('SELECT NOW() AS horaServidor');
  res.json({
    estado: 'ok',
    baseDeDatos: 'conectada',
    horaServidor: filas[0].horaServidor,
  });
});

// Puerta 2: lista los planes
app.get('/api/planes', async (req, res) => {
  const [planes] = await pool.query(
    'SELECT IdPlan, Nombre, Precio, DuracionDias FROM Planes ORDER BY Nombre'
  );
  res.json(planes);
});
// TEMPORAL (solo desarrollo): resumen del socio por DNI.
// En el Paso 3 se reemplaza por una ruta protegida con login.
app.get('/api/socios/:dni/resumen', async (req, res) => {
  const { dni } = req.params;
  if (!/^\d{6,10}$/.test(dni)) {
    return res.status(400).json({ error: 'DNI inválido' });
  }

  // "Hoy" en Argentina (UTC-3), sin depender de la zona horaria del servidor.
  // Es una constante nuestra, no viene del usuario, por eso se puede insertar en el SQL.
  const HOY = 'DATE(DATE_SUB(UTC_TIMESTAMP(), INTERVAL 3 HOUR))';

  const [socios] = await pool.query(
    `SELECT s.IdSocio, s.Nombre, s.Apellido, s.FechaVencimiento,
            p.Nombre AS Plan, p.Precio,
            ${HOY} AS Hoy,
            DATEDIFF(s.FechaVencimiento, ${HOY}) AS DiasRestantes
     FROM Socios s JOIN Planes p ON p.IdPlan = s.IdPlan
     WHERE s.DNI = ?`,
    [dni]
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
    [s.IdSocio]
  );

  const [pagos] = await pool.query(
    `SELECT Fecha AS fecha, Monto AS monto
     FROM Pagos WHERE IdSocio = ?
     ORDER BY Fecha DESC, IdPago DESC LIMIT 5`,
    [s.IdSocio]
  );

  // Misma regla que frmIngreso: vence < hoy => vencida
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
// Manejo de errores: siempre al final
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`API escuchando en http://localhost:${PORT}`);
});