import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LogIn,
  Lock,
  AlertTriangle,
  Eye,
  EyeOff,
  Clock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { validarEmail, validarRequerido } from '../utils/validators';
import CaptchaBox from '../components/common/CaptchaBox';
import FormField from '../components/common/FormField';

/**
 * Formatea segundos en formato mm:ss para el temporizador de bloqueo.
 * @param {number} totalSegundos Segundos restantes.
 * @returns {string} Tiempo formateado.
 */
function formatearCuentaRegresiva(totalSegundos) {
  const mins = Math.floor(totalSegundos / 60);
  const secs = totalSegundos % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Página de inicio de sesión con validación de campos, CAPTCHA dinámico,
 * control de intentos fallidos y cuenta regresiva en vivo ante bloqueo (HTTP 423).
 * @returns {JSX.Element}
 */
export default function LoginPage() {
  const navigate = useNavigate();
  const { user, login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [captchaData, setCaptchaData] = useState({ captchaId: '', captchaTexto: '' });
  const [refreshCaptcha, setRefreshCaptcha] = useState(0);

  const [erroresCampo, setErroresCampo] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [intentosRestantes, setIntentosRestantes] = useState(null);
  const [segundosBloqueo, setSegundosBloqueo] = useState(0);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    if (segundosBloqueo <= 0) return undefined;

    const timer = setInterval(() => {
      setSegundosBloqueo((prev) => {
        if (prev <= 1) {
          setErrorGeneral('');
          setRefreshCaptcha((n) => n + 1);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [segundosBloqueo]);

  const validarFormulario = () => {
    const nuevosErrores = {};
    if (!validarRequerido(email, 1)) {
      nuevosErrores.email = 'El correo electrónico es obligatorio.';
    } else if (!validarEmail(email)) {
      nuevosErrores.email = 'Ingresa un correo electrónico válido.';
    }

    if (!validarRequerido(password, 1)) {
      nuevosErrores.password = 'La contraseña es obligatoria.';
    }

    if (!captchaData.captchaId || !captchaData.captchaTexto?.trim()) {
      nuevosErrores.captcha = 'Resuelve el código CAPTCHA para continuar.';
    }

    setErroresCampo(nuevosErrores);
    return Object.keys(nuevosErrores).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (segundosBloqueo > 0) return;

    setErrorGeneral('');
    setIntentosRestantes(null);

    if (!validarFormulario()) return;

    setCargando(true);
    try {
      await login(email.trim(), password, captchaData.captchaId, captchaData.captchaTexto.trim());
      navigate('/', { replace: true });
    } catch (err) {
      const status = err?.status || err?.response?.status;
      const payload = err?.data || err?.payload || err || {};
      const segRest = Number(payload?.segundosRestantes ?? err?.segundosRestantes ?? 0);
      const intRest = payload?.intentosRestantes ?? err?.intentosRestantes;

      const mensajeError = payload?.error || payload?.message || err?.message;

      if (status === 423 || segRest > 0) {
        setSegundosBloqueo(segRest > 0 ? segRest : 120);
        setIntentosRestantes(0);
        setErrorGeneral(
          mensajeError ||
            'Cuenta bloqueada temporalmente por exceder 3 intentos fallidos.'
        );
      } else if (status === 401) {
        if (intRest !== undefined && intRest !== null) {
          setIntentosRestantes(Number(intRest));
        }
        setErrorGeneral(mensajeError || 'Credenciales incorrectas.');
      } else {
        setErrorGeneral(mensajeError || 'No se pudo iniciar sesión.');
      }

      setCaptchaData((prev) => ({ ...prev, captchaTexto: '' }));
      setRefreshCaptcha((n) => n + 1);
    } finally {
      setCargando(false);
    }
  };

  return (
    <div style={{ maxWidth: '500px', margin: '1.5rem auto' }}>
      <div className="page-header" style={{ textAlign: 'center', marginBottom: '1.25rem', justifyContent: 'center' }}>
        <div>
          <h1 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <LogIn size={26} />
            Iniciar Sesión
          </h1>
          <p style={{ color: '#6b7280', marginTop: '0.35rem' }}>
            Ingresa a tu cuenta de Artesanías Online para realizar pedidos y dar seguimiento a tus compras.
          </p>
        </div>
      </div>

      {segundosBloqueo > 0 && (
        <div
          className="alert alert-error"
          role="alert"
          style={{
            borderWidth: '2px',
            marginBottom: '1rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
            <Lock size={20} />
            <span>Cuenta bloqueada temporalmente (3 intentos fallidos)</span>
          </div>
          <p style={{ margin: 0 }}>{errorGeneral}</p>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontWeight: 700,
              fontSize: '1.05rem',
            }}
          >
            <Clock size={18} />
            <span>
              Desbloqueo automático en: {formatearCuentaRegresiva(segundosBloqueo)} ({segundosBloqueo}s)
            </span>
          </div>
        </div>
      )}

      {errorGeneral && segundosBloqueo <= 0 && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <div>{errorGeneral}</div>
              {intentosRestantes !== null && (
                <div style={{ marginTop: '0.25rem', fontWeight: 600 }}>
                  Intentos restantes antes del bloqueo: {intentosRestantes}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <form onSubmit={handleSubmit} noValidate>
          <FormField label="Correo electrónico" error={erroresCampo.email} required>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (erroresCampo.email) setErroresCampo((prev) => ({ ...prev, email: '' }));
              }}
              placeholder="ejemplo@artesanias.bo"
              autoComplete="email"
              disabled={cargando || segundosBloqueo > 0}
            />
          </FormField>

          <FormField label="Contraseña" error={erroresCampo.password} required>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                type={mostrarPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (erroresCampo.password) setErroresCampo((prev) => ({ ...prev, password: '' }));
                }}
                placeholder="Ingresa tu contraseña"
                autoComplete="current-password"
                disabled={cargando || segundosBloqueo > 0}
                style={{ paddingRight: '2.75rem', width: '100%' }}
              />
              <button
                type="button"
                onClick={() => setMostrarPassword((v) => !v)}
                aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="btn btn-outline"
                style={{
                  position: 'absolute',
                  right: '0.35rem',
                  padding: '0.25rem 0.45rem',
                  border: 'none',
                  background: 'transparent',
                }}
              >
                {mostrarPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </FormField>

          <div style={{ marginBottom: '1rem' }}>
            <CaptchaBox
              onCaptchaChange={(data) => {
                setCaptchaData(data);
                if (erroresCampo.captcha) setErroresCampo((prev) => ({ ...prev, captcha: '' }));
              }}
              refreshTrigger={refreshCaptcha}
              disabled={cargando || segundosBloqueo > 0}
            />
            {erroresCampo.captcha && (
              <p style={{ color: '#b91c1c', fontSize: '0.85rem', marginTop: '0.25rem' }}>
                {erroresCampo.captcha}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={cargando || segundosBloqueo > 0}
          >
            {cargando
              ? 'Verificando credenciales...'
              : segundosBloqueo > 0
                ? `Cuenta bloqueada (${segundosBloqueo}s)`
                : 'Ingresar al sistema'}
          </button>
        </form>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem',
            marginTop: '1rem',
            paddingTop: '1rem',
            borderTop: '1px solid #e5e7eb',
            fontSize: '0.9rem',
          }}
        >
          <Link to="/recuperar-contrasena">¿Olvidaste tu contraseña?</Link>
          <Link to="/registro">¿No tienes cuenta? Regístrate</Link>
        </div>
      </div>
    </div>
  );
}
