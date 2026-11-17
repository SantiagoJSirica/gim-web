import { useEffect, useState } from 'react';
import { api } from './api.js';
import Auth from './Auth.jsx';
import Dashboard from './Dashboard.jsx';
import Rutina from './Rutina.jsx';
import Ejercicios from './Ejercicios.jsx';
import Progreso from './Progreso.jsx';
import Pagos from './Pagos.jsx';

const SECCIONES = [
  { id: 'inicio', texto: 'Inicio', icono: '⌂' },
  { id: 'rutina', texto: 'Rutina', icono: '◆' },
  { id: 'ejercicios', texto: 'Ejercicios', icono: '☰' },
  { id: 'progreso', texto: 'Progreso', icono: '↗' },
  { id: 'pagos', texto: 'Pagos', icono: '$' },
];

function leerSeccion() {
  try {
    const s = localStorage.getItem('seccion');
    return SECCIONES.some((x) => x.id === s) ? s : 'inicio';
  } catch {
    return 'inicio';
  }
}

export default function App() {
  const [estado, setEstado] = useState('cargando'); // cargando | afuera | adentro
  const [datos, setDatos] = useState(null);
  const [catalogo, setCatalogo] = useState(new Map());
  const [seccion, setSeccionState] = useState(leerSeccion);

  function setSeccion(s) {
    setSeccionState(s);
    try { localStorage.setItem('seccion', s); } catch { /* sin almacenamiento: no pasa nada */ }
    window.scrollTo(0, 0);
  }

  async function cargar() {
    try {
      const [resumen, ejercicios] = await Promise.all([api('/api/mi/resumen'), api('/api/ejercicios')]);
      setDatos(resumen);
      setCatalogo(new Map(ejercicios.map((e) => [e.id, e])));
      setEstado('adentro');
    } catch {
      setEstado('afuera');
    }
  }

  useEffect(() => { cargar(); }, []);

  async function salir() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setDatos(null);
    setEstado('afuera');
  }

  if (estado === 'cargando') {
    return <div className="login"><p className="muted">Cargando…</p></div>;
  }
  if (estado === 'afuera') {
    return <Auth onListo={cargar} />;
  }

  // Si la sesión vence mientras navega, vuelve al login
  const alExpirar = (err) => { if (err?.status === 401) setEstado('afuera'); };

  return (
    <div className="app">
      <header className="topbar">
        <div className="logo">GIM SIRICK</div>
        <nav className="nav-desktop">
          {SECCIONES.map((s) => (
            <button key={s.id} className={`nav-btn ${seccion === s.id ? 'activo' : ''}`} onClick={() => setSeccion(s.id)}>
              {s.texto}
            </button>
          ))}
        </nav>
        <div className="usuario">
          <span className="muted">{datos.socio.nombre}</span>
          <button className="btn-link" onClick={salir}>Salir</button>
        </div>
      </header>

      <main className="container">
        {seccion === 'inicio' && <Dashboard datos={datos} onIr={setSeccion} />}
        {seccion === 'rutina' && <Rutina catalogo={catalogo} onError={alExpirar} />}
        {seccion === 'ejercicios' && <Ejercicios catalogo={catalogo} />}
        {seccion === 'progreso' && <Progreso catalogo={catalogo} onError={alExpirar} onIr={setSeccion} />}
        {seccion === 'pagos' && <Pagos datos={datos} />}
      </main>

      <nav className="nav-movil">
        {SECCIONES.map((s) => (
          <button key={s.id} className={`nav-movil-btn ${seccion === s.id ? 'activo' : ''}`} onClick={() => setSeccion(s.id)}>
            <span className="nav-icono">{s.icono}</span>
            <span>{s.texto}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
