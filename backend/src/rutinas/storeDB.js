// Guardado de rutinas y entrenamientos en TiDB.
// Todas las consultas filtran por IdSocio: un socio nunca puede ver ni tocar datos de otro.

const json = (v) => (typeof v === 'string' ? JSON.parse(v) : v);

const aRutina = (f) => ({
  id: f.IdRutina,
  nombre: f.Nombre,
  activa: Boolean(f.Activa),
  fecha: f.FechaCreacion,
  respuestas: json(f.Respuestas),
  plan: json(f.Plan),
});

export function crearStoreDB(pool) {
  return {
    async listar(idSocio) {
      const [filas] = await pool.query(
        `SELECT IdRutina, Nombre, Activa, FechaCreacion, Respuestas, Plan
         FROM Rutinas WHERE IdSocio = ? ORDER BY IdRutina DESC`,
        [idSocio]
      );
      return filas.map(aRutina);
    },

    async obtener(idSocio, id) {
      const [filas] = await pool.query(
        `SELECT IdRutina, Nombre, Activa, FechaCreacion, Respuestas, Plan
         FROM Rutinas WHERE IdSocio = ? AND IdRutina = ?`,
        [idSocio, id]
      );
      return filas[0] ? aRutina(filas[0]) : null;
    },

    async activa(idSocio) {
      const [filas] = await pool.query(
        `SELECT IdRutina, Nombre, Activa, FechaCreacion, Respuestas, Plan
         FROM Rutinas WHERE IdSocio = ? AND Activa = 1 ORDER BY IdRutina DESC LIMIT 1`,
        [idSocio]
      );
      return filas[0] ? aRutina(filas[0]) : null;
    },

    async crear(idSocio, { nombre, respuestas, plan }) {
      const con = await pool.getConnection();
      try {
        await con.beginTransaction();
        await con.query('UPDATE Rutinas SET Activa = 0 WHERE IdSocio = ?', [idSocio]);
        const [r] = await con.query(
          `INSERT INTO Rutinas (IdSocio, Nombre, Respuestas, Plan, Activa, FechaCreacion)
           VALUES (?, ?, ?, ?, 1, UTC_TIMESTAMP())`,
          [idSocio, nombre, JSON.stringify(respuestas), JSON.stringify(plan)]
        );
        await con.commit();
        return r.insertId;
      } catch (err) {
        await con.rollback();
        throw err;
      } finally {
        con.release();
      }
    },

    async activar(idSocio, id) {
      const con = await pool.getConnection();
      try {
        await con.beginTransaction();
        const [r] = await con.query('UPDATE Rutinas SET Activa = 1 WHERE IdSocio = ? AND IdRutina = ?', [idSocio, id]);
        if (r.affectedRows === 0) {
          await con.rollback();
          return false;
        }
        await con.query('UPDATE Rutinas SET Activa = 0 WHERE IdSocio = ? AND IdRutina <> ?', [idSocio, id]);
        await con.commit();
        return true;
      } catch (err) {
        await con.rollback();
        throw err;
      } finally {
        con.release();
      }
    },

    async actualizarPlan(idSocio, id, plan) {
      const [r] = await pool.query(
        'UPDATE Rutinas SET Plan = ? WHERE IdSocio = ? AND IdRutina = ?',
        [JSON.stringify(plan), idSocio, id]
      );
      return r.affectedRows > 0;
    },

    async borrar(idSocio, id) {
      const [r] = await pool.query('DELETE FROM Rutinas WHERE IdSocio = ? AND IdRutina = ?', [idSocio, id]);
      return r.affectedRows > 0;
    },

    // Reemplaza lo cargado ese día para esa rutina/día (así se puede corregir)
    async guardarSesion(idSocio, idRutina, dia, fecha, series) {
      const con = await pool.getConnection();
      try {
        await con.beginTransaction();
        await con.query(
          'DELETE FROM RegistrosEntreno WHERE IdSocio = ? AND IdRutina = ? AND Dia = ? AND Fecha = ?',
          [idSocio, idRutina, dia, fecha]
        );
        for (const s of series) {
          await con.query(
            `INSERT INTO RegistrosEntreno (IdSocio, IdRutina, Dia, EjercicioId, Fecha, Serie, Peso, Reps, FechaCreacion)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
            [idSocio, idRutina, dia, s.ejercicioId, fecha, s.serie, s.peso, s.reps]
          );
        }
        await con.commit();
      } catch (err) {
        await con.rollback();
        throw err;
      } finally {
        con.release();
      }
    },

    async sesion(idSocio, idRutina, dia, fecha) {
      const [filas] = await pool.query(
        `SELECT EjercicioId AS ejercicioId, Serie AS serie, Peso AS peso, Reps AS reps
         FROM RegistrosEntreno
         WHERE IdSocio = ? AND IdRutina = ? AND Dia = ? AND Fecha = ?
         ORDER BY EjercicioId, Serie`,
        [idSocio, idRutina, dia, fecha]
      );
      return filas.map((f) => ({ ...f, peso: Number(f.peso) }));
    },

    // Última vez que hizo cada ejercicio (antes de hoy), para mostrar "la vez anterior"
    async ultimas(idSocio, ejercicioIds, antesDe) {
      if (ejercicioIds.length === 0) return {};
      const [filas] = await pool.query(
        `SELECT r.EjercicioId AS ejercicioId, r.Fecha AS fecha, r.Serie AS serie, r.Peso AS peso, r.Reps AS reps
         FROM RegistrosEntreno r
         JOIN (SELECT EjercicioId, MAX(Fecha) AS Fecha
               FROM RegistrosEntreno
               WHERE IdSocio = ? AND EjercicioId IN (?) AND Fecha < ?
               GROUP BY EjercicioId) u
           ON u.EjercicioId = r.EjercicioId AND u.Fecha = r.Fecha
         WHERE r.IdSocio = ?
         ORDER BY r.EjercicioId, r.Serie`,
        [idSocio, ejercicioIds, antesDe, idSocio]
      );
      const res = {};
      for (const f of filas) {
        res[f.ejercicioId] ??= { fecha: f.fecha, series: [] };
        res[f.ejercicioId].series.push({ peso: Number(f.peso), reps: f.reps });
      }
      return res;
    },

    async progreso(idSocio) {
      const [filas] = await pool.query(
        `SELECT EjercicioId AS ejercicioId, Fecha AS fecha,
                MAX(Peso) AS pesoMax, SUM(Peso * Reps) AS volumen, COUNT(*) AS series
         FROM RegistrosEntreno WHERE IdSocio = ?
         GROUP BY EjercicioId, Fecha
         ORDER BY Fecha`,
        [idSocio]
      );
      return filas.map((f) => ({ ...f, pesoMax: Number(f.pesoMax), volumen: Number(f.volumen), series: Number(f.series) }));
    },

    async historial(idSocio) {
      const [filas] = await pool.query(
        `SELECT Fecha AS fecha, IdRutina AS idRutina, Dia AS dia,
                COUNT(DISTINCT EjercicioId) AS ejercicios, COUNT(*) AS series
         FROM RegistrosEntreno WHERE IdSocio = ?
         GROUP BY Fecha, IdRutina, Dia
         ORDER BY Fecha DESC LIMIT 20`,
        [idSocio]
      );
      return filas.map((f) => ({ ...f, ejercicios: Number(f.ejercicios), series: Number(f.series) }));
    },
  };
}
