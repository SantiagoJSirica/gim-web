import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import Calendario from './Calendario.jsx';
import { parseFecha, formatoCorto, aClave, inicioSemana } from './fechas.js';

const ESTADOS = {
  al_dia: { texto: 'Al día', clase: 'ok' },
  por_vencer: { texto: 'Por vencer', clase: 'warn' },
  vencida: { texto: 'Cuota vencida', clase: 'bad' },
  sin_pagos: { texto: 'Sin pagos', clase: 'bad' },
};

const pesos = new Intl.NumberFormat('es-AR', {
  style: 'currency', currency: 'ARS', maximumFractionDigits: 0,
});

export default function Dashboard({ datos, onSalir }) {
  const { socio, ingresos, pagos } = datos;
  const hoy = parseFecha(socio.hoy);
  const estado = ESTADOS[socio.estado];
  const diasAsistidos = new Set(ingresos.map((i) => i.dia));

  // Asistencias del mes actual
  const mesActual = aClave(hoy).slice(0, 7);
  const asistenciasMes = ingresos.filter((i) => i.dia.startsWith(mesActual)).length;

  // Últimas 8 semanas (lunes a domingo), la última es la semana en curso
  const lunesActual = inicioSemana(hoy);
  const semanas = Array.from({ length: 8 }, (_, i) => {
    const desde = new Date(lunesActual);
    desde.setDate(desde.getDate() - 7 * (7 - i));
    const hasta = new Date(desde);
    hasta.setDate(hasta.getDate() + 6);
    const cantidad = ingresos.filter((x) => {
      const f = parseFecha(x.dia);
      return f >= desde && f <= hasta;
    }).length;
    return {
      semana: desde.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }),
      cantidad,
    };
  });
  const promedio = (semanas.slice(-4).reduce((a, s) => a + s.cantidad, 0) / 4).toFixed(1);

  let textoDias = 'Sin cuota registrada';
  if (socio.diasRestantes !== null) {
    if (socio.diasRestantes < 0) textoDias = `Venció hace ${-socio.diasRestantes} días`;
    else if (socio.diasRestantes === 0) textoDias = 'Vence hoy';
    else textoDias = `${socio.diasRestantes} días restantes`;
  }

  return (
    <div className="container">
      <div className="demo-banner">
        Modo demostración: acceso solo por DNI (se reemplaza por login real en el Paso 3)
      </div>

      <header className="topbar">
        <div>
          <div className="logo">GIM SIRICK</div>
          <h1>Hola, {socio.nombre}</h1>
        </div>
        <button className="btn-link" onClick={onSalir}>Salir</button>
      </header>

      <div className="grid">
        <section className="card">
          <h3>Mi cuota</h3>
          <span className={`badge ${estado.clase}`}>{estado.texto}</span>
          <p className="mid">{textoDias}</p>
          <p className="muted">
            Plan {socio.plan}
            {socio.vence && ` · vence ${formatoCorto(socio.vence)}`}
          </p>
        </section>

        <section className="card">
          <h3>Este mes</h3>
          <p className="big">{asistenciasMes}</p>
          <p className="muted">días entrenados</p>
        </section>

        <section className="card">
          <h3>Frecuencia</h3>
          <p className="big">{promedio}</p>
          <p className="muted">entrenamientos por semana (últimas 4)</p>
        </section>

        <section className="card">
          <h3>Mis asistencias</h3>
          <Calendario hoy={hoy} diasAsistidos={diasAsistidos} />
        </section>

        <section className="card span-2">
          <h3>Frecuencia semanal</h3>
          <div style={{ height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={semanas}>
                <XAxis dataKey="semana" tick={{ fill: '#9a9a9a', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#9a9a9a', fontSize: 12 }} axisLine={false} tickLine={false} width={24} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                  contentStyle={{ background: '#1e1e1e', border: '1px solid #2a2a2a', borderRadius: 8 }}
                  formatter={(v) => [v, 'Entrenamientos']}
                  labelFormatter={(l) => `Semana del ${l}`}
                />
                <Bar dataKey="cantidad" fill="#ff5a1f" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card span-full">
          <h3>Últimos pagos</h3>
          {pagos.length === 0 ? (
            <p className="muted">Todavía no hay pagos registrados.</p>
          ) : (
            <ul className="pagos">
              {pagos.map((p, i) => (
                <li key={i}>
                  <span>{formatoCorto(p.fecha)}</span>
                  <strong>{pesos.format(Number(p.monto))}</strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}