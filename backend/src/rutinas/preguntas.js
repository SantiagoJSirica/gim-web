// Árbol de preguntas, escrito como DATOS y no como if/else.
// Cada pregunta (y cada opción) puede tener una condición "si":
//   si: { objetivo: ['fuerza', 'hipertrofia'], nivel: ['intermedio', 'avanzado'] }
// significa: "mostrar solo si objetivo es fuerza o hipertrofia Y nivel es intermedio o avanzado".
// Agregar una rama nueva = agregar un objeto a esta lista. El frontend usa la misma lógica.

export const PREGUNTAS = [
  {
    id: 'objetivo', tipo: 'unica', titulo: '¿Cuál es tu objetivo principal?',
    opciones: [
      { valor: 'hipertrofia', texto: 'Ganar masa muscular' },
      { valor: 'fuerza', texto: 'Ganar fuerza' },
      { valor: 'perdida_grasa', texto: 'Perder grasa' },
      { valor: 'resistencia', texto: 'Mejorar la resistencia' },
      { valor: 'acondicionamiento', texto: 'Ponerme en forma en general' },
    ],
  },
  {
    id: 'nivel', tipo: 'unica', titulo: '¿Cuánta experiencia tenés entrenando con pesas?',
    opciones: [
      { valor: 'principiante', texto: 'Menos de 6 meses', detalle: 'Principiante' },
      { valor: 'intermedio', texto: 'Entre 6 meses y 2 años', detalle: 'Intermedio' },
      { valor: 'avanzado', texto: 'Más de 2 años', detalle: 'Avanzado' },
    ],
  },
  {
    id: 'dias', tipo: 'unica', titulo: '¿Cuántos días por semana podés entrenar?',
    opciones: [2, 3, 4, 5, 6].map((d) => ({ valor: d, texto: `${d} días` })),
  },
  {
    id: 'minutos', tipo: 'unica', titulo: '¿Cuánto tiempo tenés por sesión?',
    opciones: [
      { valor: 30, texto: '30 minutos' },
      { valor: 45, texto: '45 minutos' },
      { valor: 60, texto: '1 hora' },
      { valor: 90, texto: '1 hora y media' },
    ],
  },
  {
    id: 'equipo', tipo: 'unica', titulo: '¿Dónde vas a entrenar?',
    opciones: [
      { valor: 'gimnasio', texto: 'En el gimnasio', detalle: 'Máquinas, barras y mancuernas' },
      { valor: 'mancuernas', texto: 'En casa con mancuernas' },
      { valor: 'corporal', texto: 'En casa sin equipamiento', detalle: 'Peso corporal y bandas' },
    ],
  },
  {
    id: 'lesiones', tipo: 'multiple', titulo: '¿Tenés alguna molestia o lesión?',
    ayuda: 'Excluimos los ejercicios que cargan esa zona. Ante cualquier dolor, consultá con un profesional.',
    opciones: [
      { valor: 'ninguna', texto: 'Ninguna', exclusiva: true },
      { valor: 'hombro', texto: 'Hombro' },
      { valor: 'rodilla', texto: 'Rodilla' },
      { valor: 'espalda_baja', texto: 'Espalda baja' },
      { valor: 'muneca', texto: 'Muñeca' },
    ],
  },
  {
    // Rama: solo para quien busca músculo o fuerza y ya tiene experiencia
    id: 'prioridad', tipo: 'multiple', max: 2, opcional: true,
    titulo: '¿Querés priorizar algún grupo muscular?', ayuda: 'Elegí hasta 2, o seguí sin elegir.',
    si: { objetivo: ['hipertrofia', 'fuerza'], nivel: ['intermedio', 'avanzado'] },
    opciones: [
      { valor: 'pecho', texto: 'Pecho' },
      { valor: 'espalda', texto: 'Espalda' },
      { valor: 'piernas', texto: 'Piernas' },
      { valor: 'gluteos', texto: 'Glúteos' },
      { valor: 'hombros', texto: 'Hombros' },
      { valor: 'brazos', texto: 'Brazos' },
    ],
  },
  {
    // Rama: solo para objetivos con trabajo cardiovascular
    id: 'cardio', tipo: 'unica', titulo: '¿Qué cardio preferís?',
    si: { objetivo: ['perdida_grasa', 'resistencia', 'acondicionamiento'] },
    opciones: [
      { valor: 'cinta', texto: 'Cinta', si: { equipo: ['gimnasio'] } },
      { valor: 'bici-fija', texto: 'Bicicleta fija', si: { equipo: ['gimnasio'] } },
      { valor: 'remo-ergometro', texto: 'Remo', si: { equipo: ['gimnasio'] } },
      { valor: 'soga', texto: 'Salto con soga' },
      { valor: 'caminata', texto: 'Caminata rápida' },
      { valor: 'escaladores', texto: 'Escaladores (sin equipamiento)' },
    ],
  },
];

// ¿Se cumple la condición "si" con las respuestas dadas hasta ahora?
export function cumple(si, respuestas) {
  if (!si) return true;
  return Object.entries(si).every(([clave, valores]) => valores.includes(respuestas[clave]));
}

// Valida las respuestas que llegan del navegador. Nunca confiamos en lo que manda.
// Devuelve un objeto limpio o lanza un error con un mensaje para el usuario.
export function validarRespuestas(entrada) {
  const r = {};
  for (const p of PREGUNTAS) {
    if (!cumple(p.si, r)) continue; // pregunta de otra rama: se ignora
    const opciones = p.opciones.filter((o) => cumple(o.si, r)).map((o) => o.valor);
    const valor = entrada?.[p.id];

    if (p.tipo === 'unica') {
      const v = opciones.find((o) => String(o) === String(valor));
      if (v === undefined) throw new Error(`Falta responder: ${p.titulo}`);
      r[p.id] = v;
    } else {
      const lista = Array.isArray(valor) ? [...new Set(valor.map(String))] : [];
      const validos = opciones.filter((o) => lista.includes(String(o)));
      if (validos.length !== lista.length) throw new Error(`Respuesta inválida en: ${p.titulo}`);
      if (validos.length === 0 && !p.opcional) throw new Error(`Falta responder: ${p.titulo}`);
      if (p.max && validos.length > p.max) throw new Error(`Elegí como máximo ${p.max} en: ${p.titulo}`);
      r[p.id] = validos.filter((v) => v !== 'ninguna');
    }
  }
  return r;
}
