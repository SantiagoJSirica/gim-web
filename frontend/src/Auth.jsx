import { useState } from 'react';

async function enviar(url, cuerpo) {
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  });
  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(json.error || 'No se pudo completar la operación');
  return json;
}

export default function Auth({ onListo }) {
  const [modo, setModo] = useState('login');
  const [form, setForm] = useState({ dni: '', codigo: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const cambiar = (campo) => (e) => setForm({ ...form, [campo]: e.target.value });

  async function enviarForm(e) {
    e.preventDefault();
    setError('');
    setCargando(true);
    try {
      if (modo === 'login') {
        await enviar('/api/auth/login', { email: form.email, password: form.password });
      } else {
        await enviar('/api/auth/registro', form);
      }
      onListo();
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  const esLogin = modo === 'login';

  return (
    <div className="login">
      <form className="card login-card" onSubmit={enviarForm}>
        <div className="logo">GIM SIRICK</div>
        <h1>{esLogin ? 'Ingresá a tu cuenta' : 'Creá tu cuenta'}</h1>
        {!esLogin && (
          <>
            <p className="muted">Pedí tu código de activación en recepción.</p>
            <input className="input" inputMode="numeric" placeholder="DNI"
              value={form.dni} onChange={cambiar('dni')} />
            <input className="input" placeholder="Código de activación (ej. K7MQ-92XP)"
              value={form.codigo} onChange={cambiar('codigo')} autoComplete="off" />
          </>
        )}
        <input className="input" type="email" placeholder="Email" autoComplete="email"
          value={form.email} onChange={cambiar('email')} />
        <input className="input" type="password" placeholder="Contraseña"
          autoComplete={esLogin ? 'current-password' : 'new-password'}
          value={form.password} onChange={cambiar('password')} />
        {!esLogin && <p className="muted">Mínimo 8 caracteres.</p>}
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={cargando}>
          {cargando ? 'Un momento…' : esLogin ? 'Ingresar' : 'Crear cuenta'}
        </button>
        <button type="button" className="alt"
          onClick={() => { setModo(esLogin ? 'registro' : 'login'); setError(''); }}>
          {esLogin ? 'Soy socio y todavía no tengo cuenta' : 'Ya tengo cuenta'}
        </button>
      </form>
    </div>
  );
}