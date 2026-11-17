// Motor de rutinas. Combina tres ideas, sin cadenas de if/else:
//  1. Árbol de preguntas (preguntas.js): decide QUÉ se pregunta.
//  2. Reglas en tablas (este archivo): deciden la ESTRUCTURA
//     (cuántos días, qué tipo de día, series, repeticiones y descanso).
//  3. Selección por puntaje: para cada hueco de la rutina, filtra los ejercicios
//     posibles (equipo, nivel, lesiones) y elige el de mayor puntaje.
// Para cambiar el comportamiento se editan las tablas, no el algoritmo.

import { EJERCICIOS, POR_ID, EQUIPO_DISPONIBLE } from './catalogo.js';

const NIVEL = { principiante: 1, intermedio: 2, avanzado: 3 };

// Plantillas de día: lista ordenada de "huecos". Cada hueco acepta patrones
// en orden de preferencia. Los primeros son los más importantes: si falta
// tiempo, se recortan los del final.
const DIAS = {
  fullA: { nombre: 'Cuerpo completo A', huecos: [['sentadilla', 'unilateral'], ['empuje_h'], ['tiron_h', 'tiron_v'], ['bisagra', 'gluteo'], ['empuje_v', 'hombro_aisl'], ['core'], ['biceps'], ['triceps']] },
  fullB: { nombre: 'Cuerpo completo B', huecos: [['bisagra', 'gluteo'], ['tiron_v', 'tiron_h'], ['empuje_v', 'empuje_h'], ['unilateral', 'sentadilla'], ['hombro_post', 'hombro_aisl'], ['core'], ['triceps'], ['gemelos', 'gluteo']] },
  torso: { nombre: 'Torso', huecos: [['empuje_h'], ['tiron_h'], ['empuje_v'], ['tiron_v', 'tiron_h'], ['hombro_aisl', 'hombro_post'], ['biceps'], ['triceps'], ['pecho_aisl', 'empuje_h']] },
  pierna: { nombre: 'Piernas', huecos: [['sentadilla'], ['bisagra'], ['unilateral', 'sentadilla'], ['gluteo'], ['isquio_aisl', 'bisagra'], ['cuad_aisl', 'unilateral'], ['gemelos'], ['core']] },
  empuje: { nombre: 'Empuje (pecho, hombros, tríceps)', huecos: [['empuje_h'], ['empuje_v'], ['empuje_h', 'pecho_aisl'], ['hombro_aisl'], ['triceps'], ['pecho_aisl'], ['triceps'], ['core']] },
  tiron: { nombre: 'Tirón (espalda, bíceps)', huecos: [['tiron_v', 'tiron_h'], ['tiron_h'], ['hombro_post'], ['biceps'], ['tiron_h', 'tiron_v'], ['biceps'], ['bisagra'], ['core']] },
};

// Regla: cantidad de días -> qué días se entrenan
const SPLITS = {
  2: { nombre: 'Cuerpo completo', dias: ['fullA', 'fullB'] },
  3: { nombre: 'Cuerpo completo', dias: ['fullA', 'fullB', 'fullA'] },
  4: { nombre: 'Torso / Piernas', dias: ['torso', 'pierna', 'torso', 'pierna'] },
  5: { nombre: 'Torso / Piernas + Empuje / Tirón', dias: ['torso', 'pierna', 'empuje', 'tiron', 'pierna'] },
  6: { nombre: 'Empuje / Tirón / Piernas', dias: ['empuje', 'tiron', 'pierna', 'empuje', 'tiron', 'pierna'] },
};

// Regla: objetivo -> parámetros de entrenamiento
const OBJETIVOS = {
  fuerza: { titulo: 'Fuerza', series: 4, reps: '4-6', descanso: 150, accesorio: { series: 3, reps: '8-10', descanso: 90 }, cardio: 0 },
  hipertrofia: { titulo: 'Hipertrofia', series: 4, reps: '8-12', descanso: 90, accesorio: { series: 3, reps: '10-15', descanso: 60 }, cardio: 0 },
  perdida_grasa: { titulo: 'Pérdida de grasa', series: 3, reps: '10-15', descanso: 60, accesorio: { series: 3, reps: '12-15', descanso: 45 }, cardio: 20 },
  resistencia: { titulo: 'Resistencia', series: 3, reps: '15-20', descanso: 45, accesorio: { series: 2, reps: '15-20', descanso: 30 }, cardio: 20 },
  acondicionamiento: { titulo: 'Acondicionamiento', series: 3, reps: '10-12', descanso: 60, accesorio: { series: 3, reps: '12-15', descanso: 45 }, cardio: 10 },
};

// Regla: minutos por sesión -> cantidad de ejercicios de fuerza
const EJERCICIOS_POR_TIEMPO = { 30: 4, 45: 5, 60: 6, 90: 8 };

// Regla: grupo prioritario -> patrones que lo trabajan
const PRIORIDADES = {
  pecho: ['empuje_h', 'pecho_aisl'],
  espalda: ['tiron_h', 'tiron_v'],
  piernas: ['sentadilla', 'bisagra', 'unilateral', 'cuad_aisl', 'isquio_aisl'],
  gluteos: ['gluteo', 'bisagra'],
  hombros: ['empuje_v', 'hombro_aisl', 'hombro_post'],
  brazos: ['biceps', 'triceps'],
};

// Si por equipo o lesiones un día queda corto, se completa con estos huecos seguros
const RELLENO = [['core'], ['gluteo'], ['hombro_post'], ['tiron_h'], ['empuje_h'], ['core'], ['hombro_aisl'], ['core']];

const NOMBRE_LESION = { hombro: 'hombro', rodilla: 'rodilla', espalda_baja: 'espalda baja', muneca: 'muñeca' };
const DIA_SEMANA = ['Día 1', 'Día 2', 'Día 3', 'Día 4', 'Día 5', 'Día 6'];

// Ejercicios que la persona puede hacer, según equipo, nivel y lesiones
function posibles(r) {
  const equipo = EQUIPO_DISPONIBLE[r.equipo];
  const nivel = NIVEL[r.nivel];
  return EJERCICIOS.filter((e) =>
    equipo.includes(e.equipo) && e.nivel <= nivel && !e.evitar.some((l) => r.lesiones.includes(l))
  );
}

// Puntaje de un candidato para un hueco. Mayor = mejor.
function puntaje(e, patrones, r, usosSemana) {
  let p = 0;
  p -= 10 * patrones.indexOf(e.patron);                  // patrón preferido del hueco
  p -= 6 * (usosSemana.get(e.id) ?? 0);                   // variedad entre días
  if (e.compuesto && r.objetivo === 'fuerza') p += 4;     // fuerza: básicos primero
  if (e.nivel === NIVEL[r.nivel]) p += 2;                 // acorde a la experiencia
  if (r.equipo === 'gimnasio' && e.equipo === 'peso_corporal' && e.patron !== 'core') p -= 2; // en el gym, usar el equipo
  return p;
}

function ordenarCandidatos(patrones, r, excluir, usosSemana) {
  return posibles(r)
    .filter((e) => patrones.includes(e.patron) && !excluir.has(e.id))
    .map((e, i) => ({ e, p: puntaje(e, patrones, r, usosSemana), i }))
    .sort((a, b) => b.p - a.p || a.i - b.i)
    .map((x) => x.e);
}

function patronesPrioritarios(r) {
  return new Set((r.prioridad ?? []).flatMap((g) => PRIORIDADES[g]));
}

// Elige qué huecos entran según el tiempo, asegurando los grupos prioritarios
function recortarHuecos(huecos, cupo, prioritarios) {
  const elegidos = huecos.slice(0, cupo);
  const afuera = huecos.slice(cupo);
  for (const h of afuera) {
    if (!h.some((pt) => prioritarios.has(pt))) continue;
    // Reemplaza el último hueco elegido que no sea prioritario ni de los 2 primeros
    for (let i = elegidos.length - 1; i >= 2; i--) {
      if (!elegidos[i].some((pt) => prioritarios.has(pt))) {
        elegidos[i] = h;
        break;
      }
    }
  }
  return elegidos;
}

function parametros(e, indice, r, prioritarios) {
  const obj = OBJETIVOS[r.objetivo];
  const principal = indice < 2 && e.compuesto;
  const base = principal ? obj : obj.accesorio;
  let series = base.series;
  if (r.nivel === 'principiante') series -= 1;
  if (r.nivel === 'avanzado' && principal) series += 1;
  if (prioritarios.has(e.patron)) series += 1;
  const reps = e.patron === 'core' ? (e.id.startsWith('plancha') ? '30-45 s' : '12-15') : base.reps;
  return { series: Math.max(2, Math.min(series, 5)), reps, descanso: base.descanso };
}

function elegirCardio(r) {
  const disponibles = posibles(r).filter((e) => e.patron === 'cardio');
  return disponibles.find((e) => e.id === r.cardio) ?? disponibles[0] ?? null;
}

// Genera la rutina completa a partir de respuestas YA validadas
export function generarRutina(r) {
  const obj = OBJETIVOS[r.objetivo];
  const avisos = [];

  // Regla: principiantes, máximo 4 días de pesas; los demás, cardio liviano
  let diasPesas = r.dias;
  if (r.nivel === 'principiante' && r.dias > 4) {
    diasPesas = 4;
    avisos.push('Para principiantes recomendamos hasta 4 días de pesas. Los días extra son de cardio y movilidad.');
  }

  const split = SPLITS[diasPesas];
  const prioritarios = patronesPrioritarios(r);
  const cardio = obj.cardio > 0 ? elegirCardio(r) : null;
  let cupo = EJERCICIOS_POR_TIEMPO[r.minutos];
  if (cardio && r.minutos <= 45) cupo -= 1; // el cardio ocupa tiempo
  const usosSemana = new Map();

  const dias = split.dias.map((clave, d) => {
    const plantilla = DIAS[clave];
    const huecos = recortarHuecos(plantilla.huecos, cupo, prioritarios);
    const usadosHoy = new Set();
    const ejercicios = [];

    // Primero los huecos elegidos; si alguno no tiene opciones, se completa
    // con el resto de la plantilla y, por último, con el relleno seguro.
    const restantes = plantilla.huecos.filter((h) => !huecos.includes(h));
    for (const patrones of [...huecos, ...restantes, ...RELLENO]) {
      if (ejercicios.length >= cupo) break;
      const [mejor] = ordenarCandidatos(patrones, r, usadosHoy, usosSemana);
      if (!mejor) continue; // sin opciones con ese equipo o lesión: se saltea
      usadosHoy.add(mejor.id);
      usosSemana.set(mejor.id, (usosSemana.get(mejor.id) ?? 0) + 1);
      ejercicios.push({ id: mejor.id, patrones, ...parametros(mejor, ejercicios.length, r, prioritarios) });
    }

    if (cardio) {
      ejercicios.push({ id: cardio.id, patrones: ['cardio'], series: 1, reps: `${obj.cardio} min`, descanso: 0 });
    }
    return { nombre: `${DIA_SEMANA[d]} · ${plantilla.nombre}`, ejercicios };
  });

  // Días extra de cardio para principiantes con muchos días
  for (let d = diasPesas; d < r.dias; d++) {
    const cardioExtra = cardio ?? elegirCardio(r);
    const core = ordenarCandidatos(['core'], r, new Set(), usosSemana).slice(0, 2);
    dias.push({
      nombre: `${DIA_SEMANA[d]} · Cardio y core`,
      ejercicios: [
        ...(cardioExtra ? [{ id: cardioExtra.id, patrones: ['cardio'], series: 1, reps: '25 min', descanso: 0 }] : []),
        ...core.map((e) => ({ id: e.id, patrones: ['core'], series: 3, reps: e.id.startsWith('plancha') ? '30-45 s' : '12-15', descanso: 45 })),
      ],
    });
  }

  if (r.lesiones.length > 0) {
    const zonas = r.lesiones.map((l) => NOMBRE_LESION[l]).join(', ');
    avisos.push(`Excluimos ejercicios que cargan: ${zonas}. Si sentís dolor, frená y consultá con un profesional.`);
  }
  if (r.equipo === 'corporal' && dias.some((d) => d.ejercicios.some((e) => ['dominadas', 'dominadas-supinas', 'remo-invertido'].includes(e.id)))) {
    avisos.push('Algunos ejercicios necesitan una barra fija o una mesa firme. Si no tenés, usá el botón "Cambiar".');
  }

  return {
    titulo: `${obj.titulo} · ${r.dias} días`,
    split: split.nombre,
    objetivo: obj.titulo,
    dias,
    avisos,
  };
}

// Devuelve el siguiente ejercicio alternativo para un hueco (botón "Cambiar")
export function alternativa(plan, r, d, i) {
  const dia = plan.dias[d];
  const actual = dia?.ejercicios[i];
  if (!actual) return null;
  const otrosDelDia = new Set(dia.ejercicios.filter((_, k) => k !== i).map((e) => e.id));
  const lista = ordenarCandidatos(actual.patrones, r, otrosDelDia, new Map());
  if (lista.length < 2) return null; // no hay con qué reemplazar
  const pos = lista.findIndex((e) => e.id === actual.id);
  const siguiente = lista[(pos + 1) % lista.length];
  return { ...actual, id: siguiente.id };
}

export function ejercicioPorId(id) {
  return POR_ID.get(id) ?? null;
}
