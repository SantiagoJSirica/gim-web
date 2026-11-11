import { useState } from 'react';
import Dashboard from './Dashboard.jsx';

export default function App() {
  const [dni, setDni] = useState('');
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  async function ingresar(e) {
    e.preventDefault();
    setError('');
    setCargando(true);
    try {
      const resp = await fetch(`/api/socios/${dni.trim()}/resumen`);
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'No se pudo cargar');
      setDatos(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  if (datos) {
    return <Dashboard datos={datos} onSalir={() => { setDatos(null); setDni(''); }} />;
  }

  return (
    <div className="login">
      <form className="card login-card" onSubmit={ingresar}>
        <div className="logo">GIM SIRICK</div>
        <h1>Ingresá a tu cuenta</h1>
        <p className="muted">Modo demostración: ingresá un DNI de prueba (ej. 90000001)</p>
        <input
          className="input"
          inputMode="numeric"
          placeholder="DNI"
          value={dni}
          onChange={(e) => setDni(e.target.value)}
        />
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={cargando || dni.trim() === ''}>
          {cargando ? 'Cargando…' : 'Ingresar'}
        </button>
      </form>
    </div>
  );
}