import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import useAuth from '../hooks/useAuth';
import Brand from '../components/Brand';
import ErrorState from '../components/ErrorState';
import { ROUTES } from '../routes/paths';
import { loginDestination } from '../utils/authAccess';

export default function Login() {
  const { profile, isAdmin, loading, error: sessionError, login, refreshProfile, logout, loggingOut, logoutError } = useAuth();
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { state } = useLocation();
  const { register, handleSubmit, resetField, formState: { errors, isSubmitting } } = useForm({ defaultValues: { identifier: '', password: '' } });
  const destination = loginDestination(state?.from);

  async function submit({ identifier, password }) {
    setError('');
    try { await login(identifier, password); resetField('password'); }
    catch (err) { setError(err.message || 'No se pudo iniciar sesión. Comprueba la conexión.'); }
  }

  if (loading) return <main className="container main-content" role="status">Recuperando tu sesión…</main>;
  if (sessionError) return <main className="container main-content"><ErrorState message={sessionError} onRetry={refreshProfile} />{logoutError && <ErrorState message={logoutError} />}<button className="button button-ghost" onClick={logout} disabled={loggingOut}>{loggingOut ? 'Cerrando sesión…' : 'Iniciar una nueva sesión'}</button></main>;
  if (profile && isAdmin) return <Navigate to={destination} replace />;
  if (profile) return <main className="auth-page"><section className="card form-card">
    <Brand to={ROUTES.login} />
    <h1>Acceso restringido</h1><p>Solo los administradores con sesión iniciada pueden acceder a WalkingAlive.</p>
    <p className="muted">Tu cuenta no tiene permisos de administrador. Inicia sesión con otra cuenta.</p>
    {logoutError && <ErrorState message={logoutError} />}
    <button className="button" disabled={loggingOut} onClick={logout}>{loggingOut ? 'Cerrando sesión…' : 'Cerrar sesión y cambiar de cuenta'}</button>
  </section></main>;

  return <main className="auth-page">
    <div className="auth-shell">
      <section className="auth-story" aria-label="WalkingAlive">
        <Brand to={ROUTES.login} />
        <div><p className="eyebrow">EL CAMINO CONTINÚA</p><h1>Tu próxima aventura<br />empieza aquí.</h1><p>Un lugar para organizar tus rutas, encontrar nuevos caminos y seguir caminando.</p></div>
        <svg className="auth-landscape" viewBox="0 0 540 260" fill="none" aria-hidden="true">
          <circle cx="409" cy="54" r="28" fill="#e7a663" />
          <path d="M0 210 154 33l112 132L361 78l179 150v32H0Z" fill="#a9bb9845" />
          <path d="m0 226 151-115 113 117 96-67 180 73v26H0Z" fill="#65896380" />
          <path d="m118 74 36-41 38 45-22-7-16 12-16-17Z" fill="#f4f1dd" />
          <path d="M270 260c115-53-73-56-3-96 17-10 37-12 47-27" stroke="#f0cc9a" strokeWidth="5" strokeDasharray="9 9" strokeLinecap="round" />
          <circle cx="315" cy="130" r="7" fill="#f0cc9a" />
        </svg>
        <span className="auth-story-footer">Más caminos. Más vida.</span>
      </section>
      <section className="auth-form-panel">
        <p className="eyebrow">ADMINISTRACIÓN DE WALKINGALIVE</p><h2>Inicia sesión</h2><p className="muted">Accede con tu cuenta de administrador.</p>
        <form className="auth-form" noValidate onSubmit={handleSubmit(submit)}>
          {error && <ErrorState message={error} />}
          <label htmlFor="login-identifier"><span>Email o nombre de usuario</span><input id="login-identifier" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus disabled={isSubmitting} aria-invalid={Boolean(errors.identifier)} {...register('identifier', { required: 'Introduce tu email o nombre de usuario.', validate: (value) => Boolean(value.trim()) || 'Introduce tu email o nombre de usuario.' })} />{errors.identifier && <small className="field-error">{errors.identifier.message}</small>}</label>
          <label htmlFor="login-password"><span>Contraseña</span><span className="password-input"><input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" maxLength={128} disabled={isSubmitting} aria-invalid={Boolean(errors.password)} {...register('password', { required: 'Introduce tu contraseña.' })} /><button type="button" className="password-visibility" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}>{showPassword ? 'Ocultar' : 'Mostrar'}</button></span>{errors.password && <small className="field-error">{errors.password.message}</small>}</label>
          <button className="button auth-submit" disabled={isSubmitting}>{isSubmitting ? 'Entrando…' : 'Entrar →'}</button>
        </form>
        <p className="auth-form-note">Tu sesión se mantiene al recargar esta pestaña. Puedes cerrarla cuando quieras.</p>
      </section>
    </div>
  </main>;
}
