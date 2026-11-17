import { useEffect, useState } from 'react';
import { api } from './api.js';
import { Animacion } from './EjercicioDetalle.jsx';
import { formatoCorto } from './fechas.js';

const primerNumero = (texto) => Number(String(texto).match(/\d+/)?.[0] ?? 0);

// Registro de un día: peso y repeticiones de cada serie
export default function Entrenar({ rutina, dia, catalogo, onVolver, onError }) {
  const plan = rutina.plan.dias[dia];
  const [valores, setValores] = useState(null); // { ejercicioId: [{peso, reps, hecho}] }
  const [anterior, setAnterior] = useState({});
  const [estado, setEstado] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/api/rutinas/${rutina.id}/sesion?dia=${dia}`)
      .then(({ cargado, anterior: prev }) => {
        const v = {};
        for (const ej of plan.ejercicios) {
          const cantidad = ej.patrones.includes('cardio') ? 1 : ej.series;
          v[ej.id] = Array.from({ length: cantidad }, (_, k) => {
            const hecho = cargado.find((c) => c.ejercicioId === ej.id && c.serie === k + 1);
            return hecho ? { peso: String(hecho.peso), reps: String(hecho.reps), hecho: true } : { peso: '', reps: '', hecho: false };
          });
        }
        setValores(v);
        setAnterior(prev);
      })
      .catch((e) => { setError(e.message); onError(e); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!valores) return <p className="muted">{error || 'Cargando…'}</p>;

  function editar(id, k, campo, valor) {
    setEstado('');
    setValores({ ...valores, [id]: valores[id].map((s, i) => (i === k ? { ...s, [campo]: valor } : s)) });
  }

  // Al marcar una serie, completa los campos vacíos con lo sugerido
  function marcar(ej, k) {
    setEstado('');
    const s = valores[ej.id][k];
    const previa = anterior[ej.id]?.series[k];
    const esCardio = ej.patrones.includes('cardio');
    const serieAnterior = valores[ej.id][k - 1]; // la serie de arriba, si ya la cargó
    const nueva = s.hecho ? { ...s, hecho: false } : {
      peso: s.peso || (esCardio ? '0' : String(previa?.peso ?? (serieAnterior?.peso || 0))),
      reps: s.reps || String(esCardio ? primerNumero(ej.reps) : previa?.reps ?? (serieAnterior?.reps || primerNumero(ej.reps))),
      hecho: true,
    };
    setValores({ ...valores, [ej.id]: valores[ej.id].map((x, i) => (i === k ? nueva : x)) });
  }

  async function guardar() {
    setError('');
    setEstado('guardando');
    const series = [];
    for (const [ejercicioId, lista] of Object.entries(valores)) {
      lista.forEach((s, k) => {
        if (s.hecho) series.push({ ejercicioId, serie: k + 1, peso: Number(s.peso || 0), reps: Number(s.reps) });
      });
    }
    try {
      await api(`/api/rutinas/${rutina.id}/sesion`, { method: 'PUT', body: { dia, series } });
      setEstado('guardado');
    } catch (e) {
      setError(e.message);
      setEstado('');
      onError(e);
    }
  }

  const total = Object.values(valores).flat().length;
  const hechas = Object.values(valores).flat().filter((s) => s.hecho).length;

  return (
    <>
      <div className="wizard-top">
        <button className="btn-link" onClick={onVolver}>← Volver a la rutina</button>
        <span className="muted">{hechas} de {total} series</span>
      </div>
      <div className="barra"><div style={{ width: `${total ? (hechas / total) * 100 : 0}%` }} /></div>
      <h1 className="titulo-seccion">{plan.nombre}</h1>

      {plan.ejercicios.map((ej) => {
        const e = catalogo.get(ej.id);
        if (!e) return null;
        const esCardio = ej.patrones.includes('cardio');
        const prev = anterior[ej.id];
        return (
          <section key={ej.id} className="card entreno">
            <div className="entreno-cabecera">
              <Animacion ejercicio={e} chica />
              <div>
                <strong>{e.nombre}</strong>
                <p className="muted">
                  Objetivo: {esCardio ? ej.reps : `${ej.series} × ${ej.reps}`}
                  {ej.descanso > 0 && ` · descanso ${ej.descanso} s`}
                </p>
                {prev && !esCardio && (
                  <p className="muted">
                    Anterior ({formatoCorto(prev.fecha)}): {prev.series.map((s) => `${s.peso} kg × ${s.reps}`).join(', ')}
                  </p>
                )}
              </div>
            </div>

            {valores[ej.id].map((s, k) => (
              <div key={k} className={`serie ${esCardio ? "cardio" : ""} ${s.hecho ? "hecha" : ""}`}>
                <span className="muted">{esCardio ? 'Cardio' : `Serie ${k + 1}`}</span>
                {esCardio ? (
                  <label className="campo">
                    <input className="input" inputMode="numeric" value={s.reps} placeholder={String(primerNumero(ej.reps))}
                      onChange={(x) => editar(ej.id, k, 'reps', x.target.value.replace(/\D/g, ''))} />
                    <span className="muted">min</span>
                  </label>
                ) : (
                  <>
                    <label className="campo">
                      <input className="input" inputMode="decimal" value={s.peso}
                        placeholder={String(prev?.series[k]?.peso ?? 'kg')}
                        onChange={(x) => editar(ej.id, k, 'peso', x.target.value.replace(',', '.').replace(/[^\d.]/g, ''))} />
                      <span className="muted">kg</span>
                    </label>
                    <label className="campo">
                      <input className="input" inputMode="numeric" value={s.reps}
                        placeholder={String(prev?.series[k]?.reps ?? primerNumero(ej.reps))}
                        onChange={(x) => editar(ej.id, k, 'reps', x.target.value.replace(/\D/g, ''))} />
                      <span className="muted">reps</span>
                    </label>
                  </>
                )}
                <button className={`check ${s.hecho ? 'si' : ''}`} onClick={() => marcar(ej, k)} aria-label="Marcar serie como hecha">✓</button>
              </div>
            ))}
          </section>
        );
      })}

      {error && <div className="aviso bad">{error}</div>}
      {estado === 'guardado' && <div className="aviso ok">Entrenamiento guardado. ¡Buen trabajo!</div>}
      <button className="btn btn-ancho" onClick={guardar} disabled={estado === 'guardando'}>
        {estado === 'guardando' ? 'Guardando…' : 'Guardar entrenamiento'}
      </button>
    </>
  );
}
