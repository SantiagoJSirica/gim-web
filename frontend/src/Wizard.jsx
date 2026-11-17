import { useEffect, useState } from 'react';
import { api } from './api.js';

// Misma regla que el backend: ¿se cumple la condición "si"?
const cumple = (si, r) => !si || Object.entries(si).every(([k, vals]) => vals.includes(r[k]));

export default function Wizard({ catalogo, onGuardada, onCancelar, onError }) {
  const [preguntas, setPreguntas] = useState(null);
  const [respuestas, setRespuestas] = useState({});
  const [paso, setPaso] = useState(0);
  const [vista, setVista] = useState(null); // rutina generada (vista previa)
  const [nombre, setNombre] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    api('/api/rutinas/preguntas').then(setPreguntas).catch((e) => { setError(e.message); onError(e); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!preguntas) return <p className="muted">{error || 'Cargando preguntas…'}</p>;

  // El árbol: solo se muestran las preguntas cuya condición se cumple
  const visibles = preguntas.filter((p) => cumple(p.si, respuestas));
  const actual = visibles[paso];
  const opciones = actual ? actual.opciones.filter((o) => cumple(o.si, respuestas)) : [];

  // Al responder, se borran las respuestas de las preguntas siguientes
  // (cambiar una respuesta puede abrir o cerrar ramas del árbol)
  function responder(valor) {
    const nuevas = {};
    for (const p of preguntas) {
      if (p.id === actual.id) break;
      if (respuestas[p.id] !== undefined) nuevas[p.id] = respuestas[p.id];
    }
    nuevas[actual.id] = valor;
    setRespuestas(nuevas);
    return nuevas;
  }

  function elegirUnica(valor) {
    const nuevas = responder(valor);
    avanzar(nuevas);
  }

  function alternarMultiple(op) {
    const actuales = respuestas[actual.id] ?? [];
    let lista;
    if (op.exclusiva) lista = actuales.includes(op.valor) ? [] : [op.valor];
    else if (actuales.includes(op.valor)) lista = actuales.filter((v) => v !== op.valor);
    else lista = [...actuales.filter((v) => !opciones.find((o) => o.valor === v)?.exclusiva), op.valor];
    if (actual.max && lista.length > actual.max) return;
    const nuevas = { ...respuestas, [actual.id]: lista };
    setRespuestas(nuevas);
  }

  async function avanzar(r = respuestas) {
    setRespuestas(r);
    const visiblesNuevas = preguntas.filter((p) => cumple(p.si, r));
    if (paso + 1 < visiblesNuevas.length) {
      setPaso(paso + 1);
      return;
    }
    // Última pregunta: pedir la vista previa al servidor
    setCargando(true);
    setError('');
    try {
      setVista(await api('/api/rutinas/vista-previa', { method: 'POST', body: { respuestas: r } }));
    } catch (e) {
      setError(e.message);
      onError(e);
    } finally {
      setCargando(false);
    }
  }

  async function guardar() {
    setCargando(true);
    setError('');
    try {
      await api('/api/rutinas', { method: 'POST', body: { nombre, respuestas } });
      onGuardada();
    } catch (e) {
      setError(e.message);
      onError(e);
      setCargando(false);
    }
  }

  if (vista) {
    return (
      <div className="wizard">
        <h1 className="titulo-seccion">Tu rutina está lista</h1>
        <section className="card">
          <h3>{vista.split}</h3>
          <p className="mid">{vista.titulo}</p>
          {vista.avisos.map((a) => <div key={a} className="aviso warn">{a}</div>)}
          {vista.dias.map((d) => (
            <div key={d.nombre} className="preview-dia">
              <strong>{d.nombre}</strong>
              <p className="muted">
                {d.ejercicios.map((e) => `${catalogo.get(e.id)?.nombre ?? e.id} (${e.series}×${e.reps})`).join(' · ')}
              </p>
            </div>
          ))}
          <input className="input" placeholder={`Nombre (opcional): ${vista.titulo}`} value={nombre}
            onChange={(e) => setNombre(e.target.value)} maxLength={80} />
          {error && <p className="error">{error}</p>}
          <div className="botones">
            <button className="btn" onClick={guardar} disabled={cargando}>{cargando ? 'Guardando…' : 'Guardar y activar'}</button>
            <button className="btn-link" onClick={() => { setVista(null); setPaso(0); setRespuestas({}); }}>Empezar de nuevo</button>
          </div>
        </section>
      </div>
    );
  }

  const seleccion = respuestas[actual.id];
  const progreso = Math.round((paso / visibles.length) * 100);

  return (
    <div className="wizard">
      <div className="wizard-top">
        <button className="btn-link" onClick={paso === 0 ? onCancelar : () => setPaso(paso - 1)}>
          {paso === 0 ? 'Cancelar' : '← Atrás'}
        </button>
        <span className="muted">Pregunta {paso + 1} de {visibles.length}</span>
      </div>
      <div className="barra"><div style={{ width: `${progreso}%` }} /></div>

      <h1 className="titulo-seccion">{actual.titulo}</h1>
      {actual.ayuda && <p className="muted">{actual.ayuda}</p>}

      <div className="opciones">
        {opciones.map((op) => {
          const elegida = actual.tipo === 'unica' ? seleccion === op.valor : (seleccion ?? []).includes(op.valor);
          return (
            <button key={op.valor} className={`opcion ${elegida ? 'elegida' : ''}`}
              onClick={() => (actual.tipo === 'unica' ? elegirUnica(op.valor) : alternarMultiple(op))}
              disabled={cargando}>
              <strong>{op.texto}</strong>
              {op.detalle && <span className="muted">{op.detalle}</span>}
            </button>
          );
        })}
      </div>

      {actual.tipo === 'multiple' && (
        <button className="btn" disabled={cargando || (!actual.opcional && !(seleccion?.length > 0))}
          onClick={() => avanzar({ ...respuestas, [actual.id]: seleccion ?? [] })}>
          {cargando ? 'Armando tu rutina…' : (seleccion?.length > 0 || !actual.opcional ? 'Siguiente' : 'Seguir sin elegir')}
        </button>
      )}
      {cargando && actual.tipo === 'unica' && <p className="muted">Armando tu rutina…</p>}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
