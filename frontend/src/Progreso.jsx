import { useEffect, useMemo, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { api } from './api.js';
import { formatoCorto, formatoDiaMes } from './fechas.js';

export default function Progreso({ catalogo, onError, onIr }) {
  const [datos, setDatos] = useState(null);
  const [historial, setHistorial] = useState([]);
  const [elegido, setElegido] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api('/api/rutinas/progreso'), api('/api/rutinas/historial')])
      .then(([p, h]) => { setDatos(p); setHistorial(h); })
      .catch((e) => { setError(e.message); onError(e); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Ejercicios con registros (sin cardio), ordenados por nombre
  const ejercicios = useMemo(() => {
    if (!datos) return [];
    const ids = [...new Set(datos.map((d) => d.ejercicioId))]
      .filter((id) => catalogo.get(id) && catalogo.get(id).grupo !== 'Cardio');
    return ids.map((id) => catalogo.get(id)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [datos, catalogo]);

  if (!datos) return <p className="muted">{error || 'Cargando…'}</p>;

  if (datos.length === 0) {
    return (
      <section className="card vacio">
        <h1 className="titulo-seccion">Todavía no hay registros</h1>
        <p className="muted">Cuando guardes tu primer entrenamiento, acá vas a ver cómo evolucionan tus pesos.</p>
        <button className="btn" onClick={() => onIr('rutina')}>Ir a mi rutina</button>
      </section>
    );
  }

  const id = elegido || ejercicios[0]?.id;
  const puntos = datos.filter((d) => d.ejercicioId === id).map((d) => ({ ...d, etiqueta: formatoDiaMes(d.fecha) }));
  const mejor = puntos.length ? Math.max(...puntos.map((p) => p.pesoMax)) : 0;
  const primero = puntos[0]?.pesoMax ?? 0;
  const ultimo = puntos.at(-1)?.pesoMax ?? 0;
  const nombreDia = (h) => `Día ${h.dia + 1}`;

  return (
    <>
      <h1 className="titulo-seccion">Mi progreso</h1>
      <div className="grid">
        <section className="card">
          <h3>Entrenamientos registrados</h3>
          <p className="big">{new Set(historial.map((h) => h.fecha)).size}</p>
          <p className="muted">días con series cargadas</p>
        </section>
        <section className="card">
          <h3>Mejor marca</h3>
          <p className="big">{mejor} <span className="unidad">kg</span></p>
          <p className="muted">{catalogo.get(id)?.nombre}</p>
        </section>
        <section className="card">
          <h3>Diferencia</h3>
          <p className="big">{ultimo - primero >= 0 ? '+' : ''}{Math.round((ultimo - primero) * 10) / 10} <span className="unidad">kg</span></p>
          <p className="muted">desde el primer registro</p>
        </section>

        <section className="card span-full">
          <div className="encabezado">
            <h3>Peso máximo por sesión</h3>
            <select className="input selector" value={id} onChange={(e) => setElegido(e.target.value)}>
              {ejercicios.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select>
          </div>
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={puntos}>
                <CartesianGrid stroke="#2a2a2a" vertical={false} />
                <XAxis dataKey="etiqueta" tick={{ fill: '#9a9a9a', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#9a9a9a', fontSize: 12 }} axisLine={false} tickLine={false} width={36} />
                <Tooltip
                  contentStyle={{ background: '#1e1e1e', border: '1px solid #2a2a2a', borderRadius: 8 }}
                  formatter={(v, n) => [n === 'pesoMax' ? `${v} kg` : v, n === 'pesoMax' ? 'Peso máximo' : n]}
                />
                <Line type="monotone" dataKey="pesoMax" stroke="#74acdf" strokeWidth={3} dot={{ r: 4, fill: '#ffffff' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card span-full">
          <h3>Últimos entrenamientos</h3>
          <ul className="lista">
            {historial.map((h) => (
              <li key={`${h.fecha}-${h.idRutina}-${h.dia}`}>
                <span>{formatoCorto(h.fecha)} · {nombreDia(h)}</span>
                <span className="muted">{h.ejercicios} ejercicios · {h.series} series</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
