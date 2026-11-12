import { useEffect, useState } from 'react';
import Dashboard from './Dashboard.jsx';
import Auth from './Auth.jsx';

export default function App() {
  const [estado, setEstado] = useState('cargando'); // cargando | afuera | adentro
  const [datos, setDatos] = useState(null);

  async function cargar() {
    try {
      const resp = await fetch('/api/mi/resumen');
      if (!resp.ok) {
        setEstado('afuera');
        return;
      }
      setDatos(await resp.json());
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
  if (estado === 'adentro') {
    return <Dashboard datos={datos} onSalir={salir} />;
  }
  return <Auth onListo={cargar} />;
}