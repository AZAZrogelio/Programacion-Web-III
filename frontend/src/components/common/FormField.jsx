import React from 'react';

/**
 * Contenedor estándar de campo de formulario con etiqueta, indicador obligatorio, ayuda y error.
 * @param {{ label?: string, error?: string, required?: boolean, hint?: string, children: React.ReactNode }} props Props del campo.
 */
export default function FormField({ label, error, required = false, hint, children }) {
  return (
    <div className="form-field">
      {label && (
        <label className="form-label">
          {label}
          {required && (
            <span className="form-required" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      {children}
      {hint && !error && <div className="form-hint">{hint}</div>}
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
