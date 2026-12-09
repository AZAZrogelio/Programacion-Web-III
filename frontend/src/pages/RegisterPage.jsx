import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, Eye, EyeOff, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { evaluarFortalezaContrasena, validarEmail, validarRequerido } from '../utils/validators';
import PasswordStrengthMeter from '../components/common/PasswordStrengthMeter';
import FormField from '../components/common/FormField';

/**
 * Página de registro público exclusivo para clientes con validación en tiempo real
 * y medidor de fortaleza de contraseña (Débil / Intermedio / Fuerte).
 * Las cuentas de artesano y administrador están preconfiguradas en el código del sistema.
 * @returns {JSX.Element}
 */
export default function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);

  const [nivelInfo, setNivelInfo] = useState(() => evaluarFortalezaContrasena(''));
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');
  const [cargando, setCargando] = useState(false);

  const obtenerNivelActual = () => {
    const raw = nivelInfo ?? evaluarFortalezaContrasena(password);
    return typeof raw === 'string' ? raw : raw?.nivel || 'debil';
  };

  const validarCampoIndividual = (campo, valor, extras = {}) => {
    const currentPass = extras.password ?? password;

    switch (campo) {
      case 'nombre': {
        if (!validarRequerido(valor, 1)) return 'El nombre completo es obligatorio.';
        if (!validarRequerido(valor, 2)) return 'El nombre debe tener al menos 2 caracteres.';
        return '';
      }
      case 'email': {
        if (!validarRequerido(valor, 1)) return 'El correo electrónico es obligatorio.';
        if (!validarEmail(valor)) return 'Ingresa un correo electrónico válido.';
        return '';
      }
      case 'password': {
        if (!validarRequerido(valor, 1)) return 'La contraseña es obligatoria.';
        const evaluacion = evaluarFortalezaContrasena(valor);
        if (evaluacion.nivel === 'debil') {
          return 'La contraseña es Débil. Debe alcanzar nivel Intermedio o Fuerte.';
        }
        return '';
      }
      case 'confirmPassword': {
        if (!valor) return 'Confirma tu contraseña.';
        if (valor !== currentPass) return 'Las contraseñas no coinciden.';
        return '';
      }
      default:
        return '';
    }
  };

  const validarTodo = () => {
    const nuevos = {
      nombre: validarCampoIndividual('nombre', nombre),
      email: validarCampoIndividual('email', email),
      password: validarCampoIndividual('password', password),
      confirmPassword: validarCampoIndividual('confirmPassword', confirmPassword),
    };

    const nivel = obtenerNivelActual();
    if (!nuevos.password && nivel === 'debil') {
      nuevos.password = 'La contraseña es Débil. Mejora su complejidad a Intermedio o Fuerte.';
    }

    const limpios = Object.fromEntries(Object.entries(nuevos).filter(([, v]) => Boolean(v)));
    setErrores(limpios);
    return Object.keys(limpios).length === 0;
  };

  const nivelActual = obtenerNivelActual();
  const contraseniasCoinciden = Boolean(password) && password === confirmPassword;
  const bloqueoPorFortaleza = Boolean(password) && nivelActual === 'debil';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorGeneral('');
    setMensajeExito('');

    if (!validarTodo()) return;

    setCargando(true);
    try {
      const res = await register({
        nombre: nombre.trim(),
        email: email.trim(),
        password,
      });

      setMensajeExito(
        'Cuenta creada correctamente. Ahora inicia sesión con tu correo, contraseña y CAPTCHA.'
      );

      setTimeout(() => {
        if (res?.token) {
          navigate('/', { replace: true });
        } else {
          navigate('/login', { replace: true });
        }
      }, 1100);
    } catch (err) {
      const payload = err?.data || err?.payload || err || {};
      if (Array.isArray(payload?.detalles) && payload.detalles.length > 0) {
        const errsServidor = {};
        for (const det of payload.detalles) {
          if (det?.campo && det?.mensaje) {
            errsServidor[det.campo] = det.mensaje;
          }
        }
        if (Object.keys(errsServidor).length > 0) {
          setErrores((prev) => ({ ...prev, ...errsServidor }));
        }
      }
      setErrorGeneral(
        payload?.error || payload?.message || err?.message || 'No se pudo completar el registro.'
      );
    } finally {
      setCargando(false);
    }
  };

  return (
    <div style={{ maxWidth: '540px', margin: '1.5rem auto' }}>
      <div
        className="page-header"
        style={{ textAlign: 'center', marginBottom: '1.25rem', justifyContent: 'center' }}
      >
        <div>
          <h1 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <UserPlus size={26} />
            Crear Cuenta de Cliente
          </h1>
          <p style={{ color: '#6b7280', marginTop: '0.35rem' }}>
            Regístrate para comprar artesanías bolivianas, realizar pedidos bajo demanda y rastrear tus envíos.
          </p>
        </div>
      </div>

      {errorGeneral && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertTriangle size={18} />
            <span>{errorGeneral}</span>
          </div>
        </div>
      )}

      {mensajeExito && (
        <div className="alert alert-success" role="status" style={{ marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <CheckCircle2 size={18} />
            <span>{mensajeExito}</span>
          </div>
        </div>
      )}

      <div className="card">
        <form onSubmit={handleSubmit} noValidate>
          <FormField label="Nombre completo" error={errores.nombre} required>
            <input
              type="text"
              value={nombre}
              onChange={(e) => {
                const v = e.target.value;
                setNombre(v);
                setErrores((prev) => ({ ...prev, nombre: validarCampoIndividual('nombre', v) }));
              }}
              placeholder="Ej. María Elena Quispe"
              autoComplete="name"
              disabled={cargando}
            />
          </FormField>

          <FormField label="Correo electrónico" error={errores.email} required>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                const v = e.target.value;
                setEmail(v);
                setErrores((prev) => ({ ...prev, email: validarCampoIndividual('email', v) }));
              }}
              placeholder="correo@ejemplo.com"
              autoComplete="email"
              disabled={cargando}
            />
          </FormField>

          <FormField
            label="Contraseña"
            error={errores.password}
            required
            hint="Debe alcanzar nivel Intermedio o Fuerte (mínimo 8 caracteres, mayúsculas, minúsculas, números o símbolos)."
          >
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                type={mostrarPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  const v = e.target.value;
                  setPassword(v);
                  setErrores((prev) => ({
                    ...prev,
                    password: '',
                    confirmPassword: confirmPassword
                      ? validarCampoIndividual('confirmPassword', confirmPassword, { password: v })
                      : prev.confirmPassword,
                  }));
                }}
                placeholder="Crea una contraseña segura"
                autoComplete="new-password"
                disabled={cargando}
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
            <PasswordStrengthMeter
              password={password}
              onNivelChange={(info) => setNivelInfo(info)}
            />
          </div>

          <FormField label="Confirmar contraseña" error={errores.confirmPassword} required>
            <input
              type={mostrarPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => {
                const v = e.target.value;
                setConfirmPassword(v);
                setErrores((prev) => ({
                  ...prev,
                  confirmPassword: validarCampoIndividual('confirmPassword', v),
                }));
              }}
              placeholder="Repite la contraseña"
              autoComplete="new-password"
              disabled={cargando}
            />
          </FormField>

          {bloqueoPorFortaleza && (
            <div className="alert alert-warning" style={{ marginBottom: '1rem', fontSize: '0.9rem' }}>
              La contraseña actual es <strong>Débil</strong>. Fortalécela a <strong>Intermedio</strong> o{' '}
              <strong>Fuerte</strong> para habilitar el registro.
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={
              cargando ||
              bloqueoPorFortaleza ||
              (Boolean(confirmPassword) && !contraseniasCoinciden)
            }
          >
            {cargando ? 'Registrando cuenta...' : 'Registrarme'}
          </button>
        </form>

        <div
          style={{
            marginTop: '1rem',
            paddingTop: '1rem',
            borderTop: '1px solid #e5e7eb',
            textAlign: 'center',
            fontSize: '0.9rem',
          }}
        >
          ¿Ya tienes una cuenta? <Link to="/login">Inicia sesión aquí</Link>
        </div>
      </div>
    </div>
  );
}
