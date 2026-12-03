import React, { useState } from 'react';

export default function RegistrationScreen({ onRegister, onBack, onLogin, onSuccess }: any) {
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const registrar = async () => {
    setError('');
    if (!nombre.trim()) { setError('Escriba su nombre'); return; }
    if (!telefono.trim()) { setError('Escriba su teléfono'); return; }
    if (password.length < 6) { setError('La contraseña debe tener mínimo 6 caracteres'); return; }

    setCargando(true);
    try {
      const usuario = {
        nombre: nombre.trim(),
        telefono: telefono.trim(),
        password: password,
        tipo: 'driver',
        creado: new Date().toISOString(),
      };
      // Guardar simple por el momento
      localStorage.setItem('foke_usuario', JSON.stringify(usuario));
      localStorage.setItem('foke_telefono', telefono.trim());

      if (onRegister) onRegister(usuario);
      if (onSuccess) onSuccess(usuario);
      // Si no hay función, ir al inicio
      if (!onRegister && !onSuccess) {
        window.location.href = '/';
      }
    } catch (e: any) {
      setError('Hubo un error, intente de nuevo');
    }
    setCargando(false);
  };

  return (
    <div style={{ maxWidth: 420, margin: '0 auto', padding: 20, fontFamily: 'sans-serif' }}>
      <h2 style={{ textAlign: 'center' }}>Crear cuenta - Foke Drivers</h2>
      <p style={{ textAlign: 'center', color: '#666', fontSize: 14 }}>Solo nombre, teléfono y contraseña</p>

      <label>Nombre completo</label>
      <input
        value={nombre}
        onChange={e => setNombre(e.target.value)}
        placeholder="Ej: Juan Pérez"
        style={{ width: '100%', padding: 12, margin: '6px 0 14px', borderRadius: 10, border: '1px solid #ccc' }}
      />

      <label>Teléfono</label>
      <input
        value={telefono}
        onChange={e => setTelefono(e.target.value)}
        placeholder="809-000-0000"
        inputMode="tel"
        style={{ width: '100%', padding: 12, margin: '6px 0 14px', borderRadius: 10, border: '1px solid #ccc' }}
      />

      <label>Contraseña</label>
      <input
        type="password"
        value={password}
        onChange={e => setPassword(e.target.value)}
        placeholder="Mínimo 6 caracteres"
        style={{ width: '100%', padding: 12, margin: '6px 0 14px', borderRadius: 10, border: '1px solid #ccc' }}
      />

      {error ? <p style={{ color: 'red', textAlign: 'center' }}>{error}</p> : null}

      <button
        onClick={registrar}
        disabled={cargando}
        style={{ width: '100%', padding: 14, borderRadius: 12, background: '#111', color: '#fff', fontSize: 16, border: 'none' }}
      >
        {cargando ? 'Creando...' : 'Crear cuenta y Entrar'}
      </button>

      <button
        onClick={() => { if (onBack) onBack(); if (onLogin) onLogin(); }}
        style={{ width: '100%', padding: 12, marginTop: 10, background: 'transparent', border: 'none', color: '#111', textDecoration: 'underline' }}
      >
        Ya tengo cuenta, Entrar
      </button>
    </div>
  );
}
