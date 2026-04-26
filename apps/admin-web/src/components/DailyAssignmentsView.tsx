import React, { useState, useEffect } from 'react';
import { supabase } from '../../../../packages/shared/supabase';
import { getTodayLocal } from '../../../../packages/shared/dateUtils';
import { Calendar, Save, ListChecks, Bus, Trash2, ArrowRight } from 'lucide-react';
import type { Unit, Route as RouteType, Profile } from '../../../../packages/shared/types';

export const DailyAssignmentsView: React.FC = () => {
  const [units, setUnits] = useState<Unit[]>([]);
  const [routes, setRoutes] = useState<RouteType[]>([]);
  const [drivers, setDrivers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [targetDate, setTargetDate] = useState('');
  const [selectedRoute, setSelectedRoute] = useState('');
  
  // Selection Logic
  const [availableUnits, setAvailableUnits] = useState<Unit[]>([]);
  const [selectedQueue, setSelectedQueue] = useState<{ unit: Unit, sequence: number, driver_id?: string }[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    const { data: rawUnits } = await supabase.from('units').select('*').order('internal_number');
    const u = rawUnits ? rawUnits.filter((unit: Unit) => unit.status !== 'disabled') : [];
    const { data: r } = await supabase.from('routes').select('*').order('name');
    const { data: d } = await supabase.from('profiles').select('*').eq('role', 'chofer').eq('is_active', true);
    
    setUnits(u || []);
    setAvailableUnits(u || []);
    setRoutes(r || []);
    setDrivers(d || []);
    setLoading(false);
  };

  const handleAddUnit = (unit: Unit) => {
    setAvailableUnits(prev => prev.filter(u => u.id !== unit.id));
    setSelectedQueue(prev => [...prev, { unit, sequence: prev.length + 1 }]);
  };

  const handleRemoveUnit = (queueItem: { unit: Unit, sequence: number }) => {
    setAvailableUnits(prev => [...prev, queueItem.unit].sort((a, b) => a.internal_number.localeCompare(b.internal_number)));
    // Remove and recalculate sequences
    setSelectedQueue(prev => {
      const filtered = prev.filter(item => item.unit.id !== queueItem.unit.id);
      return filtered.map((item, index) => ({ ...item, sequence: index + 1 }));
    });
  };

  const handleDriverChange = (index: number, driverId: string) => {
    setSelectedQueue(prev => {
      const newQueue = [...prev];
      newQueue[index].driver_id = driverId;
      return newQueue;
    });
  };

  const handleSaveDay = async () => {
    if (!targetDate || !selectedRoute) {
      alert('Debes seleccionar una fecha y una ruta para esta programación.');
      return;
    }
    if (selectedQueue.length === 0) {
      alert('Debes añadir al menos una unidad a la fila de salida.');
      return;
    }

    // Prepare inserts
    const inserts = selectedQueue.map(item => ({
      unit_id: item.unit.id,
      route_id: selectedRoute,
      driver_id: item.driver_id || null, // Optional si no se asignan en este momento
      start_time: new Date(`${targetDate}T00:00:00`).toISOString(),
      dispatch_order: item.sequence,
      status: 'pending' // Es una programación futura
    }));

    const { error } = await supabase.from('schedules').insert(inserts);

    if (!error) {
      alert('¡Programación guardada exitosamente!');
      // Retornar a estado inicial
      setAvailableUnits(units);
      setSelectedQueue([]);
      setSelectedRoute('');
      setTargetDate('');
    } else {
      alert('Error guardando programación: ' + error.message);
    }
  };

  if (loading) return <div className="view-container"><div className="loader-center"><div className="animate-spin" /></div></div>;

  return (
    <div className="view-container animate-fade-in">
      <div className="view-header">
        <div className="title">
          <div className="icon-box"><Calendar size={28} color="var(--primary)" /></div>
          <div>
            <h2>Creador de Asignación Diaria</h2>
            <p>Configura fácilmente el orden exacto de salida de tu flota por ruta y fecha</p>
          </div>
        </div>
        <button className="btn btn-primary" onClick={handleSaveDay}>
           <Save size={18} /> Guardar Programación
        </button>
      </div>

      <div className="glass-card" style={{ marginBottom: '20px', display: 'flex', gap: '20px', alignItems: 'flex-start' }}>
         <div className="input-field" style={{ flex: 1 }}>
            <label>1. Fecha de Operación</label>
            <input 
              type="date" 
              className="input-glass" 
              value={targetDate} 
              onChange={e => setTargetDate(e.target.value)} 
              min={getTodayLocal()} // No permite fechas en el pasado
            />
         </div>
         <div className="input-field" style={{ flex: 2 }}>
            <label>2. Ruta de Despacho</label>
            <select className="input-glass" value={selectedRoute} onChange={e => setSelectedRoute(e.target.value)}>
               <option value="">-- Selecciona la Ruta Estratégica --</option>
               {routes.map(r => <option key={r.id} value={r.id}>{r.name} ({r.total_duration_minutes} min)</option>)}
            </select>
         </div>
      </div>

      <div className="main-grid" style={{ gridTemplateColumns: '1fr 2fr' }}>
         {/* Unidades Disponibles */}
         <div className="glass-card">
            <h3 style={{ borderBottom: '1px solid var(--glass-border)', paddingBottom: '1rem', marginBottom: '1rem' }}>
              3. Unidades Disponibles
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
              Clic sobre una unidad para añadirla a la secuencia de salida.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', maxHeight: '400px', overflowY: 'auto', paddingRight: '5px' }}>
               {availableUnits.map(u => (
                 <div key={u.id} 
                      className="glass-card animate-fade-in hover:brightness-125 transition w-full" 
                      style={{ cursor: 'pointer', padding: '10px', margin: 0, border: '1px dashed var(--primary)' }}
                      onClick={() => handleAddUnit(u)}
                 >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                       <Bus size={18} color="var(--primary)"/>
                       <strong style={{ fontSize: '0.9rem' }}>Unidad {u.internal_number}</strong>
                    </div>
                 </div>
               ))}
            </div>
         </div>

         {/* Pizarra / Secuencia de Salida */}
         <div className="glass-card" style={{ background: 'rgba(99, 102, 241, 0.05)' }}>
            <h3 style={{ borderBottom: '1px solid var(--glass-border)', paddingBottom: '1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ListChecks color="var(--primary)" /> 4. Secuencia Programada de Salida
            </h3>
            
            {selectedQueue.length === 0 ? (
               <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                  <ArrowRight size={48} style={{ margin: '0 auto', opacity: 0.2 }} />
                  <p>Aún no hay unidades seleccionadas.</p>
                  <p>Selecciona las unidades de la izquierda para establecer el orden 1, 2, 3...</p>
               </div>
            ) : (
               <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                 {selectedQueue.map((item, index) => (
                   <div key={item.unit.id} className="glass-card animate-slide-down" style={{ display: 'flex', alignItems: 'center', padding: '10px 15px', margin: 0 }}>
                      
                      <div className="avatar-sm" style={{ width: '35px', height: '35px', fontSize: '1.2rem', marginRight: '15px' }}>
                        {item.sequence}
                      </div>
                      
                      <div style={{ flex: 1 }}>
                         <h4 style={{ margin: 0 }}>Unidad {item.unit.internal_number}</h4>
                         <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Placa: {item.unit.plate}</span>
                      </div>

                      <div style={{ flex: 2, padding: '0 20px' }}>
                         <select 
                           className="input-glass-sm" 
                           style={{ width: '100%', margin: 0 }} 
                           value={item.driver_id || ''}
                           onChange={e => handleDriverChange(index, e.target.value)}
                         >
                            <option value="">Chofer a designar (opcional)</option>
                            {drivers.map(d => <option key={d.id} value={d.id}>{d.full_name}</option>)}
                         </select>
                      </div>

                      <button className="btn-icon danger" onClick={() => handleRemoveUnit(item)}>
                        <Trash2 size={18} />
                      </button>
                   </div>
                 ))}
               </div>
            )}
         </div>
      </div>
    </div>
  );
};
