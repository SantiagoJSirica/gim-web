import { useState } from 'react';
import { api } from './api.js';
import Logo from './Logo.jsx';

export default function Auth({ onListo }) {
  const [modo, setModo] = useState('login');
  const [form, setForm] = useState({ dni: '', codigo: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const cambiar = (campo) => (e) => setForm({ ...form, [campo]: e.target.value });
  const esLogin = modo === 'login';

  async function enviarForm(e) {
    e.preventDefault();
    setError('');
    setCargando(true);
    try {
      if (esLogin) {
        await api('/api/auth/login', { method: 'POST', body: { email: form.email, password: form.password } });
      } else {
        await api('/api/auth/registro', { method: 'POST', body: form });
      }
      onListo();
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="login">
      <form className="card login-card" onSubmit={enviarForm}>
        <div className="logo-login"><Logo tamano={96} /></div>
        <h1>{esLogin ? 'Ingresá a tu cuenta' : 'Creá tu cuenta'}</h1>
        {!esLogin && (
          <>
            <p className="muted">Pedí tu código de activación en recepción.</p>
            <input className="input" inputMode="numeric" placeholder="DNI" value={form.dni} onChange={cambiar('dni')} />
            <input className="input" placeholder="Código de activación (ej. K7MQ-92XP)" value={form.codigo}
              onChange={cambiar('codigo')} autoComplete="off" />
          </>
        )}
        <input className="input" type="email" placeholder="Email" autoComplete="email" value={form.email} onChange={cambiar('email')} />
        <input className="input" type="password" placeholder="Contraseña"
          autoComplete={esLogin ? 'current-password' : 'new-password'} value={form.password} onChange={cambiar('password')} />
        {!esLogin && <p className="muted">Mínimo 8 caracteres.</p>}
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={cargando}>
          {cargando ? 'Un momento…' : esLogin ? 'Ingresar' : 'Crear cuenta'}
        </button>
        <button type="button" className="alt" onClick={() => { setModo(esLogin ? 'registro' : 'login'); setError(''); }}>
          {esLogin ? 'Soy socio y todavía no tengo cuenta' : 'Ya tengo cuenta'}
        </button>
      </form>
    </div>
  );
}
