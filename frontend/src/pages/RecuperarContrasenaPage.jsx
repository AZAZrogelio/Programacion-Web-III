import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Mail, ShieldCheck, CheckCircle2, AlertTriangle, ArrowLeft, Copy } from 'lucide-react';
import { apiRequest } from '../api/client';
import { evaluarFortalezaContrasena, validarEmail, validarRequerido } from '../utils/validators';
import PasswordStrengthMeter from '../components/common/PasswordStrengthMeter';
import FormField from '../components/common/FormField';

/**
 * Página de recuperación de contraseña en 2 pasos:
 * Paso 1: Solicitud de código al correo (con soporte visible para modo demo sin SMTP).
 * Paso 2: Verificación del código y establecimiento de nueva contraseña segura.
 * @returns {JSX.Element}
 */
export default function RecuperarContrasenaPage() {
  const [paso, setPaso] = useState(1);
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [nuevaPassword, setNuevaPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [modoDemo, setModoDemo] = useState(false);
  const [codigoDemo, setCodigoDemo] = useState('');
  const [nivelInfo, setNivelInfo] = useState(() => evaluarFortalezaContrasena(''));

  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [mensajeInfo, setMensajeInfo] = useState('');
  const [cargando, setCargando] = useState(false);
  const [completado, setCompletado] = useState(false);

  const obtenerNivelActual = () => {
    const raw = nivelInfo ?? evaluarFortalezaContrasena(nuevaPassword);
    return typeof raw === 'string' ? raw : raw?.nivel || 'debil';
  };

  const handleSolicitarCodigo = async (e) => {
    e.preventDefault();
    setErrorGeneral('');
    setMensajeInfo('');

    if (!validarRequerido(email, 1)) {
      setErrores({ email: 'El correo electrónico es obligatorio.' });
      return;
    }
    if (!validarEmail(email)) {
      setErrores({ email: 'Ingresa un correo electrónico válido.' });
      return;
    }

    setErrores({});
    setCargando(true);
    try {
      const res = await apiRequest('/api/auth/olvide-contrasena', {
        method: 'POST',
        body: { email: email.trim() },
      });

      const payload = res?.data || res || {};
      setModoDemo(Boolean(payload.modoDemo));
      setCodigoDemo(payload.codigoRecuperacion || '');
      setMensajeInfo(
        payload.message ||
          'Si el correo existe en nuestro sistema, se ha generado un código de recuperación.'
      );
      setPaso(2);
    } catch (err) {
      const payload = err?.data || err?.payload || err || {};
      setErrorGeneral(payload?.message || err?.message || 'Error al solicitar la recuperación.');
    } finally {
      setCargando(false);
    }
  };

  const handleRestablecer = async (e) => {
    e.preventDefault();
    setErrorGeneral('');

    const nuevosErrores = {};
    if (!validarRequerido(codigo, 1)) {
      nuevosErrores.codigo = 'Ingresa el código de recuperación.';
    }

    if (!validarRequerido(nuevaPassword, 1)) {
      nuevosErrores.nuevaPassword = 'Ingresa la nueva contraseña.';
    } else if (obtenerNivelActual() === 'debil') {
      nuevosErrores.nuevaPassword =
        'La contraseña es Débil. Debe ser Intermedio o Fuerte para continuar.';
    }

    if (!confirmPassword) {
      nuevosErrores.confirmPassword = 'Confirma la nueva contraseña.';
    } else if (confirmPassword !== nuevaPassword) {
      nuevosErrores.confirmPassword = 'Las contraseñas no coinciden.';
    }

    setErrores(nuevosErrores);
    if (Object.keys(nuevosErrores).length > 0) return;

    setCargando(true);
    try {
      await apiRequest('/api/auth/restablecer-contrasena', {
        method: 'POST',
        body: {
          email: email.trim(),
          codigo: codigo.trim(),
          token: codigo.trim(),
          nuevaPassword,
          password: nuevaPassword,
        },
      });
      setCompletado(true);
    } catch (err) {
      const payload = err?.data || err?.payload || err || {};
      setErrorGeneral(
        payload?.message || err?.message || 'No se pudo restablecer la contraseña. Verifica el código.'
      );
    } finally {
      setCargando(false);
    }
  };

  const nivelActual = obtenerNivelActual();
  const bloqueoFortaleza = Boolean(nuevaPassword) && nivelActual === 'debil';

  return (
    <div style={{ maxWidth: '560px', margin: '1.5rem auto' }}>
      <div className="page-header" style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
        <h1 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
          <KeyRound size={26} />
          Recuperar Contraseña
        </h1>
        <p style={{ color: '#6b7280', marginTop: '0.35rem' }}>
          {completado
            ? 'Tu contraseña ha sido actualizada correctamente.'
            : `Paso ${paso} de 2: ${
                paso === 1 ? 'Solicitar código de verificación' : 'Establecer nueva contraseña'
              }`}
        </p>
      </div>

      {errorGeneral && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertTriangle size={18} />
            <span>{errorGeneral}</span>
          </div>
        </div>
      )}

      {completado ? (
        <div className="card" style={{ textAlign: 'center' }}>
          <div className="alert alert-success" style={{ marginBottom: '1.25rem' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                fontWeight: 600,
              }}
            >
              <CheckCircle2 size={20} />
              <span>¡Contraseña restablecida con éxito!</span>
            </div>
          </div>
          <p style={{ color: '#4b5563', marginBottom: '1.25rem' }}>
            Ya puedes iniciar sesión con tu nueva contraseña en el sistema.
          </p>
          <Link to="/login" className="btn btn-primary">
            Ir a Iniciar Sesión
          </Link>
        </div>
      ) : paso === 1 ? (
        <div className="card">
          <form onSubmit={handleSolicitarCodigo} noValidate>
            <FormField
              label="Correo electrónico registrado"
              error={errores.email}
              required
              hint="Te enviaremos o mostraremos un código temporal de recuperación."
            >
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errores.email) setErrores((prev) => ({ ...prev, email: '' }));
                }}
                placeholder="ejemplo@artesanias.bo"
                disabled={cargando}
              />
            </FormField>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={cargando}>
              <Mail size={18} style={{ marginRight: '0.4rem', verticalAlign: 'text-bottom' }} />
              {cargando ? 'Generando código...' : 'Enviar código de recuperación'}
            </button>
          </form>

          <div style={{ marginTop: '1rem', textAlign: 'center', fontSize: '0.9rem' }}>
            <Link to="/login">Volver a Iniciar Sesión</Link>
          </div>
        </div>
      ) : (
        <div className="card">
          {mensajeInfo && (
            <div className="alert alert-success" style={{ marginBottom: '1rem' }}>
              {mensajeInfo}
            </div>
          )}

          {modoDemo && codigoDemo && (
            <div
              className="alert alert-warning"
              style={{
                marginBottom: '1rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
              }}
            >
              <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <ShieldCheck size={18} />
                <span>Modo Demo (Sin servidor SMTP configurado)</span>
              </div>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>
                Usa este código de recuperación para probar de inmediato:
              </p>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                  padding: '0.5rem 0.75rem',
                  backgroundColor: '#fff',
                  borderRadius: '6px',
                  border: '1px dashed #d97706',
                }}
              >
                <code style={{ fontSize: '1.15rem', fontWeight: 700, letterSpacing: '0.08em' }}>
                  {codigoDemo}
                </code>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setCodigo(codigoDemo);
                    setErrores((prev) => ({ ...prev, codigo: '' }));
                  }}
                >
                  <Copy size={15} style={{ marginRight: '0.3rem', verticalAlign: 'text-bottom' }} />
                  Autocompletar código
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleRestablecer} noValidate>
            <FormField label="Correo electrónico" required>
              <input type="email" value={email} disabled />
            </FormField>

            <FormField label="Código de recuperación" error={errores.codigo} required>
              <input
                type="text"
                value={codigo}
                onChange={(e) => {
                  setCodigo(e.target.value);
                  if (errores.codigo) setErrores((prev) => ({ ...prev, codigo: '' }));
                }}
                placeholder="Ingresa el código recibido"
                disabled={cargando}
              />
            </FormField>

            <FormField label="Nueva contraseña" error={errores.nuevaPassword} required>
              <input
                type="password"
                value={nuevaPassword}
                onChange={(e) => {
                  setNuevaPassword(e.target.value);
                  if (errores.nuevaPassword) setErrores((prev) => ({ ...prev, nuevaPassword: '' }));
                }}
                placeholder="Mínimo nivel Intermedio"
                disabled={cargando}
              />
            </FormField>

            <div style={{ marginBottom: '1rem' }}>
              <PasswordStrengthMeter
                password={nuevaPassword}
                onNivelChange={(info) => setNivelInfo(info)}
              />
            </div>

            <FormField label="Confirmar nueva contraseña" error={errores.confirmPassword} required>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (errores.confirmPassword) {
                    setErrores((prev) => ({ ...prev, confirmPassword: '' }));
                  }
                }}
                placeholder="Repite la nueva contraseña"
                disabled={cargando}
              />
            </FormField>

            {bloqueoFortaleza && (
              <div className="alert alert-warning" style={{ marginBottom: '1rem', fontSize: '0.9rem' }}>
                La nueva contraseña es <strong>Débil</strong>. Debe alcanzar nivel Intermedio o Fuerte.
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setPaso(1);
                  setErrorGeneral('');
                  setErrores({});
                }}
                disabled={cargando}
              >
                <ArrowLeft size={16} style={{ marginRight: '0.3rem', verticalAlign: 'text-bottom' }} />
                Cambiar correo
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={cargando || bloqueoFortaleza}
              >
                {cargando ? 'Guardando...' : 'Restablecer contraseña'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
