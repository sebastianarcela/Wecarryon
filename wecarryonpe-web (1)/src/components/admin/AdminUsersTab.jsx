import React, { useState, useMemo } from 'react';
import {
  Users,
  Search,
  Plus,
  Edit3,
  Trash2,
  KeyRound,
  Eye,
  EyeOff,
  X,
  MessageCircle,
} from 'lucide-react';
import { buildWhatsAppLink, generateId } from '../../utils/helpers';

export default function AdminUsersTab({
  users,
  orders,
  onSaveUser,
  onDeleteUser,
  onNotify,
}) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [showPass, setShowPass] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.fullName || '').toLowerCase().includes(q) ||
        (u.dni || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q)
    );
  }, [users, search]);

  const countOrders = (user) =>
    orders.filter(
      (o) =>
        o.userId === user.id ||
        (o.clientEmail &&
          user.email &&
          o.clientEmail.toLowerCase() === user.email.toLowerCase())
    ).length;

  const openNewUser = () => {
    setShowPass(true);
    setEditing({
      isNew: true,
      id: generateId('usr'),
      fullName: '',
      dni: '',
      phone: '',
      email: '',
      password: '',
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    if (
      !editing.fullName.trim() ||
      !editing.dni.trim() ||
      !editing.phone.trim() ||
      !editing.email.trim() ||
      !editing.password.trim()
    ) {
      onNotify?.('Completa todos los campos del usuario (incluyendo contraseña).', 'error');
      return;
    }

    const cleanEmail = editing.email.trim().toLowerCase();
    const conflict = users.find(
      (u) => u.id !== editing.id && (u.email || '').toLowerCase() === cleanEmail
    );
    if (conflict) {
      onNotify?.('Ya existe otro usuario registrado con ese correo.', 'error');
      return;
    }

    const { isNew, ...userData } = editing;
    await onSaveUser({
      ...userData,
      fullName: editing.fullName.trim(),
      dni: editing.dni.trim(),
      phone: editing.phone.trim(),
      email: cleanEmail,
      password: editing.password.trim(),
      createdAt: editing.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setEditing(null);
    onNotify?.(isNew ? 'Usuario creado correctamente.' : 'Datos y clave de usuario actualizados.');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-brand-600" />
            <span>Gestión de Usuarios ({users.length})</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Edita correos, DNI, teléfonos o restablece la contraseña de cualquier cliente en segundos.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewUser}
          className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo Cliente</span>
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar cliente por nombre, DNI, correo o teléfono..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
          No hay usuarios registrados que coincidan con tu búsqueda.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">DNI / Teléfono</th>
                <th className="px-4 py-3">Correo</th>
                <th className="px-4 py-3 text-center">Pedidos</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((u) => {
                const waPassLink = buildWhatsAppLink(
                  u.phone,
                  `Hola ${u.fullName}, actualizamos tu acceso a We Carry On. Correo: ${u.email} | Contraseña: ${u.password}`
                );
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">{u.fullName}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>DNI: <strong>{u.dni}</strong></div>
                      <div>Tel: {u.phone}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{u.email}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-800 font-bold text-xs">
                        {countOrders(u)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setShowPass(false);
                            setEditing({ ...u });
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Editar / Clave</span>
                        </button>
                        {u.phone && (
                          <a
                            href={waPassLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Enviar acceso por WhatsApp"
                            className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`¿Eliminar al usuario ${u.fullName}?`)) {
                              onDeleteUser(u.id);
                            }
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Edit / Create User Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden"
          >
            <div className="px-5 py-4 bg-brand-600 text-white flex items-center justify-between">
              <h3 className="font-bold flex items-center gap-2">
                <KeyRound className="w-4 h-4" />
                <span>{editing.isNew ? 'Nuevo Usuario' : 'Editar Usuario / Cambiar Clave'}</span>
              </h3>
              <button type="button" onClick={() => setEditing(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={editing.fullName}
                  onChange={(e) => setEditing({ ...editing, fullName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">DNI *</label>
                  <input
                    type="text"
                    required
                    value={editing.dni}
                    onChange={(e) => setEditing({ ...editing, dni: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Teléfono *
                  </label>
                  <input
                    type="tel"
                    required
                    value={editing.phone}
                    onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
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
                  value={editing.email}
                  onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Contraseña del cliente *
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={editing.password}
                    onChange={(e) => setEditing({ ...editing, password: e.target.value })}
                    className="w-full px-3 pr-10 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 text-sm font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm"
                >
                  Guardar usuario
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
