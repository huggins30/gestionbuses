import React, { useState, useEffect } from 'react';
import { supabase } from '../../../../packages/shared/supabase';
import { Route as RouteIcon, Plus, Trash2, Edit2, Loader2, Save, X, Clock, Search, AlertTriangle } from 'lucide-react';
import type { Route } from '../../../../packages/shared/types';

const ROUTES_PER_PAGE = 10;

export const RoutesView: React.FC = () => {
  const [routes, setRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editRoute, setEditRoute] = useState<Route | null>(null);
  const [newRoute, setNewRoute] = useState({ name: '', description: '', total_duration_minutes: 60 });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => { fetchRoutes(); }, []);

  const fetchRoutes = async () => {
    setLoading(true);
    const { data } = await supabase.from('routes').select('*').order('name');
    setRoutes(data || []);
    setLoading(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      if (editRoute) {
        const { error } = await supabase.from('routes').update(newRoute).eq('id', editRoute.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('routes').insert([newRoute]);
        if (error) throw error;
      }
      setNewRoute({ name: '', description: '', total_duration_minutes: 60 });
      setEditRoute(null);
      setShowModal(false);
      fetchRoutes();
    } catch (e: any) {
      setErrorMsg(e.message || 'Error desconocido al guardar la ruta.');
    }
  };

  const handleEdit = (route: Route) => {
    setEditRoute(route);
    setNewRoute({ name: route.name, description: route.description, total_duration_minutes: route.total_duration_minutes });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('¿Intentar eliminar esta ruta?')) return;

    await supabase.from('routes').delete().eq('id', id);
    fetchRoutes();
  };

  const filtered = routes.filter(r =>
    r.name.toLowerCase().includes(search.toLowerCase()) ||
    (r.description || '').toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.ceil(filtered.length / ROUTES_PER_PAGE);
  const paginated = filtered.slice((currentPage - 1) * ROUTES_PER_PAGE, currentPage * ROUTES_PER_PAGE);

  return (
    <div className="view-container animate-fade-in">
      <div className="view-header">
        <div className="title">
          <div className="icon-box"><RouteIcon size={28} color="var(--primary)" /></div>
          <div>
            <h2>Gestión de Rutas</h2>
            <p>Define los trayectos y tiempos del sistema</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <div className="search-box">
            <Search size={18} color="var(--text-muted)" />
            <input
              type="text"
              className="input-glass"
              placeholder="Buscar ruta..."
              value={search}
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
            />
          </div>
          <button className="btn btn-primary" onClick={() => { setEditRoute(null); setNewRoute({ name: '', description: '', total_duration_minutes: 60 }); setShowModal(true); }}>
            <Plus size={18} /> Nueva Ruta
          </button>
        </div>
      </div>

      {/* Restricciones eliminadas por petición del usuario */}

      <div className="glass-card table-wrapper">
        {loading ? (
          <div className="loader-center"><Loader2 className="animate-spin" /></div>
        ) : (
          <>
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Descripción</th>
                  <th>Duración Programada</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {paginated.length === 0 ? (
                  <tr><td colSpan={4} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>Sin resultados</td></tr>
                ) : paginated.map(route => (
                  <tr key={route.id}>
                    <td><strong>{route.name}</strong></td>
                    <td>{route.description || 'Sin descripción'}</td>
                    <td>
                      <div className="time-badge">
                        <Clock size={14} /> {route.total_duration_minutes} min
                      </div>
                    </td>
                    <td className="actions">
                      <button className="btn-icon" onClick={() => handleEdit(route)}><Edit2 size={16} /></button>
                      <button className="btn-icon danger" onClick={() => handleDelete(route.id)}><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '1rem', gap: '1rem', borderTop: '1px solid var(--glass-border)' }}>
                <button className="btn-icon" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}>‹</button>
                <span style={{ color: 'var(--text-muted)', fontWeight: 'bold' }}>Página {currentPage} de {totalPages}</span>
                <button className="btn-icon" disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)}>›</button>
              </div>
            )}
          </>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="glass-card modal animate-fade-in">
            <div className="modal-header">
              <h3>{editRoute ? `Editando: "${editRoute.name}"` : 'Nueva Ruta'}</h3>
              <button onClick={() => setShowModal(false)}><X size={20} /></button>
            </div>
            {errorMsg && <div className="error-msg" style={{ marginBottom: '1rem' }}>{errorMsg}</div>}
            <form onSubmit={handleSave} className="modal-form">
              <div className="input-field">
                <label>Nombre de la Ruta</label>
                <input type="text" className="input-glass" value={newRoute.name} onChange={e => setNewRoute({ ...newRoute, name: e.target.value })} required />
              </div>
              <div className="input-field">
                <label>Descripción</label>
                <textarea className="input-glass" style={{ height: '80px', paddingLeft: '1rem' }} value={newRoute.description} onChange={e => setNewRoute({ ...newRoute, description: e.target.value })} />
              </div>
              <div className="input-field">
                <label>Duración Total Esperada (minutos)</label>
                <div style={{ position: 'relative' }}>
                  <Clock className="input-icon" size={18} />
                  <input type="number" className="input-glass" value={newRoute.total_duration_minutes} onChange={e => setNewRoute({ ...newRoute, total_duration_minutes: parseInt(e.target.value) })} required />
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary"><Save size={18} /> {editRoute ? 'Actualizar' : 'Crear'} Ruta</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
