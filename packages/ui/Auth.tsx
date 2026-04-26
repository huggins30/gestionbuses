import React, { useState } from 'react';
import { supabase } from '../shared/supabase';
import { Shield, Mail, Lock, Loader2, AlertCircle } from 'lucide-react';
import './index.css';

interface AuthProps {
  onSession: (session: any) => void;
  requiredRole?: string;
}

export const LoginPage: React.FC<AuthProps> = ({ onSession, requiredRole }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRegister, setIsRegister] = useState(false);

  // Captcha simple matemático
  const [captchaA, setCaptchaA] = useState(Math.floor(Math.random() * 10) + 1);
  const [captchaB, setCaptchaB] = useState(Math.floor(Math.random() * 10) + 1);
  const [userCaptcha, setUserCaptcha] = useState('');

  const [isPending, setIsPending] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState('');

  const generateCaptcha = () => {
    setCaptchaA(Math.floor(Math.random() * 10) + 1);
    setCaptchaB(Math.floor(Math.random() * 10) + 1);
    setUserCaptcha('');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { data: { session }, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (authError) {
      setError('Credenciales inválidas. Verifica tu email y contraseña.');
      setLoading(false);
      return;
    }

    if (session) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, is_active')
        .eq('id', session.user.id)
        .single();

      if (profile && !profile.is_active) {
         setError('Tu cuenta aún no ha sido activada por un administrador.');
         await supabase.auth.signOut();
         setLoading(false);
         return;
      }

      if (requiredRole && profile?.role !== requiredRole && requiredRole !== 'any') {
         setError(`Acceso denegado. Se requiere rol de ${requiredRole}.`);
         await supabase.auth.signOut();
         setLoading(false);
         return;
      }
    }

    if (session) onSession(session);
    setLoading(false);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // 1. Validar contraseñas
    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      setLoading(false);
      return;
    }

    // 2. Validar Captcha
    if (parseInt(userCaptcha) !== (captchaA + captchaB)) {
      setError('Captcha incorrecto. Por favor resuelve la suma math.');
      generateCaptcha();
      setLoading(false);
      return;
    }

    const { data: { user }, error: authError } = await supabase.auth.signUp({
      email,
      password
    });

    if (authError) {
      setError('Error al registrarse: ' + authError.message);
      setLoading(false);
      return;
    }

    if (user) {
       setRegisteredEmail(email);
       setIsPending(true); // Mostrar pantalla de éxito con espera
    }
    setLoading(false);
  };

  if (isPending) {
    return (
      <div className="login-container">
        <div className="glass-card login-box animate-fade-in" style={{textAlign: 'center', width: '500px'}}>
          <Mail size={64} color="var(--primary)" style={{margin: '0 auto 1.5rem'}} />
          <h1 style={{fontSize: '1.6rem', marginBottom: '0.5rem'}}>¡Registro Recibido Exitosamente!</h1>
          <p style={{background: 'rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '8px', fontSize: '1.1rem', fontWeight: 'bold'}}>
             {registeredEmail}
          </p>
          <p style={{marginBottom: '2rem', lineHeight: '1.6', color: 'var(--text-muted)'}}>
            Recibirás un <strong>correo de confirmación</strong> enviado por la plataforma. <br/><br/>
            Además, tu cuenta <strong>entrará en proceso de revisión</strong>. Solo cuando un administrador valide tus credenciales y te asigne un rol oficial (ej. Admin, Chofer) podrás iniciar sesión en el sistema.
          </p>
          <button className="btn btn-primary btn-full" onClick={() => { setIsPending(false); setIsRegister(false); }}>
            Entendido, volver al Inicio
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="login-container">
      <div className="glass-card login-box animate-fade-in">
        <div className="login-header">
           <Shield size={48} color="var(--primary)" />
           <h1>Bienvenido al ITS</h1>
           <p>{isRegister ? 'Crea tu nueva cuenta para empezar' : 'Ingresa tus credenciales para continuar'}</p>
        </div>

        <form onSubmit={isRegister ? handleRegister : handleLogin} className="login-form">
          {error && (
            <div className="error-msg animate-fade-in">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          <div className="input-group">
            <Mail className="input-icon" size={18} />
            <input 
              type="email" 
              placeholder="Correo electrónico" 
              className="input-glass"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="input-group">
            <Lock className="input-icon" size={18} />
            <input 
              type="password" 
              placeholder="Contraseña" 
              className="input-glass"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {isRegister && (
            <>
              <div className="input-group animate-fade-in">
                <Lock className="input-icon" size={18} />
                <input 
                  type="password" 
                  placeholder="Confirma tu contraseña" 
                  className="input-glass"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              {/* Captcha de Seguridad */}
              <div className="input-group animate-fade-in" style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                <div style={{ background: 'var(--glass-bg)', padding: '0.5rem 1rem', borderRadius: '8px', fontWeight: 'bold', fontSize: '1.2rem', whiteSpace: 'nowrap' }}>
                  {captchaA} + {captchaB} = 
                </div>
                <input 
                  type="number" 
                  placeholder="¿?" 
                  className="input-glass"
                  value={userCaptcha}
                  onChange={(e) => setUserCaptcha(e.target.value)}
                  style={{ paddingLeft: '1rem' }}
                  required
                />
              </div>
            </>
          )}

          <button className="btn btn-primary login-btn" disabled={loading} style={{marginTop: '0.5rem'}}>
            {loading ? <Loader2 className="animate-spin" /> : (isRegister ? 'Crear Cuenta' : 'Iniciar Sesión')}
          </button>
        </form>

        <div className="login-footer">
          <p onClick={() => { setIsRegister(!isRegister); generateCaptcha(); }} style={{cursor: 'pointer', color: 'var(--primary)', fontWeight: 'bold'}}>
            {isRegister ? '¿Ya tienes cuenta? Inicia Sesión' : '¿Eres nuevo? Regístrate aquí'}
          </p>
          {!isRegister && <p>¿Olvidaste tu contraseña? Contacta al administrador.</p>}
        </div>
      </div>
    </div>
  );
};
