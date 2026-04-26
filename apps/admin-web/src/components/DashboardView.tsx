import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, Tooltip } from 'react-leaflet';
import { supabase } from '../../../../packages/shared/supabase';
import { getLocalDayStart, getLocalDayEnd } from '../../../../packages/shared/dateUtils';
import { Activity, Clock, MapPin, Bus, Loader2, Filter, Route, XCircle, Users, X, Map as MapIcon, AlertCircle } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Parche para los iconos de Leaflet
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';
let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;
const MERIDA_POS: [number, number] = [8.5878, -71.1448];

export const DashboardView: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [unitsList, setUnitsList] = useState<any[]>([]);
  const [routesList, setRoutesList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedModalData, setSelectedModalData] = useState<any>(null);
  
  // Estadísticas reales
  const [stats, setStats] = useState({ 
    activeUnits: 0, 
    delays: 0, 
    earlyAlerts: 0,
    staffCount: 0 
  });
  
  // Filtros y Mapa
  const [filterUnit, setFilterUnit] = useState('');
  const [filterRoute, setFilterRoute] = useState('');
  const [mapCenter, setMapCenter] = useState<[number, number]>(MERIDA_POS);
  const [zoom, setZoom] = useState(14.5);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 3;

  const MapController = ({ center, zoom }: { center: [number, number], zoom: number }) => {
    const map = useMap();
    useEffect(() => {
      map.setView(center, zoom, { animate: true });
    }, [center, zoom, map]);
    return null;
  };

  useEffect(() => {
    fetchOptions();
    fetchStats();
    fetchRecentLogs();
    // Suscripción multiplexada en un solo canal
    const dashboardChannel = supabase
      .channel('admin-dashboard-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'logs_checkpoints' }, () => {
        fetchRecentLogs();
        fetchStats();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'units' }, () => {
        fetchOptions();
        fetchStats();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'schedules' }, () => {
        fetchOptions();
        fetchStats();
        fetchRecentLogs();
      })
      .subscribe();

    return () => { 
      supabase.removeChannel(dashboardChannel); 
    };
  }, [filterUnit, filterRoute]);

  // Resetear página al filtrar
  useEffect(() => {
    setCurrentPage(1);
  }, [filterUnit, filterRoute]);

  // Centrar mapa al seleccionar unidad
  useEffect(() => {
    if (filterUnit) {
      const unit = unitsList.find(u => u.id === filterUnit);
      if (unit && unit.last_lat && unit.last_lng) {
        setMapCenter([unit.last_lat, unit.last_lng]);
        setZoom(15);
      }
    } else {
      setMapCenter(MERIDA_POS);
      setZoom(14.5);
    }
  }, [filterUnit, unitsList]);

  const fetchStats = async () => {
    const today = getLocalDayStart();
    const tomorrow = getLocalDayEnd();
    const { count: activeUnits } = await supabase.from('schedules').select('id', { count: 'exact', head: true }).eq('status', 'active');
    const { count: delays } = await supabase.from('logs_checkpoints').select('id', { count: 'exact', head: true }).eq('status', 'late').gte('arrival_time', today).lt('arrival_time', tomorrow);
    const { count: earlyAlerts } = await supabase.from('logs_checkpoints').select('id', { count: 'exact', head: true }).eq('status', 'early').gte('arrival_time', today).lt('arrival_time', tomorrow);
    const { count: staffCount } = await supabase.from('profiles').select('id', { count: 'exact', head: true });
    
    setStats({ 
        activeUnits: activeUnits || 0, 
        delays: delays || 0, 
        earlyAlerts: earlyAlerts || 0,
        staffCount: staffCount || 0 
    });
  };

  const fetchOptions = async () => {
    const { data: units } = await supabase.from('units').select('id, internal_number, plate, model, last_lat, last_lng, show_on_map').order('internal_number');
    const { data: routes } = await supabase.from('routes').select('id, name').order('name');
    const { data: activeSchedules } = await supabase.from('schedules').select('unit_id, driver:profiles(full_name, username)').eq('status', 'active');
    
    const unitsWithDriver = (units || []).map(unit => {
      const sched = (activeSchedules || []).find(s => s.unit_id === unit.id);
      return { ...unit, driver: sched?.driver || null };
    });

    setUnitsList(unitsWithDriver || []);
    setRoutesList(routes || []);
  };

  const fetchRecentLogs = async () => {
    setLoading(true);
    // Filtrar por el rango del día actual en hora LOCAL (Venezuela)
    const today = getLocalDayStart();
    const tomorrow = getLocalDayEnd();

    let query = supabase
      .from('logs_checkpoints')
      .select(`
        id,
        arrival_time,
        status,
        diff_minutes,
        order_violation,
        checkpoint:checkpoints (
          name,
          lat,
          lng,
          order
        ),
        schedule:schedules!inner (
          id, start_time,
          unit:units!inner ( id, internal_number, plate, model, show_on_map ),
          route:routes!inner ( id, name ),
          driver:profiles ( full_name, username )
        )
      `)
      .gte('arrival_time', today)
      .lt('arrival_time', tomorrow)
      .order('arrival_time', { ascending: false })
      .limit(30);

    if (filterUnit) query = query.eq('schedule.unit.id', filterUnit);
    if (filterRoute) query = query.eq('schedule.route.id', filterRoute);

    const { data, error } = await query;
    if (!error) setLogs(data || []);
    setLoading(false);
  };

  const handleToggleVisibility = async (unitId: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from('units')
      .update({ show_on_map: !currentStatus })
      .eq('id', unitId);

    if (!error) {
      // Actualizar lista de unidades
      setUnitsList(prev => prev.map(u => u.id === unitId ? { ...u, show_on_map: !currentStatus } : u));
      // Actualizar logs visibles inmediatamente
      setLogs(prev => prev.map(log => 
        log.schedule.unit.id === unitId 
          ? { ...log, schedule: { ...log.schedule, unit: { ...log.schedule.unit, show_on_map: !currentStatus } } } 
          : log
      ));
    }
  };

  return (
    <div className="dashboard-center animate-fade-in">
      
      {/* 1. TARJETAS DE RESUMEN (ESTADÍSTICAS) */}
      <div className="dashboard-grid">
          <div className="glass-card stat-card">
            <Bus size={32} color="#6366f1" />
            <div className="stat-info">
              <span className="label">Unidades en Ruta</span>
              <span className="value">{stats.activeUnits} / {unitsList.length}</span>
            </div>
          </div>
          <div className="glass-card stat-card">
            <Clock size={32} color="#ef4444" />
            <div className="stat-info">
              <span className="label">Atrasos Hoy</span>
              <span className="value" style={{color: stats.delays > 0 ? '#ef4444' : 'inherit'}}>{stats.delays}</span>
            </div>
          </div>
          <div className="glass-card stat-card">
            <Activity size={32} color="#f59e0b" />
            <div className="stat-info">
              <span className="label">Adelantos Hoy</span>
              <span className="value" style={{color: stats.earlyAlerts > 0 ? '#f59e0b' : 'inherit'}}>{stats.earlyAlerts}</span>
            </div>
          </div>
          <div className="glass-card stat-card">
            <Users size={32} color="#22c55e" />
            <div className="stat-info">
              <span className="label">Personal Registrado</span>
              <span className="value">{stats.staffCount}</span>
            </div>
          </div>
        </div>

      {/* 2. BARRA DE FILTROS */}
      <div className="glass-card filter-bar animate-slide-down" style={{ marginTop: '20px', marginBottom: '20px', padding: '15px' }}>
         <div className="filter-group">
            <Filter size={18} color="var(--primary)" />
            <span className="filter-label">Herramientas de Monitoreo:</span>
            
            <div className="select-wrapper">
               <Bus size={14} />
               <select className="input-glass-sm" value={filterUnit} onChange={(e) => setFilterUnit(e.target.value)}>
                  <option value="">Todas las Unidades</option>
                  {unitsList.map(u => <option key={u.id} value={u.id}>Unidad {u.internal_number}</option>)}
               </select>
            </div>

            <div className="select-wrapper">
               <Route size={14} />
               <select className="input-glass-sm" value={filterRoute} onChange={(e) => setFilterRoute(e.target.value)}>
                  <option value="">Todas las Rutas</option>
                  {routesList.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
               </select>
            </div>

            {(filterUnit || filterRoute) && (
              <button className="btn-clear" onClick={() => { setFilterUnit(''); setFilterRoute(''); }}>
                 <XCircle size={14} /> Limpiar Filtros
              </button>
            )}
         </div>
      </div>

      {/* 3. SECCIÓN DE MAPA */}
      <div className="glass-card map-container-dashboard" id="map-container" style={{ height: '350px', marginBottom: '20px', overflow: 'hidden' }}>
        <MapContainer center={mapCenter} zoom={zoom} style={{ height: '100%', width: '100%' }}>
          <MapController center={mapCenter} zoom={zoom} />
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          
          {/* Marcadores de historial/logs (si no hay unidad seleccionada o coincide y es visible) */}
          {logs.map((log, index) => (
            log.checkpoint && log.schedule?.unit?.show_on_map !== false && (
              <Marker 
                key={log.id} 
                position={[log.checkpoint.lat, log.checkpoint.lng]}
                icon={index === 0 ? L.icon({
                  iconUrl: 'https://cdn-icons-png.flaticon.com/512/684/684908.png', // Icono Pin Rojo/Destacado
                  iconSize: [35, 35],
                  iconAnchor: [17, 35]
                }) : DefaultIcon}
              >
                <Tooltip direction="right" offset={[10, -10]} opacity={0.9} permanent>
                  Unidad {log.schedule?.unit?.internal_number}
                </Tooltip>
                <Popup>
                  <div className="popup-highlight" onClick={() => setSelectedModalData({ type: 'log', data: log })} style={{cursor:'pointer'}}>
                    {index === 0 && <span className="last-scan-badge">ÚLTIMO ESCANEO</span>}
                    <strong>Unidad {log.schedule?.unit?.internal_number}</strong><br/>
                    Reporte: {log.checkpoint.name}<br/>
                    {new Date(log.arrival_time).toLocaleTimeString()}
                    <div className="btn-details" style={{fontSize: '0.75rem', color: '#fff', background: 'var(--primary)', padding: '4px 8px', borderRadius: '4px', textAlign: 'center', fontWeight: 'bold', marginTop: '6px'}}>Ver Detalles</div>
                  </div>
                </Popup>
              </Marker>
            )
          ))}

          {/* Marcadores LIVE de todas las unidades con posición conocida y visibilidad activa */}
          {unitsList.filter(u => u.last_lat && u.last_lng && u.show_on_map !== false).map(unit => (
            <Marker 
              key={`live-${unit.id}`}
              position={[unit.last_lat, unit.last_lng]}
              icon={L.icon({
                iconUrl: 'https://cdn-icons-png.flaticon.com/512/3448/3448339.png', // Icono de bus
                iconSize: filterUnit === unit.id ? [45, 45] : [30, 30],
                iconAnchor: filterUnit === unit.id ? [22, 45] : [15, 30]
              })}
            >
              <Tooltip direction="top" offset={[0, -20]} opacity={0.9} permanent className="font-bold text-primary">
                Unidad {unit.internal_number}
              </Tooltip>
              <Popup>
                 <div className="unit-popup" style={{cursor: 'pointer'}} onClick={() => setSelectedModalData({ type: 'unit', data: unit })}>
                    <strong>Unidad {unit.internal_number}</strong>
                    <p style={{margin: '4px 0'}}>Placa: {unit.plate}</p>
                    {unit.driver && <p style={{color: '#334155', fontWeight: 'bold', margin: '4px 0'}}>Chofer: {unit.driver.full_name || unit.driver.username}</p>}
                    <span className="badge-unit" style={{display: 'inline-block', marginBottom: '8px'}}>En Ruta</span>
                    <div className="btn-details" style={{fontSize: '0.75rem', color: '#fff', background: 'var(--primary)', padding: '6px 12px', borderRadius: '4px', textAlign: 'center', fontWeight: 'bold'}}>Ver Detalles</div>
                 </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {/* 4. TABLA DE REGISTROS RECIENTES */}
      <div className="glass-card table-wrapper">
        <div className="table-header-box">
           <h3><Activity size={20} /> Monitoreo de Registros</h3>
           <p>{filterUnit || filterRoute ? 'Resultados filtrados' : 'Mostrando últimos 10 movimientos de hoy'}</p>
        </div>
        
        {loading ? (
          <div className="loader-center"><Loader2 className="animate-spin" /></div>
        ) : (
          <table className="modern-table">
            <thead>
              <tr>
                <th>Unidad</th>
                <th>Punto de Control</th>
                <th>Ruta</th>
                <th>Estado</th>
                <th>Fecha</th>
                <th>Hora</th>
                <th>T. Transcurrido</th>
                <th>Mapa</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const totalPages = Math.ceil(logs.length / itemsPerPage);
                const paginatedLogs = logs.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

                if (logs.length === 0) {
                  return (<tr><td colSpan={7} style={{textAlign:'center', padding:'30px'}}>No hay movimientos registrados para mostrar.</td></tr>);
                }

                 return (
                   <>
                     {totalPages > 1 && (
                       <tr>
                         <td colSpan={7} style={{ padding: '10px 10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                           <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem' }}>
                             <button 
                               onClick={(e) => { e.stopPropagation(); setCurrentPage(p => Math.max(1, p - 1)); }}
                               disabled={currentPage === 1}
                               className="btn btn-outline"
                               style={{ opacity: currentPage === 1 ? 0.3 : 1, cursor: currentPage === 1 ? 'not-allowed' : 'pointer', padding: '5px 12px' }}
                             >
                               Anterior
                             </button>
                             <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                               Página <strong style={{color: 'white'}}>{currentPage}</strong> de {totalPages}
                             </span>
                             <button 
                               onClick={(e) => { e.stopPropagation(); setCurrentPage(p => Math.min(totalPages, p + 1)); }}
                               disabled={currentPage === totalPages}
                               className="btn btn-outline"
                               style={{ opacity: currentPage === totalPages ? 0.3 : 1, cursor: currentPage === totalPages ? 'not-allowed' : 'pointer', padding: '5px 12px' }}
                             >
                               Siguiente
                             </button>
                           </div>
                         </td>
                       </tr>
                     )}
                     {paginatedLogs.map(log => (
                       <tr key={log.id} className={log.schedule.unit.show_on_map !== false ? 'hover-row' : 'row-dimmed hover-row'} onClick={() => setSelectedModalData({ type: 'log', data: log })} style={{cursor: 'pointer'}}>
                         <td>
                           <div className="unit-cell">
                             <Bus size={16} />
                             <strong>{log.schedule?.unit?.internal_number}</strong>
                           </div>
                         </td>
                         <td><MapPin size={14} /> {log.checkpoint?.name}</td>
                         <td>{log.schedule?.route?.name}</td>
                         <td>
                           <span className={`badge-status ${log.status}`}>
                             {log.checkpoint?.order === 1 ? '🏁 INICIO DE RUTA' :
                              (log.status === 'on_time' ? '✅ TIEMPO CORRECTO' : 
                               log.status === 'late' ? `🚨 ATRASADA (${log.diff_minutes > 0 ? '+' : ''}${log.diff_minutes}m)` : 
                               `⚡ ADELANTADA (${log.diff_minutes}m)`)}
                           </span>
                           {log.order_violation && (
                             <span style={{display:'block', fontSize:'0.65rem', color:'#f59e0b', marginTop:'2px'}}>⚠️ Violación de orden</span>
                           )}
                         </td>
                         <td>{new Date(log.arrival_time).toLocaleDateString()}</td>
                         <td><Clock size={14} /> {new Date(log.arrival_time).toLocaleTimeString()}</td>
                         <td>
                           {log.checkpoint?.order === 1 ? (
                             <span className="text-muted">0 min</span>
                           ) : (
                             <strong>{Math.round((new Date(log.arrival_time).getTime() - new Date(log.schedule.start_time).getTime()) / 60000)} min</strong>
                           )}
                         </td>
                         <td>
                           <button 
                             className={`btn-toggle-sm ${log.schedule.unit.show_on_map !== false ? 'on' : 'off'}`}
                             onClick={(e) => { e.stopPropagation(); handleToggleVisibility(log.schedule.unit.id, log.schedule.unit.show_on_map !== false); }}
                           >
                             {log.schedule.unit.show_on_map !== false ? 'En Mapa' : 'Oculto'}
                           </button>
                         </td>
                       </tr>
                     ))}
                   </>
                 );
              })()}
            </tbody>
          </table>
        )}
      </div>

      {/* MODAL DETALLES DEL LOG O UNIDAD */}
      {selectedModalData && (
        <div className="modal-overlay" onClick={() => setSelectedModalData(null)}>
          <div className="modal-content glass-card animate-zoom-in" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
               <h3 style={{margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'white'}}>
                 {selectedModalData.type === 'log' ? (
                   <AlertCircle size={20} color={selectedModalData.data.status === 'late' ? 'var(--danger)' : 'var(--primary)'}/>
                 ) : (
                   <MapIcon size={20} color="var(--primary)" />
                 )}
                 Detalles de Unidad y Chofer
               </h3>
               <button className="close-btn" onClick={() => setSelectedModalData(null)}><X size={20} /></button>
            </div>
            <div className="modal-body">
               <div className="info-group">
                 <label>Unidad</label>
                 <p>#{selectedModalData.type === 'log' ? selectedModalData.data.schedule?.unit?.internal_number : selectedModalData.data.internal_number}</p>
               </div>
               <div className="info-group">
                 <label>Placa / Modelo</label>
                 <p>{selectedModalData.type === 'log' ? (selectedModalData.data.schedule?.unit?.plate || 'S/N') : selectedModalData.data.plate} - {selectedModalData.type === 'log' ? (selectedModalData.data.schedule?.unit?.model || 'Desconocido') : (selectedModalData.data.model || 'Desconocido')}</p>
               </div>
               <div className="info-group">
                 <label>Chofer</label>
                 <p>{selectedModalData.type === 'log' ? (selectedModalData.data.schedule?.driver?.full_name || selectedModalData.data.schedule?.driver?.username || 'Desconocido') : (selectedModalData.data.driver?.full_name || selectedModalData.data.driver?.username || 'Desconocido')}</p>
               </div>

               {(() => {
                let primaryLog: any = null;
                let prevLog: any = null;

                 if (selectedModalData.type === 'log') {
                   primaryLog = selectedModalData.data;
                   const currentIndex = logs.findIndex(l => l.id === primaryLog.id);
                   prevLog = logs.slice(currentIndex + 1).find(l => l.schedule?.unit?.internal_number === primaryLog.schedule?.unit?.internal_number);
                 } else if (selectedModalData.type === 'unit') {
                   const unitNum = selectedModalData.data.internal_number;
                   const unitLogs = logs.filter(l => l.schedule?.unit?.internal_number === unitNum);
                   primaryLog = unitLogs[0];
                   prevLog = unitLogs[1];
                 }

                 if (!primaryLog) {
                   return (
                     <div className="info-group" style={{gridColumn: 'span 2', marginTop: '1rem', borderTop: '1px solid var(--glass-border)', paddingTop: '1rem'}}>
                       <p style={{color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0, textAlign: 'center'}}>No hay registros de escaneo recientes para esta unidad hoy.</p>
                     </div>
                   );
                 }

                 return (
                   <>
                     <div style={{gridColumn: 'span 2', borderTop: '1px solid var(--glass-border)', paddingTop: '1rem'}}>
                       <h4 style={{margin: 0, fontSize: '0.75rem', color: 'var(--primary)', marginBottom: '0.8rem', letterSpacing: '1px'}}>ÚLTIMO REGISTRO</h4>
                       <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem'}}>
                         <div className="info-group">
                           <label>Punto de Control</label>
                           <p>{primaryLog.checkpoint?.name}</p>
                         </div>
                         <div className="info-group">
                           <label>Estado de Llegada</label>
                           <p className={`status-pill ${primaryLog.status}`} style={{display: 'inline-block', alignSelf: 'start', padding: '4px 8px'}}>
                              {primaryLog.checkpoint?.order === 1 ? '🏁 INICIO DE RUTA' : (primaryLog.status === 'on_time' ? 'TIEMPO CORRECTO' : (primaryLog.status === 'late' ? `ATRASADA ${primaryLog.diff_minutes}m` : `ADELANTADA ${primaryLog.diff_minutes}m`))}
                           </p>
                           <span style={{display: 'block', fontSize: '0.75rem', marginTop: '0.4rem', color: 'var(--text-muted)'}}>
                             Hora: {new Date(primaryLog.arrival_time).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                           </span>
                         </div>
                       </div>
                     </div>

                     {prevLog && (
                       <div style={{gridColumn: 'span 2', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '1rem'}}>
                         <h4 style={{margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.8rem', letterSpacing: '1px'}}>REGISTRO ANTERIOR</h4>
                         <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', opacity: 0.6}}>
                           <div className="info-group">
                             <label>Punto de Control</label>
                             <p>{prevLog.checkpoint?.name}</p>
                           </div>
                           <div className="info-group">
                             <label>Estado de Llegada</label>
                             <p className={`status-pill ${prevLog.status}`} style={{display: 'inline-block', alignSelf: 'start', padding: '4px 8px'}}>
                                {prevLog.checkpoint?.order === 1 ? '🏁 INICIO DE RUTA' : (prevLog.status === 'on_time' ? 'TIEMPO CORRECTO' : (prevLog.status === 'late' ? `ATRASADA ${prevLog.diff_minutes}m` : `ADELANTADA ${prevLog.diff_minutes}m`))}
                             </p>
                             <span style={{display: 'block', fontSize: '0.75rem', marginTop: '0.4rem'}}>
                               Hora: {new Date(prevLog.arrival_time).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                             </span>
                           </div>
                         </div>
                       </div>
                     )}
                   </>
                 );
               })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
