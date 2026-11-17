import { aClave } from './fechas.js';

const SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export default function Calendario({ hoy, diasAsistidos }) {
  const anio = hoy.getFullYear();
  const mes = hoy.getMonth();
  const offset = (new Date(anio, mes, 1).getDay() + 6) % 7; // lunes = 0
  const totalDias = new Date(anio, mes + 1, 0).getDate();
  const nombreMes = hoy.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });

  const celdas = [];
  for (let i = 0; i < offset; i++) {
    celdas.push(<div key={`v${i}`} className="cal-dia vacio" />);
  }
  for (let d = 1; d <= totalDias; d++) {
    const clases = ['cal-dia'];
    if (diasAsistidos.has(aClave(new Date(anio, mes, d)))) clases.push('asistio');
    if (d === hoy.getDate()) clases.push('hoy');
    celdas.push(<div key={d} className={clases.join(' ')}>{d}</div>);
  }

  return (
    <div>
      <p className="muted cal-mes">{nombreMes}</p>
      <div className="cal">
        {SEMANA.map((s) => <div key={s} className="cal-semana">{s}</div>)}
        {celdas}
      </div>
    </div>
  );
}
