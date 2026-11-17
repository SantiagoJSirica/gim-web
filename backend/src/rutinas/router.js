import { Router } from 'express';
import { EJERCICIOS, POR_ID } from './catalogo.js';
import { PREGUNTAS, validarRespuestas } from './preguntas.js';
import { generarRutina, alternativa } from './motor.js';

// "Hoy" en Argentina (UTC-3), como texto YYYY-MM-DD
const hoyAR = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);

const idValido = (v) => /^\d{1,9}$/.test(String(v)) ? Number(v) : null;
const malo = (res, msg) => res.status(400).json({ error: msg });

// Biblioteca de ejercicios: pública, no tiene datos personales
export function crearRouterEjercicios() {
  const router = Router();
  router.get('/', (req, res) => res.json(EJERCICIOS));
  router.get('/:id', (req, res) => {
    const e = POR_ID.get(req.params.id);
    if (!e) return res.status(404).json({ error: 'Ejercicio no encontrado' });
    res.json(e);
  });
  return router;
}

// Rutinas y entrenamientos: requieren login. El socio sale siempre de la sesión.
export function crearRouterRutinas({ store, requireAuth }) {
  const router = Router();
  router.use(requireAuth);

  router.get('/preguntas', (req, res) => res.json(PREGUNTAS));

  router.post('/vista-previa', (req, res) => {
    let r;
    try { r = validarRespuestas(req.body?.respuestas); } catch (e) { return malo(res, e.message); }
    res.json(generarRutina(r));
  });

  // El plan se vuelve a generar en el servidor: no se guarda lo que manda el navegador
  router.post('/', async (req, res) => {
    let r;
    try { r = validarRespuestas(req.body?.respuestas); } catch (e) { return malo(res, e.message); }
    const plan = generarRutina(r);
    const nombre = String(req.body?.nombre ?? '').trim().slice(0, 80) || plan.titulo;
    const id = await store.crear(req.idSocio, { nombre, respuestas: r, plan });
    res.status(201).json({ id });
  });

  router.get('/', async (req, res) => {
    const lista = await store.listar(req.idSocio);
    res.json(lista.map(({ id, nombre, activa, fecha, plan }) => ({ id, nombre, activa, fecha, titulo: plan.titulo, dias: plan.dias.length })));
  });

  router.get('/activa', async (req, res) => {
    res.json(await store.activa(req.idSocio));
  });

  router.get('/progreso', async (req, res) => {
    res.json(await store.progreso(req.idSocio));
  });

  router.get('/historial', async (req, res) => {
    res.json(await store.historial(req.idSocio));
  });

  router.get('/:id', async (req, res) => {
    const id = idValido(req.params.id);
    const rutina = id && (await store.obtener(req.idSocio, id));
    if (!rutina) return res.status(404).json({ error: 'Rutina no encontrada' });
    res.json(rutina);
  });

  router.put('/:id/activar', async (req, res) => {
    const id = idValido(req.params.id);
    if (!id || !(await store.activar(req.idSocio, id))) return res.status(404).json({ error: 'Rutina no encontrada' });
    res.json({ ok: true });
  });

  router.delete('/:id', async (req, res) => {
    const id = idValido(req.params.id);
    if (!id || !(await store.borrar(req.idSocio, id))) return res.status(404).json({ error: 'Rutina no encontrada' });
    res.json({ ok: true });
  });

  // Cambiar un ejercicio por otro equivalente (mismo patrón de movimiento)
  router.post('/:id/cambiar', async (req, res) => {
    const id = idValido(req.params.id);
    const rutina = id && (await store.obtener(req.idSocio, id));
    if (!rutina) return res.status(404).json({ error: 'Rutina no encontrada' });
    const d = Number(req.body?.dia);
    const i = Number(req.body?.indice);
    if (!Number.isInteger(d) || !Number.isInteger(i)) return malo(res, 'Datos inválidos');
    const nuevo = alternativa(rutina.plan, rutina.respuestas, d, i);
    if (!nuevo) return malo(res, 'No hay otra alternativa para este ejercicio con tu equipamiento');
    rutina.plan.dias[d].ejercicios[i] = nuevo;
    await store.actualizarPlan(req.idSocio, id, rutina.plan);
    res.json(rutina.plan);
  });

  // Lo cargado hoy para un día + lo que hizo la vez anterior
  router.get('/:id/sesion', async (req, res) => {
    const id = idValido(req.params.id);
    const rutina = id && (await store.obtener(req.idSocio, id));
    if (!rutina) return res.status(404).json({ error: 'Rutina no encontrada' });
    const d = Number(req.query.dia);
    const dia = rutina.plan.dias[d];
    if (!dia) return malo(res, 'Día inválido');
    const fecha = hoyAR();
    const ids = dia.ejercicios.map((e) => e.id);
    res.json({
      fecha,
      cargado: await store.sesion(req.idSocio, id, d, fecha),
      anterior: await store.ultimas(req.idSocio, ids, fecha),
    });
  });

  router.put('/:id/sesion', async (req, res) => {
    const id = idValido(req.params.id);
    const rutina = id && (await store.obtener(req.idSocio, id));
    if (!rutina) return res.status(404).json({ error: 'Rutina no encontrada' });
    const d = Number(req.body?.dia);
    const dia = rutina.plan.dias[d];
    if (!dia) return malo(res, 'Día inválido');

    const permitidos = new Set(dia.ejercicios.map((e) => e.id));
    const entrada = Array.isArray(req.body?.series) ? req.body.series : [];
    if (entrada.length > 150) return malo(res, 'Demasiadas series');

    const series = [];
    for (const s of entrada) {
      const peso = Number(s?.peso);
      const reps = Number(s?.reps);
      const serie = Number(s?.serie);
      if (!permitidos.has(s?.ejercicioId)) return malo(res, 'Ejercicio que no pertenece a este día');
      if (!Number.isInteger(serie) || serie < 1 || serie > 10) return malo(res, 'Número de serie inválido');
      if (!Number.isFinite(peso) || peso < 0 || peso > 1000) return malo(res, 'El peso debe estar entre 0 y 1000 kg');
      if (!Number.isInteger(reps) || reps < 1 || reps > 200) return malo(res, 'Las repeticiones deben estar entre 1 y 200');
      series.push({ ejercicioId: s.ejercicioId, serie, peso: Math.round(peso * 100) / 100, reps });
    }
    await store.guardarSesion(req.idSocio, id, d, hoyAR(), series);
    res.json({ ok: true, guardadas: series.length });
  });

  return router;
}
