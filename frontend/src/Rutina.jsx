import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import Wizard from './Wizard.jsx';
import Entrenar from './Entrenar.jsx';
import EjercicioDetalle, { Animacion } from './EjercicioDetalle.jsx';
import { formatoCorto } from './fechas.js';

export default function Rutina({ catalogo, onError }) {
  const [modo, setModo] = useState('cargando'); // cargando | ver | wizard | entrenar
  const [rutina, setRutina] = useState(null);
  const [lista, setLista] = useState([]);
  const [dia, setDia] = useState(0);
  const [detalle, setDetalle] = useState(null);
  const [mensaje, setMensaje] = useState('');

  const cargar = useCallback(async () => {
    try {
      const [activa, todas] = await Promise.all([api('/api/rutinas/activa'), api('/api/rutinas')]);
      setRutina(activa);
      setLista(todas);
      setDia(0);
      setModo(activa ? 'ver' : todas.length > 0 ? 'ver' : 'wizard-inicio');
    } catch (e) {
      setMensaje(e.message);
      onError(e);
      setModo('ver');
    }
  }, [onError]);

  useEffect(() => { cargar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function cambiar(indice) {
    setMensaje('');
    try {
      const plan = await api(`/api/rutinas/${rutina.id}/cambiar`, { method: 'POST', body: { dia, indice } });
      setRutina({ ...rutina, plan });
    } catch (e) {
      setMensaje(e.message);
      onError(e);
    }
  }

  async function activar(id) {
    try {
      await api(`/api/rutinas/${id}/activar`, { method: 'PUT' });
      await cargar();
    } catch (e) {
      setMensaje(e.message);
      onError(e);
    }
  }

  async function borrar(id) {
    if (!window.confirm('¿Borrar esta rutina? Tus registros de entrenamiento se conservan.')) return;
    try {
      await api(`/api/rutinas/${id}`, { method: 'DELETE' });
      await cargar();
    } catch (e) {
      setMensaje(e.message);
      onError(e);
    }
  }

  if (modo === 'cargando') return <p className="muted">Cargando…</p>;

  if (modo === 'wizard-inicio') {
    return (
      <section className="card vacio">
        <h1 className="titulo-seccion">Todavía no tenés una rutina</h1>
        <p className="muted">Respondé unas preguntas y armamos un plan según tu objetivo, tu tiempo y tu equipamiento.</p>
        <button className="btn" onClick={() => setModo('wizard')}>Crear mi rutina</button>
      </section>
    );
  }

  if (modo === 'wizard') {
    return (
      <Wizard catalogo={catalogo} onError={onError}
        onGuardada={() => { setModo('cargando'); cargar(); }}
        onCancelar={() => setModo(rutina || lista.length > 0 ? 'ver' : 'wizard-inicio')} />
    );
  }

  if (modo === 'entrenar') {
    return <Entrenar rutina={rutina} dia={dia} catalogo={catalogo} onError={onError} onVolver={() => setModo('ver')} />;
  }

  const diaActual = rutina?.plan.dias[dia];

  return (
    <>
      <div className="encabezado">
        <h1 className="titulo-seccion">Mi rutina</h1>
        <button className="btn btn-chico" onClick={() => setModo('wizard')}>+ Nueva rutina</button>
      </div>
      {mensaje && <div className="aviso bad">{mensaje}</div>}

      {!rutina && <p className="muted">No tenés una rutina activa. Activá una de la lista o creá una nueva.</p>}

      {rutina && (
        <>
          <section className="card">
            <h3>{rutina.plan.split}</h3>
            <p className="mid">{rutina.nombre}</p>
            <p className="muted">{rutina.plan.titulo}</p>
            {rutina.plan.avisos.map((a) => <div key={a} className="aviso warn">{a}</div>)}
          </section>

          <div className="chips scroll">
            {rutina.plan.dias.map((d, i) => (
              <button key={d.nombre} className={`chip ${i === dia ? 'activo' : ''}`} onClick={() => setDia(i)}>
                {d.nombre.split(' · ')[0]}
              </button>
            ))}
          </div>

          <section className="card">
            <div className="encabezado">
              <h3>{diaActual.nombre.split(' · ')[1]}</h3>
              <button className="btn btn-chico" onClick={() => setModo('entrenar')}>Entrenar este día</button>
            </div>
            <ul className="lista-ejercicios">
              {diaActual.ejercicios.map((p, i) => {
                const e = catalogo.get(p.id);
                if (!e) return null;
                return (
                  <li key={`${p.id}-${i}`} className="item-ejercicio">
                    <button className="item-principal" onClick={() => setDetalle({ e, p })}>
                      <Animacion ejercicio={e} animar={false} chica />
                      <span className="item-texto">
                        <strong>{e.nombre}</strong>
                        <span className="muted">
                          {p.patrones.includes('cardio') ? p.reps : `${p.series} × ${p.reps}`}
                          {p.descanso > 0 && ` · descanso ${p.descanso} s`}
                        </span>
                      </span>
                    </button>
                    <button className="btn-link" onClick={() => cambiar(i)} title="Cambiar por otro ejercicio equivalente">Cambiar</button>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}

      {lista.length > 0 && (
        <section className="card">
          <h3>Mis rutinas</h3>
          <ul className="lista">
            {lista.map((r) => (
              <li key={r.id}>
                <span>
                  <strong>{r.nombre}</strong>
                  <span className="muted"> · {formatoCorto(r.fecha)} · {r.dias} días</span>
                </span>
                <span className="botones">
                  {r.activa ? <span className="badge ok">Activa</span> : (
                    <button className="btn-link" onClick={() => activar(r.id)}>Activar</button>
                  )}
                  <button className="btn-link" onClick={() => borrar(r.id)}>Borrar</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {detalle && <EjercicioDetalle ejercicio={detalle.e} prescripcion={detalle.p} onCerrar={() => setDetalle(null)} />}
    </>
  );
}
