'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  async function manejarLogin(e) {
    e.preventDefault();
    setError('');
    setCargando(true);

    try {
      const respuesta = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      const data = await respuesta.json();

      if (!respuesta.ok || !data.ok) {
        setError(data.error || 'No se pudo iniciar sesión.');
        return;
      }

      router.push('/admin/importar');
      router.refresh();
    } catch {
      setError('Error de conexión al intentar iniciar sesión.');
    } finally {
      setCargando(false);
    }
  }

  return (
    <main className="contenedor">
      <section className="panel-card caja-login">
        <h1>Acceso Administrador</h1>
        <p className="panel-subtitulo">
          Ingresa tu contraseña para administrar el catálogo, el archivo Excel y las imágenes.
        </p>

        <form onSubmit={manejarLogin} className="formulario-admin">
          <label className="campo-form">
            <span>Contraseña de administrador</span>
            <input
              type="password"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ingresa tu contraseña"
            />
          </label>

          {error && <p className="mensaje-error">{error}</p>}

          <button type="submit" className="boton-primario boton-ancho" disabled={cargando}>
            {cargando ? 'Verificando...' : 'Ingresar al Panel'}
          </button>
        </form>

        <Link href="/" className="boton-secundario boton-ancho">
          ← Volver al catálogo público
        </Link>
      </section>
    </main>
  );
}