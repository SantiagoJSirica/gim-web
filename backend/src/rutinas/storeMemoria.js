// Misma interfaz que storeDB.js, pero en memoria (para el modo demostración).
// Se borra todo al cerrar el servidor.

export function crearStoreMemoria() {
  let rutinas = [];
  let registros = [];
  let proximoId = 1;
  const copia = (x) => structuredClone(x);
  const ahora = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

  return {
    async listar(idSocio) {
      return copia(rutinas.filter((r) => r.idSocio === idSocio).reverse());
    },
    async obtener(idSocio, id) {
      const r = rutinas.find((x) => x.idSocio === idSocio && x.id === id);
      return r ? copia(r) : null;
    },
    async activa(idSocio) {
      const r = rutinas.find((x) => x.idSocio === idSocio && x.activa);
      return r ? copia(r) : null;
    },
    async crear(idSocio, { nombre, respuestas, plan }) {
      rutinas.forEach((r) => { if (r.idSocio === idSocio) r.activa = false; });
      const id = proximoId++;
      rutinas.push({ id, idSocio, nombre, activa: true, fecha: ahora(), respuestas: copia(respuestas), plan: copia(plan) });
      return id;
    },
    async activar(idSocio, id) {
      if (!rutinas.some((r) => r.idSocio === idSocio && r.id === id)) return false;
      rutinas.forEach((r) => { if (r.idSocio === idSocio) r.activa = r.id === id; });
      return true;
    },
    async actualizarPlan(idSocio, id, plan) {
      const r = rutinas.find((x) => x.idSocio === idSocio && x.id === id);
      if (!r) return false;
      r.plan = copia(plan);
      return true;
    },
    async borrar(idSocio, id) {
      const antes = rutinas.length;
      rutinas = rutinas.filter((r) => !(r.idSocio === idSocio && r.id === id));
      registros.forEach((g) => { if (g.idRutina === id) g.idRutina = null; });
      return rutinas.length < antes;
    },
    async guardarSesion(idSocio, idRutina, dia, fecha, series) {
      registros = registros.filter((g) => !(g.idSocio === idSocio && g.idRutina === idRutina && g.dia === dia && g.fecha === fecha));
      for (const s of series) registros.push({ idSocio, idRutina, dia, fecha, ...s });
    },
    async sesion(idSocio, idRutina, dia, fecha) {
      return registros
        .filter((g) => g.idSocio === idSocio && g.idRutina === idRutina && g.dia === dia && g.fecha === fecha)
        .map(({ ejercicioId, serie, peso, reps }) => ({ ejercicioId, serie, peso, reps }));
    },
    async ultimas(idSocio, ejercicioIds, antesDe) {
      const res = {};
      for (const id of ejercicioIds) {
        const previos = registros.filter((g) => g.idSocio === idSocio && g.ejercicioId === id && g.fecha < antesDe);
        if (previos.length === 0) continue;
        const fecha = previos.map((g) => g.fecha).sort().at(-1);
        res[id] = {
          fecha,
          series: previos.filter((g) => g.fecha === fecha).sort((a, b) => a.serie - b.serie).map(({ peso, reps }) => ({ peso, reps })),
        };
      }
      return res;
    },
    async progreso(idSocio) {
      const grupos = new Map();
      for (const g of registros.filter((x) => x.idSocio === idSocio)) {
        const k = `${g.ejercicioId}|${g.fecha}`;
        const a = grupos.get(k) ?? { ejercicioId: g.ejercicioId, fecha: g.fecha, pesoMax: 0, volumen: 0, series: 0 };
        a.pesoMax = Math.max(a.pesoMax, g.peso);
        a.volumen += g.peso * g.reps;
        a.series += 1;
        grupos.set(k, a);
      }
      return [...grupos.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
    },
    async historial(idSocio) {
      const grupos = new Map();
      for (const g of registros.filter((x) => x.idSocio === idSocio)) {
        const k = `${g.fecha}|${g.idRutina}|${g.dia}`;
        const a = grupos.get(k) ?? { fecha: g.fecha, idRutina: g.idRutina, dia: g.dia, ids: new Set(), series: 0 };
        a.ids.add(g.ejercicioId);
        a.series += 1;
        grupos.set(k, a);
      }
      return [...grupos.values()]
        .sort((a, b) => b.fecha.localeCompare(a.fecha))
        .slice(0, 20)
        .map(({ ids, ...x }) => ({ ...x, ejercicios: ids.size }));
    },
  };
}
