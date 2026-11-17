import { ESTADOS } from './Dashboard.jsx';
import { formatoCorto } from './fechas.js';

const pesos = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

export default function Pagos({ datos }) {
  const { socio, pagos } = datos;
  const estado = ESTADOS[socio.estado];

  return (
    <>
      <h1 className="titulo-seccion">Pagos</h1>
      <div className="grid">
        <section className="card">
          <h3>Mi plan</h3>
          <p className="mid">{socio.plan}</p>
          <p className="big precio">{pesos.format(Number(socio.precio))}</p>
          <span className={`badge ${estado.clase}`}>{estado.texto}</span>
          {socio.vence && <p className="muted">Vence el {formatoCorto(socio.vence)}</p>}
        </section>

        <section className="card span-2">
          <h3>Pago online</h3>
          <p className="mid">Próximamente</p>
          <p className="muted">
            Vas a poder pagar tu cuota con Mercado Pago desde acá, y tu vencimiento se va a actualizar solo.
            Por ahora, aboná en recepción.
          </p>
          <button className="btn" disabled>Pagar con Mercado Pago</button>
        </section>

        <section className="card span-full">
          <h3>Historial de pagos</h3>
          {pagos.length === 0 ? (
            <p className="muted">Todavía no hay pagos registrados.</p>
          ) : (
            <ul className="lista">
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
    </>
  );
}
