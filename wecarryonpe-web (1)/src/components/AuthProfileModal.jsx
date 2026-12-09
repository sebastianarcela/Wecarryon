import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Lock,
  Mail,
  Phone,
  CreditCard,
  ShieldCheck,
  MessageCircle,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { buildWhatsAppLink, generateId } from '../utils/helpers';

export default function AuthProfileModal({
  isOpen,
  initialMode = 'login', // 'login' | 'register' | 'profile'
  onClose,
  users,
  currentUser,
  config,
  onSaveUser,
  onLoginSuccess,
  onGoToAdmin,
}) {
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [dni, setDni] = useState('');
  const [phone, setPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setSuccessMsg('');
    setShowPass(false);
    setNewPassword('');
    if (initialMode === 'profile' && currentUser) {
      setMode('profile');
      setFullName(currentUser.fullName || '');
      setDni(currentUser.dni || '');
      setPhone(currentUser.phone || '');
      setEmail(currentUser.email || '');
    } else {
      setMode(initialMode);
      setEmail('');
      setPassword('');
      setFullName('');
      setDni('');
      setPhone('');
    }
  }, [isOpen, initialMode, currentUser]);

  if (!isOpen) return null;

  const handleLogin = (e) => {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    const found = users.find((u) => (u.email || '').toLowerCase() === cleanEmail);
    if (!found) {
      setError('No encontramos una cuenta con ese correo. Puedes crear tu cuenta en "Registrarme".');
      return;
    }
    if ((found.password || '') !== password) {
      setError('Contraseña incorrecta. Si la olvidaste, usa el botón de WhatsApp abajo para restablecerla.');
      return;
    }
    onLoginSuccess(found);
    onClose();
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    if (!fullName.trim() || !dni.trim() || !phone.trim() || !cleanEmail || !password.trim()) {
      setError('Todos los campos son obligatorios (Nombre completo, DNI, Teléfono, Correo y Contraseña).');
      return;
    }
    if (dni.trim().length < 6) {
      setError('Ingresa un número de DNI o documento válido.');
      return;
    }
    if (password.trim().length < 4) {
      setError('La contraseña debe tener al menos 4 caracteres.');
      return;
    }
    const exists = users.find((u) => (u.email || '').toLowerCase() === cleanEmail);
    if (exists) {
      setError('Ese correo ya está registrado. Inicia sesión o solicita cambio de clave por WhatsApp.');
      return;
    }

    setSaving(true);
    try {
      const newUser = {
        id: generateId('usr'),
        fullName: fullName.trim(),
        dni: dni.trim(),
        phone: phone.trim(),
        email: cleanEmail,
        password: password.trim(),
        createdAt: new Date().toISOString(),
      };
      await onSaveUser(newUser);
      onLoginSuccess(newUser);
      onClose();
    } catch (err) {
      setError('Hubo un problema al crear tu cuenta. Intenta nuevamente.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    const cleanEmail = email.trim().toLowerCase();
    if (!fullName.trim() || !dni.trim() || !phone.trim() || !cleanEmail) {
      setError('Nombre completo, DNI, Teléfono y Correo son obligatorios.');
      return;
    }
    const emailConflict = users.find(
      (u) => u.id !== currentUser.id && (u.email || '').toLowerCase() === cleanEmail
    );
    if (emailConflict) {
      setError('Ese correo ya pertenece a otra cuenta registrada.');
      return;
    }

    setSaving(true);
    try {
      const updated = {
        ...currentUser,
        fullName: fullName.trim(),
        dni: dni.trim(),
        phone: phone.trim(),
        email: cleanEmail,
        password: newPassword.trim() ? newPassword.trim() : currentUser.password,
        updatedAt: new Date().toISOString(),
      };
      await onSaveUser(updated);
      onLoginSuccess(updated);
      setNewPassword('');
      setSuccessMsg('¡Tus datos de perfil fueron actualizados correctamente!');
    } catch (err) {
      setError('No se pudo guardar el perfil. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const forgotWaUrl = buildWhatsAppLink(
    config.whatsappNumber,
    `Hola We Carry On, olvidé mi contraseña de acceso. Mi correo registrado es: ${email || '(escribir correo)'}`
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden my-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-brand-600 to-brand-700 px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5">
            <User className="w-5 h-5" />
            <h2 className="font-bold text-lg">
              {mode === 'profile'
                ? 'Mi Perfil de Cliente'
                : mode === 'register'
                ? 'Crear Cuenta de Cliente'
                : 'Acceso de Cliente'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {mode !== 'profile' && (
            <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl mb-5">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`py-2 rounded-lg text-sm font-semibold transition ${
                  mode === 'login'
                    ? 'bg-white text-brand-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Iniciar Sesión
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`py-2 rounded-lg text-sm font-semibold transition ${
                  mode === 'register'
                    ? 'bg-white text-brand-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Registrarme
              </button>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* LOGIN FORM */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Correo electrónico
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu@correo.com"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tu contraseña"
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-sm transition"
              >
                Ingresar a mi cuenta
              </button>

              <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
                <a
                  href={forgotWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-center text-emerald-700 hover:text-emerald-800 font-semibold flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  ¿Olvidaste tu contraseña? Pídela por WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToAdmin();
                  }}
                  className="text-xs text-center text-slate-500 hover:text-brand-700 font-medium flex items-center justify-center gap-1 py-1"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  ¿Eres administrador? Ir al Panel Admin
                </button>
              </div>
            </form>
          )}

          {/* REGISTER FORM */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <p className="text-xs text-slate-500 bg-brand-50 border border-brand-100 p-2.5 rounded-xl">
                Tus datos quedarán guardados en tu perfil para autocompletarse en tus próximos encargos sin volver a escribirlos.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nombre completo *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ej. María Pérez López"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    DNI / Doc. *
                  </label>
                  <div className="relative">
                    <CreditCard className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={dni}
                      onChange={(e) => setDni(e.target.value)}
                      placeholder="12345678"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Teléfono celular *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="999 888 777"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Correo electrónico *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu@correo.com"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Crea una contraseña *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 4 caracteres"
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-bold text-sm shadow-sm transition"
              >
                {saving ? 'Creando cuenta...' : 'Crear mi cuenta y guardar datos'}
              </button>
            </form>
          )}

          {/* EDIT PROFILE FORM */}
          {mode === 'profile' && currentUser && (
            <form onSubmit={handleUpdateProfile} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    DNI *
                  </label>
                  <input
                    type="text"
                    required
                    value={dni}
                    onChange={(e) => setDni(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Teléfono celular *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Correo electrónico *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nueva contraseña (déjalo vacío si no deseas cambiarla)
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Escribir nueva contraseña..."
                    className="w-full px-3 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-bold text-sm shadow-sm transition"
              >
                {saving ? 'Guardando...' : 'Guardar cambios de perfil'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
