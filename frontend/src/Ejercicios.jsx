import { useMemo, useState } from 'react';
import EjercicioDetalle, { Animacion, EQUIPO } from './EjercicioDetalle.jsx';

const normalizar = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function Ejercicios({ catalogo }) {
  const todos = useMemo(() => [...catalogo.values()], [catalogo]);
  const grupos = useMemo(() => [...new Set(todos.map((e) => e.grupo))], [todos]);
  const [grupo, setGrupo] = useState('');
  const [equipo, setEquipo] = useState('');
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(null);

  const lista = todos.filter((e) =>
    (!grupo || e.grupo === grupo) &&
    (!equipo || e.equipo === equipo) &&
    (!texto || normalizar(e.nombre).includes(normalizar(texto)))
  );

  return (
    <>
      <h1 className="titulo-seccion">Biblioteca de ejercicios</h1>
      <div className="filtros">
        <input className="input" placeholder="Buscar ejercicio…" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <select className="input" value={equipo} onChange={(e) => setEquipo(e.target.value)}>
          <option value="">Todo el equipamiento</option>
          {Object.entries(EQUIPO).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </div>
      <div className="chips scroll">
        <button className={`chip ${grupo === '' ? 'activo' : ''}`} onClick={() => setGrupo('')}>Todos</button>
        {grupos.map((g) => (
          <button key={g} className={`chip ${grupo === g ? 'activo' : ''}`} onClick={() => setGrupo(g)}>{g}</button>
        ))}
      </div>

      {lista.length === 0 && <p className="muted">No hay ejercicios con esos filtros.</p>}
      <div className="grid-ejercicios">
        {lista.map((e) => (
          <button key={e.id} className="card ejercicio-card" onClick={() => setAbierto(e)}>
            <Animacion ejercicio={e} animar={false} />
            <strong>{e.nombre}</strong>
            <span className="muted">{e.grupo} · {EQUIPO[e.equipo]}</span>
          </button>
        ))}
      </div>
      <p className="credito">Imágenes: Free Exercise DB (dominio público)</p>

      {abierto && <EjercicioDetalle ejercicio={abierto} onCerrar={() => setAbierto(null)} />}
    </>
  );
}
