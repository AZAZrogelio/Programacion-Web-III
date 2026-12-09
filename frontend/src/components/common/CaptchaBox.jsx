import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { apiRequest } from '../../api/client';

/**
 * Componente CAPTCHA SVG con recarga automática y manual conectado a GET /api/auth/captcha.
 * @param {{ onCaptchaChange: (val: { captchaId: string, captchaTexto: string }) => void, refreshTrigger?: any }} props Props del componente.
 */
export default function CaptchaBox({ onCaptchaChange, refreshTrigger, disabled = false }) {
  const [captchaId, setCaptchaId] = useState('');
  const [svg, setSvg] = useState('');
  const [captchaTexto, setCaptchaTexto] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const onChangeRef = useRef(onCaptchaChange);
  const reqSeqRef = useRef(0);

  useEffect(() => {
    onChangeRef.current = onCaptchaChange;
  }, [onCaptchaChange]);

  const cargarCaptcha = useCallback(async () => {
    const seq = ++reqSeqRef.current;
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/api/auth/captcha', { method: 'GET', auth: false });
      if (seq !== reqSeqRef.current) return;
      const newId = data.captchaId || data.id || '';
      setCaptchaId(newId);
      setSvg(data.svg || '');
      setCaptchaTexto('');
      if (typeof onChangeRef.current === 'function') {
        onChangeRef.current({ captchaId: newId, captchaTexto: '' });
      }
    } catch (err) {
      if (seq !== reqSeqRef.current) return;
      setError(err.message || 'No se pudo cargar el CAPTCHA');
    } finally {
      if (seq === reqSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    cargarCaptcha();
  }, [cargarCaptcha, refreshTrigger]);

  const handleInputChange = (e) => {
    const val = e.target.value;
    setCaptchaTexto(val);
    if (typeof onChangeRef.current === 'function') {
      onChangeRef.current({ captchaId, captchaTexto: val });
    }
  };

  return (
    <div className="captcha-box">
      <div className="captcha-row">
        <div className="captcha-svg" aria-label="Código CAPTCHA">
          {loading ? (
            <span className="spinner" />
          ) : svg ? (
            <div dangerouslySetInnerHTML={{ __html: svg }} />
          ) : (
            <span style={{ fontSize: '0.85rem', color: 'var(--texto-suave)' }}>Sin imagen</span>
          )}
        </div>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={cargarCaptcha}
          disabled={loading || disabled}
          title="Generar nuevo CAPTCHA"
        >
          <RefreshCw size={16} /> Recargar
        </button>
      </div>

      {error && <div className="form-error" style={{ marginBottom: '0.5rem' }}>{error}</div>}

      <input
        type="text"
        className="form-control"
        placeholder="Escribe los caracteres de la imagen"
        value={captchaTexto}
        onChange={handleInputChange}
        autoComplete="off"
        disabled={disabled}
        required
      />
    </div>
  );
}
