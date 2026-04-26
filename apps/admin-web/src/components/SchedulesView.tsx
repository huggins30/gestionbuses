import React, { useState, useEffect } from 'react';
import { supabase } from '../../../../packages/shared/supabase';
import { Clock, Plus, Trash2, Edit2, Loader2, Save, X, Bus, Route as RouteIcon, User, CheckCircle, XCircle } from 'lucide-react';
import type { Schedule, Unit, Route, Profile } from '../../../../packages/shared/types';

export const SchedulesView: React.FC = () => {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [drivers, setDrivers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  const [newSchedule, setNewSchedule] = useState({
    unit_id: '',
    route_id: '',
    driver_id: '',
    start_time: new Date().toISOString().slice(0, 16),
    status: 'active' as const
  });

  useEffect(() => {
    fetchSchedules();
    fetchOptions();
  }, []);

  const fetchSchedules = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('schedules')
      .select(`
        *,
        unit:units(*),
        route:routes(*),
        driver:profiles(*)
      `)
      .order('start_time', { ascending: false });
    
    if (error) console.error(error);
    else setSchedules(data || []);
    setLoading(false);
  };

  const fetchOptions = async () => {
    const { data: u } = await supabase.from('units').select('*').order('internal_number');
    const { data: r } = await supabase.from('routes').select('*').order('name');
    const { data: p } = await supabase.from('profiles').select('*').eq('role', 'chofer').order('username');
    
    setUnits(u || []);
    setRoutes(r || []);
    setDrivers(p || []);

    if (u?.length) setNewSchedule(prev => ({ ...prev, unit_id: u[0].id }));
    if (r?.length) setNewSchedule(prev => ({ ...prev, route_id: r[0].id }));
    if (p?.length) setNewSchedule(prev => ({ ...prev, driver_id: p[0].id }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const { error } = await supabase.from('schedules').insert([newSchedule]);
      if (error) throw error;
      setShowModal(false);
      fetchSchedules();
    } catch (e: any) {
      setErrorMsg(e.message || 'Error al crear la programación');
    }
  };

  const updateStatus = async (id: string, status: 'finished' | 'cancelled') => {
    const { error } = await supabase.from('schedules').update({ status }).eq('id', id);
    if (!error) fetchSchedules();
  };

  const handleDelete = async (id: string) => {
    if (confirm('¿Eliminar esta programación?')) {
      await supabase.from('schedules').delete().eq('id', id);
      fetchSchedules();
    }
  };

  return (
    <div className="view-container animate-fade-in">
      <div className="view-header">
        <div className="title">
          <Clock size={28} color="var(--primary)" />
          <div>
            <h2>Programación de Salidas</h2>
            <p>Asigna unidades y conductores a rutas específicas</p>
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={18} /> Nueva Salida
        </button>
      </div>

      <div className="glass-card table-wrapper">
        {loading ? (
          <div className="loader-center"><Loader2 className="animate-spin" /></div>
        ) : (
          <table className="modern-table">
            <thead>
              <tr>
                <th>Unidad</th>
                <th>Ruta</th>
                <th>Conductor</th>
                <th>Inicio</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {schedules.map(sch => (
                <tr key={sch.id}>
                  <td>
                    <div className="unit-cell">
                      <Bus size={16} />
                      <strong>{sch.unit?.internal_number}</strong>
                    </div>
                  </td>
                  <td>{sch.route?.name}</td>
                  <td>{sch.driver?.username || 'Sin asignar'}</td>
                  <td>{new Date(sch.start_time).toLocaleString()}</td>
                  <td>
                    <span className={`badge-status ${sch.status}`}>
                      {sch.status === 'active' ? '🟢 ACTIVA' : 
                       sch.status === 'pending' ? '⏳ PENDIENTE' :
                       sch.status === 'finished' ? '🔵 FINALIZADA' : '❌ REGISTRADA'}
                    </span>
                  </td>
                  <td className="actions">
                    {sch.status === 'active' && (
                      <>
                        <button className="btn-icon success" onClick={() => updateStatus(sch.id, 'finished')} title="Finalizar"><CheckCircle size={16} /></button>
                      </>
                    )}
                    <button className="btn-icon danger" onClick={() => handleDelete(sch.id)}><Trash2 size={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="glass-card modal animate-fade-in">
            <div className="modal-header">
              <h3>Programar Nueva Salida</h3>
              <button onClick={() => setShowModal(false)}><X size={20} /></button>
            </div>
            
            {errorMsg && <div className="error-msg">{errorMsg}</div>}

            <form onSubmit={handleSave} className="modal-form">
              <div className="input-field">
                <label>Ruta</label>
                <select 
                   className="input-glass-sm"
                   value={newSchedule.route_id}
                   onChange={e => setNewSchedule({...newSchedule, route_id: e.target.value})}
                >
                   {routes.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              <div className="input-field">
                <label>Unidad (Bus)</label>
                <select 
                   className="input-glass-sm"
                   value={newSchedule.unit_id}
                   onChange={e => setNewSchedule({...newSchedule, unit_id: e.target.value})}
                >
                   {units.map(u => <option key={u.id} value={u.id}>{u.internal_number} - {u.plate}</option>)}
                </select>
              </div>
              <div className="input-field">
                <label>Conductor (Chofer)</label>
                <select 
                   className="input-glass-sm"
                   value={newSchedule.driver_id}
                   onChange={e => setNewSchedule({...newSchedule, driver_id: e.target.value})}
                >
                   {drivers.map(d => <option key={d.id} value={d.id}>{d.username}</option>)}
                </select>
              </div>
              <div className="input-field">
                <label>Fecha y Hora de Salida</label>
                <input 
                  type="datetime-local" 
                  className="input-glass"
                  value={newSchedule.start_time}
                  onChange={e => setNewSchedule({...newSchedule, start_time: e.target.value})}
                  required
                />
              </div>
              
              <div className="modal-actions">
                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary"><Save size={18} /> Iniciar Programación</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
