import React, { useState, useEffect } from 'react';
import {
  Tag,
  Plus,
  Trash2,
  Save,
  Brain,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Search,
  Info,
} from 'lucide-react';
import {
  QUOTA_META,
  TARIFF_CATEGORIES,
} from '../../data/defaults';
import { generateId } from '../../utils/helpers';
import { checkAIBackendHealth } from '../../services/aiQuoter';

export default function AdminTariffsTab({
  config,
  aiMemory,
  onSaveConfig,
  onSaveAiMemory,
  onDeleteAiMemory,
  onNotify,
}) {
  const [tariffs, setTariffs] = useState(config.tariffs || []);
  const [quotaLimits, setQuotaLimits] = useState(config.quotaLimits || {});
  const [catFilter, setCatFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  // AI Memory state
  const [aiHealth, setAiHealth] = useState({ reachable: false, aiConfigured: false });
  const [newMemName, setNewMemName] = useState('');
  const [newMemCat, setNewMemCat] = useState(TARIFF_CATEGORIES[0]);
  const [newMemFee, setNewMemFee] = useState('');
  const [newMemQuota, setNewMemQuota] = useState('');

  useEffect(() => {
    setTariffs(config.tariffs || []);
    setQuotaLimits(config.quotaLimits || {});
  }, [config]);

  useEffect(() => {
    checkAIBackendHealth().then(setAiHealth);
  }, []);

  const updateTariffField = (id, field, value) => {
    setTariffs((prev) =>
      prev.map((t) => (t.id === id ? { ...t, [field]: value } : t))
    );
  };

  const addTariffRow = () => {
    setTariffs((prev) => [
      {
        id: generateId('t'),
        category: catFilter === 'ALL' ? TARIFF_CATEGORIES[0] : catFilter,
        name: 'Nuevo artículo',
        price: 10,
        ref: '',
        quotaKey: null,
        adminOnly: false,
        customsWarning: false,
        forcePorCotizar: false,
        note: '',
      },
      ...prev,
    ]);
  };

  const deleteTariffRow = (id) => {
    if (!window.confirm('¿Eliminar esta tarifa de la lista interna?')) return;
    setTariffs((prev) => prev.filter((t) => t.id !== id));
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      const cleanedTariffs = tariffs.map((t) => ({
        ...t,
        price: Math.max(0, Number(t.price) || 0),
        quotaKey: t.quotaKey || null,
      }));
      const cleanedLimits = {};
      QUOTA_META.forEach((q) => {
        cleanedLimits[q.key] = Math.max(0, parseInt(quotaLimits[q.key], 10) || 0);
      });
      await onSaveConfig({
        ...config,
        tariffs: cleanedTariffs,
        quotaLimits: cleanedLimits,
      });
      onNotify?.('Tarifario interno y límites por viajero guardados en la nube.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddMemory = async (e) => {
    e.preventDefault();
    if (!newMemName.trim() || newMemFee === '') return;
    await onSaveAiMemory({
      id: generateId('mem'),
      productName: newMemName.trim(),
      category: newMemCat,
      unitFee: Math.max(1, Number(newMemFee) || 10),
      quotaKey: newMemQuota || null,
      source: 'Agregado por Admin',
      createdAt: new Date().toISOString(),
    });
    setNewMemName('');
    setNewMemFee('');
    setNewMemQuota('');
    onNotify?.('Producto guardado en la Memoria del Cotizador IA.');
  };

  const visibleTariffs = tariffs.filter((t) => {
    if (catFilter !== 'ALL' && t.category !== catFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        (t.name || '').toLowerCase().includes(q) ||
        (t.ref || '').toLowerCase().includes(q) ||
        (t.note || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Admin internal notice */}
      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex items-start gap-3">
        <Info className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p>
            <strong>Uso exclusivo de Administrador:</strong> Esta tabla nunca es visible para el público.
          </p>
          <p>
            <strong>Tip TECH:</strong> Siempre es mejor que nosotros compremos las Mac de Apple. •{' '}
            <strong>Zapatillas con caja:</strong> Empaque plegable cuando corresponda.
          </p>
        </div>
      </div>

      {/* 9 Base Quota Limits per Traveler */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-extrabold text-slate-900">
              Límites Máximos Base por cada 1 Viajero
            </h3>
            <p className="text-xs text-slate-500">
              Cada viaje multiplica estos valores por el número de personas que viajan.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveAll}
            className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Guardando...' : 'Guardar Tarifario y Límites'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {QUOTA_META.map((q) => (
            <div key={q.key} className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {q.label}
              </label>
              <input
                type="number"
                min="0"
                value={quotaLimits[q.key] ?? q.defaultLimit}
                onChange={(e) =>
                  setQuotaLimits({ ...quotaLimits, [q.key]: e.target.value })
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-extrabold text-brand-700 text-sm"
              />
            </div>
          ))}
        </div>
      </div>

      {/* 62 Official Tariffs Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-extrabold text-slate-900 flex items-center gap-2">
            <Tag className="w-5 h-5 text-brand-600" />
            <span>Tarifario Interno Oficial ({tariffs.length} tarifas en USD)</span>
          </h3>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={addTariffRow}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Agregar Tarifa</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAll}
              className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs inline-flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>Guardar Todo</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar tarifa..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="ALL">Todas las categorías ({tariffs.length})</option>
            {TARIFF_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                <th className="p-2.5">Categoría</th>
                <th className="p-2.5">Artículo</th>
                <th className="p-2.5 w-24">USD</th>
                <th className="p-2.5">Ref / Nota</th>
                <th className="p-2.5">Cupo</th>
                <th className="p-2.5 text-center">Flags</th>
                <th className="p-2.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleTariffs.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="p-2">
                    <select
                      value={t.category}
                      onChange={(e) => updateTariffField(t.id, 'category', e.target.value)}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px]"
                    >
                      {TARIFF_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      value={t.name}
                      onChange={(e) => updateTariffField(t.id, 'name', e.target.value)}
                      className="w-full min-w-[180px] px-2 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-900"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={t.price}
                      onChange={(e) => updateTariffField(t.id, 'price', e.target.value)}
                      className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 font-bold text-brand-700"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      value={t.ref || ''}
                      onChange={(e) => updateTariffField(t.id, 'ref', e.target.value)}
                      placeholder="Nota / rango"
                      className="w-full min-w-[120px] px-2 py-1.5 rounded-lg border border-slate-200"
                    />
                  </td>
                  <td className="p-2">
                    <select
                      value={t.quotaKey || ''}
                      onChange={(e) => updateTariffField(t.id, 'quotaKey', e.target.value || null)}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px]"
                    >
                      <option value="">Sin límite</option>
                      {QUOTA_META.map((q) => (
                        <option key={q.key} value={q.key}>
                          {q.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <div className="flex flex-col gap-1 text-[10px]">
                      <label className="inline-flex items-center gap-1 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={Boolean(t.adminOnly)}
                          onChange={(e) => updateTariffField(t.id, 'adminOnly', e.target.checked)}
                        />
                        Solo Admin
                      </label>
                      <label className="inline-flex items-center gap-1 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={Boolean(t.customsWarning)}
                          onChange={(e) =>
                            updateTariffField(t.id, 'customsWarning', e.target.checked)
                          }
                        />
                        Arancel
                      </label>
                      <label className="inline-flex items-center gap-1 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={Boolean(t.forcePorCotizar)}
                          onChange={(e) =>
                            updateTariffField(t.id, 'forcePorCotizar', e.target.checked)
                          }
                        />
                        Por Cotizar
                      </label>
                    </div>
                  </td>
                  <td className="p-2 text-right">
                    <button
                      type="button"
                      onClick={() => deleteTariffRow(t.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* AI HYBRID MEMORY MANAGEMENT */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-slate-900 flex items-center gap-2">
              <Brain className="w-5 h-5 text-brand-600" />
              <span>Memoria del Cotizador Híbrido con IA ({aiMemory.length} productos)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Cada vez que cotizas un pedido en "Por Cotizar", la web guarda aquí ese ejemplo para mejorar futuras cotizaciones automáticamente.
            </p>
          </div>
          <div
            className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
              aiHealth.aiConfigured
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            {aiHealth.aiConfigured ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Gemini IA Activa en Vercel</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-4 h-4 text-amber-600" />
                <span>Modo Local Híbrido (agrega GEMINI_API_KEY en Vercel para IA en nube)</span>
              </>
            )}
          </div>
        </div>

        <form onSubmit={handleAddMemory} className="grid sm:grid-cols-12 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <input
            type="text"
            required
            placeholder="Ej. Licuadora portátil Ninja Blast"
            value={newMemName}
            onChange={(e) => setNewMemName(e.target.value)}
            className="sm:col-span-5 px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
          />
          <select
            value={newMemCat}
            onChange={(e) => setNewMemCat(e.target.value)}
            className="sm:col-span-3 px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
          >
            {TARIFF_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="number"
            step="0.5"
            min="1"
            required
            placeholder="Fee USD"
            value={newMemFee}
            onChange={(e) => setNewMemFee(e.target.value)}
            className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white font-bold"
          />
          <button
            type="submit"
            className="sm:col-span-2 px-3 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs inline-flex items-center justify-center gap-1"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Enseñar</span>
          </button>
        </form>

        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
          {aiMemory.map((m) => (
            <div key={m.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-bold text-slate-800">{m.productName}</div>
                <div className="text-[11px] text-slate-500">
                  {m.category} • Origen: {m.source || 'Memoria'}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-extrabold text-brand-700">${m.unitFee} USD</span>
                <button
                  type="button"
                  onClick={() => onDeleteAiMemory(m.id)}
                  className="p-1 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
