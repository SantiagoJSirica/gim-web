import { useEffect, useState } from 'react';

export const EQUIPO = {
  barra: 'Barra', mancuernas: 'Mancuernas', maquina: 'Máquina', polea: 'Polea',
  peso_corporal: 'Peso corporal', bandas: 'Bandas', kettlebell: 'Pesa rusa',
};

// Alterna las 2 fotos del ejercicio (inicio y final) para mostrar el movimiento
export function Animacion({ ejercicio, animar = true, chica = false }) {
  const [cuadro, setCuadro] = useState(0);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!animar) return undefined;
    const t = setInterval(() => setCuadro((c) => 1 - c), 800);
    return () => clearInterval(t);
  }, [animar]);

  if (error) {
    return <div className={`anim ${chica ? 'chica' : ''} anim-error`}>{ejercicio.nombre}</div>;
  }
  return (
    <div className={`anim ${chica ? 'chica' : ''}`}>
      <img src={ejercicio.imagenes[animar ? cuadro : 0]} alt={ejercicio.nombre} loading="lazy" onError={() => setError(true)} />
    </div>
  );
}

// Ventana con todo el detalle de un ejercicio. "prescripcion" son las series de la rutina (opcional).
export default function EjercicioDetalle({ ejercicio, prescripcion, onCerrar }) {
  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [onCerrar]);

  return (
    <div className="modal-fondo" onClick={onCerrar}>
      <div className="modal" role="dialog" aria-label={ejercicio.nombre} onClick={(e) => e.stopPropagation()}>
        <button className="modal-cerrar" onClick={onCerrar} aria-label="Cerrar">✕</button>
        <Animacion ejercicio={ejercicio} />
        <h2>{ejercicio.nombre}</h2>
        <div className="chips">
          <span className="chip activo">{ejercicio.grupo}</span>
          {ejercicio.secundarios.map((m) => <span key={m} className="chip">{m}</span>)}
          <span className="chip">{EQUIPO[ejercicio.equipo]}</span>
        </div>

        {prescripcion && (
          <div className="prescripcion">
            <div><strong>{prescripcion.series}</strong><span className="muted">series</span></div>
            <div><strong>{prescripcion.reps}</strong><span className="muted">repeticiones</span></div>
            <div><strong>{prescripcion.descanso ? `${prescripcion.descanso} s` : '—'}</strong><span className="muted">descanso</span></div>
          </div>
        )}

        <p>{ejercicio.descripcion}</p>
        <h3 className="subtitulo">Cómo hacerlo</h3>
        <ol className="indicaciones">
          {ejercicio.indicaciones.map((t) => <li key={t}>{t}</li>)}
        </ol>
        <p className="credito">Imágenes: Free Exercise DB (dominio público)</p>
      </div>
    </div>
  );
}
