import React, { useEffect, useMemo, useRef } from 'react';
import { evaluarFortalezaContrasena } from '../../utils/validators';

const LABELS = {
  debil: { texto: 'Débil', color: 'var(--peligro)' },
  intermedio: { texto: 'Intermedio', color: 'var(--ocre)' },
  fuerte: { texto: 'Fuerte', color: 'var(--exito)' },
};

/**
 * Medidor visual en tiempo real de fortaleza de contraseña (débil, intermedio o fuerte).
 * @param {{ password: string, onNivelChange?: (nivel: string) => void }} props Props del componente.
 */
export default function PasswordStrengthMeter({ password = '', onNivelChange }) {
  const evaluacion = useMemo(() => evaluarFortalezaContrasena(password), [password]);
  const meta = LABELS[evaluacion.nivel] || LABELS.debil;
  const onNivelRef = useRef(onNivelChange);

  useEffect(() => {
    onNivelRef.current = onNivelChange;
  }, [onNivelChange]);

  useEffect(() => {
    if (typeof onNivelRef.current === 'function') {
      onNivelRef.current(evaluacion.nivel);
    }
  }, [evaluacion.nivel]);

  return (
    <div className="strength-meter" aria-live="polite">
      <div className="strength-track">
        <div className={`strength-bar strength-${evaluacion.nivel}`} />
      </div>
      <div className="strength-label">
        <span>Fortaleza de contraseña:</span>
        <span style={{ color: meta.color }}>{meta.texto}</span>
      </div>
      <ul className="strength-checklist">
        <li className={evaluacion.requisitos.longitudMin8 ? 'ok' : ''}>
          {evaluacion.requisitos.longitudMin8 ? '✓' : '○'} Mínimo 8 caracteres
        </li>
        <li className={evaluacion.requisitos.mayuscula ? 'ok' : ''}>
          {evaluacion.requisitos.mayuscula ? '✓' : '○'} Una mayúscula (A-Z)
        </li>
        <li className={evaluacion.requisitos.minuscula ? 'ok' : ''}>
          {evaluacion.requisitos.minuscula ? '✓' : '○'} Una minúscula (a-z)
        </li>
        <li className={evaluacion.requisitos.numero ? 'ok' : ''}>
          {evaluacion.requisitos.numero ? '✓' : '○'} Un número (0-9)
        </li>
        <li className={evaluacion.requisitos.especial ? 'ok' : ''}>
          {evaluacion.requisitos.especial ? '✓' : '○'} Un carácter especial (!@#...)
        </li>
      </ul>
    </div>
  );
}
