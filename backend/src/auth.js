import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { pool } from './db.js';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('Falta JWT_SECRET en el .env (mínimo 32 caracteres)');
}

export const router = Router();

const COOKIE = 'sesion';
const DIAS_SESION = 7;
const HASH_FALSO = bcrypt.hashSync('contraseña-falsa', 12);

const normalizarCodigo = (c) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const hashCodigo = (c) => crypto.createHash('sha256').update(c).digest('hex');

function emitirSesion(res, cuenta) {
  const token = jwt.sign(
    { idCuenta: cuenta.IdCuenta, idSocio: cuenta.IdSocio },
    process.env.JWT_SECRET,
    { expiresIn: `${DIAS_SESION}d` }
  );
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: DIAS_SESION * 24 * 60 * 60 * 1000,
  });
}

// Middleware: protege las rutas que requieren estar logueado
export async function requireAuth(req, res, next) {
  let datos;
  try {
    datos = jwt.verify(req.cookies?.[COOKIE] ?? '', process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'No autenticado' });
  }
  const [filas] = await pool.query('SELECT Estado FROM CuentasWeb WHERE IdCuenta = ?', [datos.idCuenta]);
  if (filas.length === 0 || filas[0].Estado !== 'Activa') {
    return res.status(401).json({ error: 'Sesión inválida' });
  }
  req.idSocio = datos.idSocio;
  next();
}

router.post('/registro', async (req, res) => {
  const { dni, codigo, email, password } = req.body ?? {};
  const dniLimpio = String(dni ?? '').trim();
  const codigoLimpio = normalizarCodigo(codigo);
  const emailLimpio = String(email ?? '').trim().toLowerCase();
  const pass = String(password ?? '');

  if (!/^\d{6,10}$/.test(dniLimpio) || codigoLimpio.length !== 8) {
    return res.status(400).json({ error: 'Revisá el DNI y el código de activación' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpio) || emailLimpio.length > 100) {
    return res.status(400).json({ error: 'El email no es válido' });
  }
  if (pass.length < 8 || pass.length > 72) {
    return res.status(400).json({ error: 'La contraseña debe tener entre 8 y 72 caracteres' });
  }

  const [filas] = await pool.query(
    `SELECT c.IdCodigo, s.IdSocio
     FROM Socios s JOIN CodigosActivacion c ON c.IdSocio = s.IdSocio
     WHERE s.DNI = ? AND c.CodigoHash = ? AND c.UsadoEn IS NULL AND c.Expira > UTC_TIMESTAMP()`,
    [dniLimpio, hashCodigo(codigoLimpio)]
  );
  if (filas.length === 0) {
    return res.status(400).json({ error: 'DNI o código incorrectos, o el código venció' });
  }
  const { IdCodigo, IdSocio } = filas[0];
  const passwordHash = await bcrypt.hash(pass, 12);

  const con = await pool.getConnection();
  try {
    await con.beginTransaction();
    const [r] = await con.query(
      'INSERT INTO CuentasWeb (IdSocio, Email, PasswordHash, FechaCreacion) VALUES (?, ?, ?, UTC_TIMESTAMP())',
      [IdSocio, emailLimpio, passwordHash]
    );
    await con.query('UPDATE CodigosActivacion SET UsadoEn = UTC_TIMESTAMP() WHERE IdCodigo = ?', [IdCodigo]);
    await con.commit();
    emitirSesion(res, { IdCuenta: r.insertId, IdSocio });
    res.status(201).json({ ok: true });
  } catch (err) {
    await con.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Ese email ya está en uso o el socio ya tiene cuenta' });
    }
    throw err;
  } finally {
    con.release();
  }
});

router.post('/login', async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const pass = String(req.body?.password ?? '');

  const [filas] = await pool.query(
    'SELECT IdCuenta, IdSocio, PasswordHash, Estado FROM CuentasWeb WHERE Email = ?',
    [email]
  );
  const cuenta = filas[0];
  // Se compara siempre, exista o no el email, para no revelar cuáles están registrados
  const coincide = await bcrypt.compare(pass, cuenta ? cuenta.PasswordHash : HASH_FALSO);
  if (!cuenta || !coincide) {
    return res.status(401).json({ error: 'Email o contraseña incorrectos' });
  }
  if (cuenta.Estado !== 'Activa') {
    return res.status(403).json({ error: 'Tu cuenta está suspendida. Consultá en recepción.' });
  }

  await pool.query('UPDATE CuentasWeb SET UltimoLogin = UTC_TIMESTAMP() WHERE IdCuenta = ?', [cuenta.IdCuenta]);
  emitirSesion(res, cuenta);
  res.json({ ok: true });
});

router.post('/logout', (req, res) => {
  res.clearCookie(COOKIE);
  res.json({ ok: true });
});