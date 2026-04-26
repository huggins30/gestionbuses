import React, { useState, useEffect } from 'react';
import { supabase } from '../../../../packages/shared/supabase';
import { getLocalDayStart, getLocalDayEnd, getTodayLocal } from '../../../../packages/shared/dateUtils';
import { CalendarDays, Filter, Loader2, Bus, Route, Trash2, RefreshCw } from 'lucide-react';
import type { Schedule } from '../../../../packages/shared/types';
import { syncPizarraFromFrontend } from '../lib/syncPizarra';

export const DailySchedulesView: React.FC = () => {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Configuración de Unidades por Día (Domingo a Sábado) para la Pizarra
  const [numerosPorDia, setNumerosPorDia] = useState<number[]>([23, 43, 43, 43, 43, 43, 48]);
  
  // Filtro de tiempo en semanas
  const [weeksFilter, setWeeksFilter] = useState(1); // 1, 2, 3, 4
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    fetchSchedules();
  }, [weeksFilter]);

  const handleDelete = async (id: string) => {
    if (confirm('¿Estás seguro de eliminar este turno programado?')) {
      const { error } = await supabase.from('schedules').delete().eq('id', id);
      if (error) {
         alert('Error eliminando: ' + error.message);
      } else {
         fetchSchedules();
      }
    }
  };

  const fetchSchedules = async () => {
    setLoading(true);
    
    // Cálculo de fechas en hora LOCAL
    const now = getLocalDayStart();
    
    const futureDateObj = new Date();
    futureDateObj.setHours(0, 0, 0, 0);
    futureDateObj.setDate(futureDateObj.getDate() + (weeksFilter * 7));
    const futureDate = getLocalDayStart(weeksFilter * 7);

    const { data: scheduleData, error } = await supabase
      .from('schedules')
      .select('*, units(*), routes(*)')
      .gte('start_time', now)
      .lte('start_time', futureDate)
      .order('start_time', { ascending: true })
      .order('dispatch_order', { ascending: true }); // Orden estricto según petición

    if (error) {
       console.error("Fetch Schedules Error:", error);
       alert("Error buscando la programación: " + error.message);
    }
    
    // Si queremos el perfil del conductor:
    const schedulesWithProfile = scheduleData || [];
    for (let s of schedulesWithProfile) {
       if (s.driver_id) {
          const { data: p } = await supabase.from('profiles').select('*').eq('id', s.driver_id).single();
          s.driver = p;
       }
    }

    setSchedules(schedulesWithProfile);
    setLoading(false);
  };

  // Ayuda visual: Agrupar la programación por Día para que sea fácil de leer en la tabla
  const groupedByDate = schedules.reduce((acc, schedule) => {
    // Convertir start_time ISO (Ej: 2026-10-15T00:00:00) a un string de Día local (Ej: 15/10/2026)
    const dateStr = new Date(schedule.start_time).toLocaleDateString();
    if (!acc[dateStr]) acc[dateStr] = [];
    acc[dateStr].push(schedule);
    return acc;
  }, {} as Record<string, Schedule[]>);

  if (loading) return <div className="view-container"><div className="loader-center"><Loader2 className="animate-spin" size={32} color="var(--primary)" /></div></div>;

  return (
    <div className="view-container animate-fade-in">
      <div className="view-header">
        <div className="title">
          <div className="icon-box"><CalendarDays size={28} color="var(--primary)" /></div>
          <div>
            <h2>Visor de Horarios e Itinerarios</h2>
            <p>Visualiza todas las asignaciones programadas organizadas por día y orden de salida</p>
          </div>
        </div>
        
        {/* Selector de Rango solicitado en el Prompt */}
        <div className="search-box" style={{ padding: '0.5rem', display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <button 
            className="btn-primary" 
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            onClick={async () => {
              setIsSyncing(true);
              try {
                const resultMsg = await syncPizarraFromFrontend(numerosPorDia);
                alert(resultMsg);
                fetchSchedules();
              } catch (err: any) {
                alert('Error al sincronizar: ' + err.message);
              } finally {
                setIsSyncing(false);
              }
            }}
            disabled={isSyncing}
          >
            {isSyncing ? <Loader2 size={18} className="animate-spin" /> : <RefreshCw size={18} />}
            Sincronizar Pizarra
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Filter size={18} color="var(--primary)" />
            <span style={{fontWeight: 'bold'}}>Rango Visibilidad:</span>
            <select 
              className="input-glass-sm" 
              style={{ width: '150px' }} 
              value={weeksFilter} 
              onChange={(e) => setWeeksFilter(parseInt(e.target.value))}
            >
               <option value={1}>Próxima Semana</option>
               <option value={2}>2 Semanas</option>
               <option value={3}>3 Semanas</option>
               <option value={4}>4 Semanas</option>
            </select>
          </div>
        </div>
      </div>

      {/* Configuración rápida de la Pizarra */}
      <div className="glass-card" style={{ padding: '1rem', marginBottom: '1rem', display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap', background: 'rgba(255,255,255,0.5)' }}>
        <span style={{ fontWeight: 'bold', fontSize: '0.9rem' }}>⚙️ Unidades por Día (Pizarra):</span>
        {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map((dia, index) => (
          <div key={dia} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{dia}</label>
            <input 
              type="number" 
              className="input-glass-sm" 
              style={{ width: '60px', padding: '0.2rem' }} 
              value={numerosPorDia[index]}
              onChange={(e) => {
                const newArr = [...numerosPorDia];
                newArr[index] = parseInt(e.target.value) || 0;
                setNumerosPorDia(newArr);
              }}
            />
          </div>
        ))}
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: 'auto' }}>Ajusta esto para que coincida exactamente con tu sistema viejo.</span>
      </div>

      <div className="glass-card table-wrapper" style={{ padding: '2rem' }}>
         {Object.keys(groupedByDate).length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
               <CalendarDays size={48} style={{ margin: '0 auto', opacity: 0.2 }} />
               <h3>No hay asignaciones futuras</h3>
               <p>Usa el "Creador de Asignación Diaria" para configurar los próximos días de trabajo.</p>
            </div>
         ) : (
            Object.keys(groupedByDate).map(dateGroup => (
               <div key={dateGroup} className="animate-fade-in" style={{ marginBottom: '3rem' }}>
                  <h3 style={{ 
                     display: 'flex', alignItems: 'center', gap: '0.8rem', 
                     padding: '1rem', background: 'rgba(99, 102, 241, 0.1)', 
                     borderRadius: '8px', marginBottom: '1rem', borderLeft: '4px solid var(--primary)' 
                  }}>
                     <CalendarDays color="var(--primary)" /> Operaciones del: {dateGroup}
                  </h3>
                  
                  <table className="modern-table">
                     <thead>
                        <tr>
                           <th>Orden de Salida <br/> <small>(Sequence)</small></th>
                           <th>Unidad Involucrada</th>
                           <th>Ruta Programada</th>
                           <th>Conductor Asignado</th>
                           <th>Estado Registrado</th>
                           <th>Acciones</th>
                        </tr>
                     </thead>
                     <tbody>
                        {groupedByDate[dateGroup].map(sched => (
                           <tr key={sched.id}>
                              <td>
                                 {/* Visualización clara de la SECUENCIA basada en el index */}
                                 <div className="avatar-sm" style={{ width: '35px', height: '35px', fontSize: '1.2rem'}}>
                                    {sched.dispatch_order || '-'}
                                 </div>
                              </td>
                              <td>
                                 <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                       <Bus size={18} color="var(--text-muted)" />
                                       <strong>Unidad {sched.units?.internal_number}</strong>
                                    </div>
                                    {sched.units?.status === 'disabled' && (
                                       <span style={{color: 'var(--danger)', fontSize: '0.75rem', fontStyle: 'italic', display: 'flex', alignItems: 'center', gap: '4px'}}>
                                          ⚠️ {sched.units?.disabled_reason || 'Deshabilitada'}
                                       </span>
                                    )}
                                 </div>
                              </td>
                              <td>
                                 <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <Route size={18} color="var(--text-muted)" />
                                    {sched.routes?.name}
                                 </div>
                              </td>
                              <td>
                                 {sched.driver?.full_name ? sched.driver.full_name : <span style={{color: 'var(--text-muted)'}}>Pendiente</span>}
                              </td>
                              <td>
                                 {(() => {
                                   const statusMap: Record<string, { label: string; style: string }> = {
                                     pending:   { label: '⏳ En Espera',    style: 'background:rgba(245,158,11,0.15);color:#f59e0b' },
                                     active:    { label: '🟢 En Ruta',      style: 'background:rgba(34,197,94,0.15);color:#22c55e' },
                                     completed: { label: '✅ Finalizado',   style: 'background:rgba(99,102,241,0.15);color:#818cf8' },
                                     finished:  { label: '✅ Finalizado',   style: 'background:rgba(99,102,241,0.15);color:#818cf8' },
                                     cancelled: { label: '❌ Cancelado',    style: 'background:rgba(239,68,68,0.15);color:#ef4444' },
                                   };
                                   const s = statusMap[sched.status] || { label: sched.status, style: '' };
                                   return (
                                     <span style={{ padding: '4px 10px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 600, ...Object.fromEntries(s.style.split(';').filter(Boolean).map(r => r.split(':').map(v => v.trim()) as [string,string])) }}>
                                       {s.label}
                                     </span>
                                   );
                                 })()}
                              </td>
                              <td>
                                 <button className="btn-icon danger" onClick={() => handleDelete(sched.id)} title="Eliminar Turno">
                                   <Trash2 size={16} />
                                 </button>
                              </td>
                           </tr>
                        ))}
                     </tbody>
                  </table>
               </div>
            ))
         )}
      </div>
    </div>
  );
};
