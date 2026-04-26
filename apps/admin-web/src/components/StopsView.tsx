import React, { useState, useEffect } from 'react';
import { supabase } from '../../../../packages/shared/supabase';
import { MapPin, Plus, Trash2, Edit2, Loader2, Save, X, ArrowDown, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Checkpoint, Route as IRoute } from '../../../../packages/shared/types';

const STOPS_PER_PAGE = 10;

export const StopsView: React.FC = () => {
  const [stops, setStops] = useState<Checkpoint[]>([]);
  const [routes, setRoutes] = useState<IRoute[]>([]);
  const [selectedRoute, setSelectedRoute] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editStop, setEditStop] = useState<Checkpoint | null>(null);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [newStop, setNewStop] = useState({ 
    name: '', 
    route_id: '', 
    order: 1, 
    lat: 8.58, 
    lng: -71.14, 
    minutes_from_last: 0 
  });

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => { fetchRoutes(); }, []);
  useEffect(() => { if (selectedRoute) fetchStops(); }, [selectedRoute]);

  const fetchRoutes = async () => {
    const { data } = await supabase.from('routes').select('*').order('name');
    setRoutes(data || []);
    if (data && data.length > 0) setSelectedRoute(data[0].id);
  };

  const fetchStops = async () => {
    setLoading(true);
    const { data } = await supabase.from('checkpoints').select('*').eq('route_id', selectedRoute).order('order');
    setStops(data || []);
    setLoading(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    
    try {
      // Calcular minutes_from_start basado en los anteriores + este
      const previousStops = stops.filter(s => s.order < newStop.order);
      const accumulated = previousStops.reduce((acc, s) => acc + s.minutes_from_last, 0);
      const minutesFromStart = accumulated + newStop.minutes_from_last;

      const payload = { 
        ...newStop, 
        route_id: selectedRoute,
        minutes_from_start: minutesFromStart 
      };
      
      if (editStop) {
        const { error } = await supabase.from('checkpoints').update(payload).eq('id', editStop.id);
        if (error) throw error;
        setEditStop(null);
        setShowModal(false);
        fetchStops();
      } else {
        const { error } = await supabase.from('checkpoints').insert([payload]);
        if (error) throw error;
        setShowModal(false);
        fetchStops();
      }
    } catch (e: any) {
      console.error('Error saving stop:', e);
      setErrorMsg(e.message || 'Error al guardar la parada.');
    }
  };

  const handleEdit = (stop: Checkpoint) => {
    setEditStop(stop);
    setNewStop({ 
      name: stop.name, 
      route_id: stop.route_id, 
      order: stop.order, 
      lat: stop.lat, 
      lng: stop.lng, 
      minutes_from_last: stop.minutes_from_last 
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm('¿Eliminar esta parada?')) {
      await supabase.from('checkpoints').delete().eq('id', id);
      fetchStops();
    }
  };

  const selectedRouteName = routes.find(r => r.id === selectedRoute)?.name || '';

  const filteredStops = stops.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase())
  );
  const totalPages = Math.ceil(filteredStops.length / STOPS_PER_PAGE);
  const paginatedStops = filteredStops.slice((currentPage - 1) * STOPS_PER_PAGE, currentPage * STOPS_PER_PAGE);

  return (
    <div className="view-container animate-fade-in">
      <div className="view-header">
        <div className="title">
          <div className="icon-box"><MapPin size={28} color="var(--primary)" /></div>
          <div>
            <h2>Gestión de Paradas</h2>
            {selectedRouteName && (
              <p>Ruta: <strong style={{ color: 'var(--primary)' }}>{selectedRouteName}</strong></p>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="search-box">
            <Search size={18} color="var(--text-muted)" />
            <input
              type="text"
              className="input-glass"
              placeholder="Buscar por nombre parada..."
              value={search}
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
            />
          </div>
          <select className="input-glass-sm" value={selectedRoute} onChange={(e) => { setSelectedRoute(e.target.value); setSearch(''); setCurrentPage(1); }}>
            {routes.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <button className="btn btn-primary btn-sm" onClick={() => { setEditStop(null); setShowModal(true); }}>
            <Plus size={18} /> Nueva Parada
          </button>
        </div>
      </div>

      <div className="glass-card table-wrapper">
        {loading ? (
          <div className="loader-center"><Loader2 className="animate-spin" /></div>
        ) : (
          <>
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Orden</th>
                  <th>Nombre Parada</th>
                  <th>Tiempo vs Anterior</th>
                  <th>Coordenadas</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {paginatedStops.length === 0 ? (
                  <tr><td colSpan={5} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>No hay paradas para esta ruta.</td></tr>
                ) : (
                  paginatedStops.map((stop, index) => {
                    const globalIndex = filteredStops.indexOf(stop);
                    return (
                      <tr key={stop.id}>
                        <td><span className="badge-unit" style={{ background: 'var(--glass-bg)' }}>{stop.order}</span></td>
                        <td>
                          <div className="stop-cell">
                            <strong>{stop.name}</strong>
                            {globalIndex < filteredStops.length - 1 && <div className="next-hint">Próxima: {filteredStops[globalIndex + 1].name}</div>}
                          </div>
                        </td>
                        <td>
                          {stop.order === 1 ? (
                            <span className="text-muted">Inicio de ruta</span>
                          ) : (
                            <span className="time-badge"><ArrowDown size={14} /> {stop.minutes_from_last} min</span>
                          )}
                        </td>
                        <td><code style={{ fontSize: '0.8rem' }}>{stop.lat.toFixed(4)}, {stop.lng.toFixed(4)}</code></td>
                        <td className="actions">
                          <button className="btn-icon" onClick={() => handleEdit(stop)}><Edit2 size={16} /></button>
                          <button className="btn-icon danger" onClick={() => handleDelete(stop.id)}><Trash2 size={16} /></button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            {totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '1rem', gap: '1rem', borderTop: '1px solid var(--glass-border)' }}>
                <button className="btn-icon" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}><ChevronLeft size={20} /></button>
                <span style={{ color: 'var(--text-muted)', fontWeight: 'bold' }}>Página {currentPage} de {totalPages}</span>
                <button className="btn-icon" disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)}><ChevronRight size={20} /></button>
              </div>
            )}
          </>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="glass-card modal animate-fade-in">
            <div className="modal-header">
              <h3>{editStop ? 'Editar Parada' : 'Nueva Parada'}</h3>
              <button onClick={() => setShowModal(false)}><X size={20} /></button>
            </div>

            {errorMsg && (
              <div className="error-msg" style={{marginBottom: '1rem'}}>
                 {errorMsg}
              </div>
            )}

            <form onSubmit={handleSave} className="modal-form">
              <div className="input-field">
                <label>Nombre de la Parada</label>
                <input 
                  type="text" 
                  className="input-glass" 
                  value={newStop.name}
                  onChange={e => setNewStop({...newStop, name: e.target.value})}
                  placeholder="Ej: Parada El Viaducto"
                  required 
                />
              </div>

              <div className="dashboard-grid" style={{gridTemplateColumns: '1fr 1fr', padding: 0}}>
                <div className="input-field">
                  <label>¿Después de qué parada?</label>
                  <select 
                    className="input-glass-sm" 
                    onChange={(e) => {
                      const prev = stops.find(s => s.id === e.target.value);
                      if (prev) setNewStop({...newStop, order: prev.order + 1});
                    }}
                  >
                    <option value="">-- Inicio de Ruta --</option>
                    {stops.map(s => <option key={s.id} value={s.id}>{s.name} (Orden {s.order})</option>)}
                  </select>
                </div>
                <div className="input-field">
                  <label>Número de Orden</label>
                  <input 
                    type="number" 
                    className="input-glass" 
                    value={newStop.order}
                    onChange={e => setNewStop({...newStop, order: parseInt(e.target.value)})}
                    required 
                  />
                </div>
              </div>

              <div className="input-field">
                <label>Tiempo estimado desde la parada anterior (minutos)</label>
                <input 
                  type="number" 
                  className="input-glass" 
                  value={newStop.minutes_from_last}
                  onChange={e => setNewStop({...newStop, minutes_from_last: parseInt(e.target.value)})}
                  required 
                />
              </div>

              <div className="dashboard-grid" style={{gridTemplateColumns: '1fr 1fr', padding: 0}}>
                <div className="input-field">
                  <label>Latitud</label>
                  <input 
                    type="number" step="0.0001"
                    className="input-glass" 
                    value={newStop.lat}
                    onChange={e => setNewStop({...newStop, lat: parseFloat(e.target.value)})}
                    required 
                  />
                </div>
                <div className="input-field">
                  <label>Longitud</label>
                  <input 
                    type="number" step="0.0001"
                    className="input-glass" 
                    value={newStop.lng}
                    onChange={e => setNewStop({...newStop, lng: parseFloat(e.target.value)})}
                    required 
                  />
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary"><Save size={18} /> Guardar Parada</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
