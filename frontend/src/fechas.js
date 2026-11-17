// Convierte 'YYYY-MM-DD' a Date local, sin el corrimiento de zona horaria
export const parseFecha = (s) => {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const aClave = (f) =>
  `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;

export const formatoCorto = (s) =>
  parseFecha(s).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });

export const formatoDiaMes = (s) =>
  parseFecha(s).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });

// Lunes de la semana de una fecha
export const inicioSemana = (f) => {
  const d = new Date(f);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  d.setHours(0, 0, 0, 0);
  return d;
};
