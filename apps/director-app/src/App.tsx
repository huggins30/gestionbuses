import { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Tooltip } from 'react-leaflet';
import { supabase } from '../../../packages/shared/supabase';
import { getLocalDayStart } from '../../../packages/shared/dateUtils';
import { Bell, Map as MapIcon, Activity, AlertCircle, LogOut, Loader2, ShieldAlert, X, User, Route, Clock, MapPin, Bus } from 'lucide-react';
import { LoginPage } from '../../../packages/ui/Auth';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import '../../../packages/ui/index.css';
import './App.css';

// Parche para los iconos de Leaflet (Usando CDN para evitar problemas de importación local en Vite)
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const MERIDA_POS: [number, number] = [8.5878, -71.1448];

function App() {
  const [session, setSession] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [units, setUnits] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [stats, setStats] = useState({ active: 0, delays: 0, earlyAlerts: 0 });
  const [isVerifying, setIsVerifying] = useState(true);
  const [showBellMenu, setShowBellMenu] = useState(false);
  const [readAlerts, setReadAlerts] = useState<string[]>(() => {
    const saved = localStorage.getItem('director_read_alerts');
    if (saved) {
      try { return JSON.parse(saved); } catch(e) { return []; }
    }
    return [];
  });
  const [selectedModalData, setSelectedModalData] = useState<any>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  const [filterUnit, setFilterUnit] = useState('');
  const [filterRoute, setFilterRoute] = useState('');
  const [routesList, setRoutesList] = useState<any[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 3;
  const [feedPage, setFeedPage] = useState(1);
  const feedItemsPerPage = 3;

  const handleToggleVisibility = async (unitId: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from('units')
      .update({ show_on_map: !currentStatus })
      .eq('id', unitId);

    if (!error) {
      setUnits(prev => prev.map(u => u.id === unitId ? { ...u, show_on_map: !currentStatus } : u));
      setLogs(prev => prev.map(log => 
        log.schedule?.unit?.id === unitId 
          ? { ...log, schedule: { ...log.schedule, unit: { ...log.schedule.unit, show_on_map: !currentStatus } } } 
          : log
      ));
    }
  };

  // Resetear página al filtrar
  useEffect(() => {
    setCurrentPage(1);
    setFeedPage(1);
  }, [filterUnit, filterRoute]);

  // Guardar alertas leídas en localStorage
  useEffect(() => {
    localStorage.setItem('director_read_alerts', JSON.stringify(readAlerts));
  }, [readAlerts]);

  // Marcar automáticamente como leída al abrir el modal
  useEffect(() => {
    if (selectedModalData?.type === 'log') {
      const log = selectedModalData.data;
      if ((log.status === 'late' || log.status === 'early') && !readAlerts.includes(log.id)) {
        setReadAlerts(prev => [...prev, log.id]);
      }
    }
  }, [selectedModalData, readAlerts]);

  // 1. GESTIÓN DE SESIÓN
  useEffect(() => {
    let timeoutId: any;

    const verifyAndSetSession = async (currentSession: any) => {
      try {
        if (!currentSession) {
          setSession(null);
        } else {
          const { data, error } = await supabase.from('profiles')
            .select('is_active, role, full_name, username')
            .eq('id', currentSession.user.id)
            .single();
          
          if (!error && data && data.is_active && data.role === 'directivo') {
            setSession(currentSession);
            setUserProfile(data);
          } else {
            if (data && (!data.is_active || data.role !== 'directivo')) {
              alert('Acceso denegado: Usuario inactivo o sin permisos directivos.');
              await supabase.auth.signOut();
            }
            setSession(null);
          }
        }
      } catch (err) {
        console.error("Session verification failed:", err);
      } finally {
        setIsVerifying(false);
        if (timeoutId) clearTimeout(timeoutId);
      }
    };

    // Timeout de seguridad: si en 4 segundos no ha cargado, forzamos a mostrar algo
    timeoutId = setTimeout(() => {
      setIsVerifying(prev => {
        if (prev) console.warn("Safety timeout triggered: Force stopping verification loader.");
        return false;
      });
    }, 4000);

    const initAuth = async () => {
      const { data: { session: initialSession } } = await supabase.auth.getSession();
      await verifyAndSetSession(initialSession);
      
      const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
        if (_event === 'SIGNED_OUT') {
           setSession(null);
           setIsVerifying(false);
        } else if (_event === 'SIGNED_IN') {
           verifyAndSetSession(session);
        }
      });
      return authListener;
    };

    let listener: any;
    initAuth().then(l => listener = l);

    return () => { 
      if (timeoutId) clearTimeout(timeoutId);
      if (listener) listener.subscription.unsubscribe(); 
    };
  }, []);

  // 2. CARGA DE DATOS REAL-TIME
  useEffect(() => {
    if (!session) return;

    const fetchData = async () => {
      // Unidades con Chofer
      const { data: u } = await supabase.from('units').select('*').eq('show_on_map', true);
      const { data: activeSchedules } = await supabase.from('schedules').select('unit_id, driver:profiles(full_name, username)').eq('status', 'active');
      
      const unitsWithDriver = (u || []).map(unit => {
        const sched = (activeSchedules || []).find(s => s.unit_id === unit.id);
        return { ...unit, driver: sched?.driver || null };
      });
      setUnits(unitsWithDriver);

      // Configurar inicio del día en hora LOCAL (Venezuela UTC-4)
      const startOfDay = getLocalDayStart();

      const { data: routesData } = await supabase.from('routes').select('id, name').order('name');
      setRoutesList(routesData || []);

      // Últimos logs (recorrido) del DÍA ACTUAL
      const { data: l } = await supabase.from('logs_checkpoints').select(`
        id, arrival_time, status, diff_minutes, order_violation,
        checkpoint:checkpoints(name, order),
        schedule:schedules(
           id, start_time,
           unit:units(id, internal_number, plate, model, show_on_map),
           route:routes(id, name),
           driver:profiles(full_name, username)
        )
      `)
      .gte('arrival_time', startOfDay)
      .order('arrival_time', { ascending: false })
      .limit(30);
      
      setLogs(l || []);

      // Estadísticas
      const { count: act } = await supabase.from('schedules').select('id', { count: 'exact', head: true }).eq('status', 'active');
      const { count: del } = await supabase.from('logs_checkpoints').select('id', { count: 'exact', head: true })
        .gte('arrival_time', startOfDay)
        .eq('status', 'late');
      const { count: earlyCount } = await supabase.from('logs_checkpoints').select('id', { count: 'exact', head: true })
        .gte('arrival_time', startOfDay)
        .eq('status', 'early');
      
      setStats({ active: act || 0, delays: del || 0, earlyAlerts: earlyCount || 0 });
    };

    fetchData();

    // Suscripción a logs en tiempo real
    const channel = supabase
      .channel('director-feed')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'logs_checkpoints' }, () => {
         fetchData();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'units' }, (payload) => {
         setUnits(prev => prev.map(u => u.id === payload.new.id ? { ...u, ...payload.new } : u));
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [session]);

  if (isVerifying) {
    return <div className="loader-overlay-fullscreen"><Loader2 className="animate-spin" size={48} /></div>;
  }

  if (!session) {
    return <LoginPage requiredRole="directivo" onSession={setSession} />;
  }

  // Alertas: tanto atrasos como adelantos generan notificación al director
  const unreadAlerts = logs.filter(l => (l.status === 'late' || l.status === 'early') && !readAlerts.includes(l.id));



  return (
    <div className="director-layout">
      {/* HEADER DINÁMICO */}
      <header className="glass-card main-header">
        <div className="title">
          <ShieldAlert size={32} color="var(--primary)" />
          <div>
            <h1>Centro de Monitoreo Directivo</h1>
            <p style={{fontSize: '0.8rem', color: 'var(--text-muted)'}}>{stats.active} unidades en ruta actualmente</p>
            {userProfile && (
               <p style={{fontSize: '0.8rem', color: 'var(--primary)', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '4px'}}>
                 <User size={12} /> Sesión activa: {userProfile.full_name || userProfile.username}
               </p>
            )}
          </div>
        </div>

        <div className="header-actions">
           {/* CAMPANITA DE NOTIFICACIONES */}
           <div className="notification-bell-container" ref={bellRef}>
               <button className={`bell-btn ${unreadAlerts.length > 0 ? 'has-alerts' : ''}`} onClick={() => setShowBellMenu(!showBellMenu)}>
                 <Bell size={24} />
                 {unreadAlerts.length > 0 && <span className="counter">{unreadAlerts.length}</span>}
               </button>
               
               {showBellMenu && (
                 <div className="bell-dropdown glass-card animate-slide-up">
                    <h4>Alertas de Itinerario ({unreadAlerts.length})</h4>
                    <div className="dropdown-list">
                       {unreadAlerts.length > 0 ? unreadAlerts.map(l => (
                          <div key={l.id} className={`dropdown-item ${l.status}`} onClick={() => { 
                             setSelectedModalData({ type: 'log', data: l }); 
                             setShowBellMenu(false); 
                          }} style={{cursor: 'pointer'}}>
                            <AlertCircle size={16} color={l.status === 'late' ? '#ef4444' : '#f59e0b'} />
                            <div className="desc">
                               <strong>Unidad {l.schedule?.unit?.internal_number}</strong>
                               <p>{l.status === 'late' 
                                 ? `🚨 ATRASADA +${l.diff_minutes} min en ${l.checkpoint?.name}` 
                                 : `⚡ ADELANTADA ${l.diff_minutes} min en ${l.checkpoint?.name}`}
                               </p>
                               {l.order_violation && <p style={{color:'#f59e0b', fontSize:'0.7rem'}}>⚠️ Violación de orden de despacho</p>}
                            </div>
                         </div>
                       )) : <p className="empty-msg">Sin alertas activas</p>}
                    </div>
                 </div>
               )}
           </div>

           <button className="btn btn-outline" onClick={() => supabase.auth.signOut()}>
              <LogOut size={16} /> Salir
           </button>
        </div>
      </header>

      {/* DASHBOARD GRID */}
      <div className="main-grid">
        {/* LADO IZQUIERDO: MAPA (IGUAL AL ADMIN) */}
        <div className="glass-card map-panel">
          <div className="panel-header">
             <div style={{display:'flex', alignItems:'center', gap:'0.8rem'}}>
                <MapIcon size={18} color="var(--primary)" />
                <h3 style={{margin:0}}>Ubicación en Tiempo Real (Mérida)</h3>
             </div>
             <div className="live-pill">LIVE</div>
          </div>
          <div className="map-wrapper">
             <MapContainer center={MERIDA_POS} zoom={15} style={{ height: '100%', width: '100%' }}>
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                {units.map(unit => (
                  unit.last_lat && (
                    <Marker key={unit.id} position={[unit.last_lat, unit.last_lng]}>
                      <Tooltip direction="top" offset={[0, -20]} opacity={0.9} permanent className="unit-tooltip">
                        #{unit.internal_number}
                      </Tooltip>
                      <Popup>
                         <div className="unit-popup" style={{cursor: 'pointer'}} onClick={() => setSelectedModalData({ type: 'unit', data: unit })}>
                            <strong>Unidad {unit.internal_number}</strong>
                            <p style={{margin: '4px 0'}}>Placa: {unit.plate}</p>
                            {unit.driver && <p style={{color: '#334155', fontWeight: 'bold', margin: '4px 0'}}>Chofer: {unit.driver.full_name || unit.driver.username}</p>}
                            <span className="badge-unit" style={{display: 'inline-block', marginBottom: '8px'}}>En Ruta</span>
                            <div className="btn-details" style={{fontSize: '0.75rem', color: '#fff', background: 'var(--primary)', padding: '6px 12px', borderRadius: '4px', textAlign: 'center', fontWeight: 'bold', transition: 'background 0.2s'}}>Ver Detalles</div>
                         </div>
                      </Popup>
                    </Marker>
                  )
                ))}
             </MapContainer>
          </div>


        </div>

        {/* LADO DERECHO: FEED DE ESCANEO */}
        <div className="glass-card feed-panel">
           <div className="panel-header">
              <Activity size={18} color="var(--primary)" />
              <h3 style={{margin:0}}>Seguimiento de Escaneo</h3>
           </div>
           <div className="feed-list">
             {(() => {
               const filteredDocs = logs
                 .filter(log => !filterUnit || log.schedule?.unit?.id === filterUnit)
                 .filter(log => !filterRoute || log.schedule?.route?.id === filterRoute);
               
               const totalFeedPages = Math.ceil(filteredDocs.length / feedItemsPerPage);
               const paginatedFeed = filteredDocs.slice((feedPage - 1) * feedItemsPerPage, feedPage * feedItemsPerPage);

               return (
                 <>
                   {totalFeedPages > 1 && (
                     <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.8rem', padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.05)', marginBottom: '10px' }}>
                       <button 
                         onClick={(e) => { e.stopPropagation(); setFeedPage(p => Math.max(1, p - 1)); }}
                         disabled={feedPage === 1}
                         style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', color: 'white', padding: '4px 10px', borderRadius: '4px', cursor: feedPage === 1 ? 'not-allowed' : 'pointer', fontSize: '0.75rem', opacity: feedPage === 1 ? 0.3 : 1 }}
                       >
                         Anterior
                       </button>
                       <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{feedPage} / {totalFeedPages}</span>
                       <button 
                         onClick={(e) => { e.stopPropagation(); setFeedPage(p => Math.min(totalFeedPages, p + 1)); }}
                         disabled={feedPage === totalFeedPages}
                         style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', color: 'white', padding: '4px 10px', borderRadius: '4px', cursor: feedPage === totalFeedPages ? 'not-allowed' : 'pointer', fontSize: '0.75rem', opacity: feedPage === totalFeedPages ? 0.3 : 1 }}
                       >
                         Siguiente
                       </button>
                     </div>
                   )}
                   {paginatedFeed.map(log => (
                     <div key={log.id} className={`feed-item ${log.status}`} onClick={() => setSelectedModalData({ type: 'log', data: log })} style={{cursor: 'pointer'}}>
                        <div className="time">
                          {new Date(log.arrival_time).toLocaleDateString()} - {new Date(log.arrival_time).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                        </div>
                        <div className="marker-dot"></div>
                        <div className="content">
                           <div className="header-feed">
                              <strong>Unidad {log.schedule?.unit?.internal_number}</strong>
                              <span className={`status-pill ${log.status}`}>
                                 {log.checkpoint?.order === 1 ? '🏁 INICIO DE RUTA' : 
                                  (log.status === 'on_time' ? '✅ TIEMPO CORRECTO' : (log.status === 'late' ? `🚨 ATRASADA ${log.diff_minutes}m` : `⚡ ADELANTADA ${log.diff_minutes}m`))}
                              </span>
                           </div>
                           <p>Punto: {log.checkpoint?.name}</p>
                           {(() => {
                             // Buscar el log anterior para este mismo viaje (schedule) en la lista TOTAL de logs (no solo los paginados)
                             const currentIndex = logs.findIndex(l => l.id === log.id);
                             const prevLogForSchedule = logs.slice(currentIndex + 1).find(l => l.schedule?.id === log.schedule?.id);
                             if (prevLogForSchedule) {
                               const duration = Math.round((new Date(log.arrival_time).getTime() - new Date(prevLogForSchedule.arrival_time).getTime()) / 60000);
                               if (duration < 1440 && duration >= 0) {
                                  return <span style={{fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 'bold'}}>⏱️ Tramo: {duration} min</span>;
                               }
                             }
                             return null;
                           })()}
                        </div>
                     </div>
                   ))}
                 </>
               );
             })()}
           </div>
        </div>
      </div>

      {/* TABLA DE REGISTROS RECIENTES */}
      <div className="glass-card table-wrapper" style={{ marginTop: '20px' }}>
        <div className="table-header-box" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
           <div>
             <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}><Activity size={20} /> Monitoreo de Registros</h3>
             <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>{filterUnit || filterRoute ? 'Resultados filtrados' : 'Mostrando últimos 30 movimientos de hoy'}</p>
           </div>
           
           <div className="filter-group" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <div className="select-wrapper" style={{ position: 'relative' }}>
                 <Bus size={14} style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)' }} />
                 <select className="input-glass-sm" style={{ paddingLeft: '28px' }} value={filterUnit} onChange={(e) => setFilterUnit(e.target.value)}>
                    <option value="">Todas las Unidades</option>
                    {units.map(u => <option key={u.id} value={u.id}>Unidad {u.internal_number}</option>)}
                 </select>
              </div>

              <div className="select-wrapper" style={{ position: 'relative' }}>
                 <Route size={14} style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)' }} />
                 <select className="input-glass-sm" style={{ paddingLeft: '28px' }} value={filterRoute} onChange={(e) => setFilterRoute(e.target.value)}>
                    <option value="">Todas las Rutas</option>
                    {routesList.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                 </select>
              </div>
              
              {(filterUnit || filterRoute) && (
                <button className="btn-clear" style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.2)', color: 'white', borderRadius: '4px', cursor: 'pointer', padding: '0 8px', fontSize: '0.8rem' }} onClick={() => { setFilterUnit(''); setFilterRoute(''); }}>
                   <X size={14} /> Limpiar
                </button>
              )}
           </div>
        </div>
        
        <div style={{ overflowX: 'auto' }}>
          <table className="modern-table" style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse', minWidth: '700px' }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                <th style={{ padding: '10px' }}>Unidad</th>
                <th style={{ padding: '10px' }}>Punto de Control</th>
                <th style={{ padding: '10px' }}>Ruta</th>
                <th style={{ padding: '10px' }}>Estado</th>
                <th style={{ padding: '10px' }}>Hora</th>
                <th style={{ padding: '10px' }}>T. Transcurrido</th>
                <th style={{ padding: '10px' }}>Mapa</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const filteredLogs = logs
                  .filter(log => !filterUnit || log.schedule?.unit?.id === filterUnit)
                  .filter(log => !filterRoute || log.schedule?.route?.id === filterRoute);
                
                const totalPages = Math.ceil(filteredLogs.length / itemsPerPage);
                const paginatedLogs = filteredLogs.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

                if (filteredLogs.length === 0) {
                  return (<tr><td colSpan={6} style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>No hay registros recientes para el día de hoy</td></tr>);
                }

                 return (
                   <>
                     {totalPages > 1 && (
                       <tr>
                         <td colSpan={6} style={{ padding: '10px 10px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                           <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem' }}>
                             <button 
                               onClick={(e) => { e.stopPropagation(); setCurrentPage(p => Math.max(1, p - 1)); }}
                               disabled={currentPage === 1}
                               style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--glass-border)', color: 'white', padding: '4px 12px', borderRadius: '6px', cursor: currentPage === 1 ? 'not-allowed' : 'pointer', fontSize: '0.8rem', transition: 'all 0.2s' }}
                             >
                               Anterior
                             </button>
                             <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                               Página <strong style={{color: 'white'}}>{currentPage}</strong> de {totalPages}
                             </span>
                             <button 
                               onClick={(e) => { e.stopPropagation(); setCurrentPage(p => Math.min(totalPages, p + 1)); }}
                               disabled={currentPage === totalPages}
                               style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--glass-border)', color: 'white', padding: '4px 12px', borderRadius: '6px', cursor: currentPage === totalPages ? 'not-allowed' : 'pointer', fontSize: '0.8rem', transition: 'all 0.2s' }}
                             >
                               Siguiente
                             </button>
                           </div>
                         </td>
                       </tr>
                     )}
                     {paginatedLogs.map(log => (
                       <tr key={log.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', cursor: 'pointer', opacity: log.schedule?.unit?.show_on_map !== false ? 1 : 0.5, transition: 'background 0.2s' }} onClick={() => setSelectedModalData({ type: 'log', data: log })} onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'} onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}>
                         <td style={{ padding: '10px' }}>
                           <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                             <Bus size={16} color="var(--primary)" />
                             <strong>{log.schedule?.unit?.internal_number}</strong>
                           </div>
                         </td>
                         <td style={{ padding: '10px' }}><div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><MapPin size={14} /> {log.checkpoint?.name}</div></td>
                         <td style={{ padding: '10px' }}>{log.schedule?.route?.name}</td>
                         <td style={{ padding: '10px' }}>
                           <span className={`badge-status ${log.status}`} style={{ fontSize: '0.65rem', fontWeight: '800', padding: '4px 8px', borderRadius: '6px', background: log.checkpoint?.order === 1 ? 'rgba(34,102,241,0.15)' : (log.status === 'on_time' ? 'rgba(34,197,94,0.15)' : (log.status === 'late' ? 'rgba(239,68,68,0.15)' : 'rgba(245,158,11,0.15)')), color: log.checkpoint?.order === 1 ? '#818cf8' : (log.status === 'on_time' ? '#4ade80' : (log.status === 'late' ? '#f87171' : '#fbbf24')), border: `1px solid ${log.checkpoint?.order === 1 ? 'rgba(34,102,241,0.3)' : (log.status === 'on_time' ? 'rgba(34,197,94,0.3)' : (log.status === 'late' ? 'rgba(239,68,68,0.3)' : (log.status === 'early' ? 'rgba(245,158,11,0.3)' : 'rgba(255,255,255,0.1)')))}` }}>
                              {log.checkpoint?.order === 1 ? '🏁 INICIO DE RUTA' : (log.status === 'on_time' ? '✅ TIEMPO CORRECTO' : log.status === 'late' ? `🚨 ATRASADA (+${log.diff_minutes}m)` : `⚡ ADELANTADA (${log.diff_minutes}m)`)}
                            </span>
                            {log.order_violation && (
                              <span style={{display:'block', fontSize:'0.6rem', color:'#f59e0b', marginTop:'2px'}}>⚠️ Violación de orden</span>
                            )}
                         </td>
                         <td style={{ padding: '10px' }}><div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Clock size={14} /> {new Date(log.arrival_time).toLocaleTimeString()}</div></td>
                         <td style={{ padding: '10px' }}>
                           {log.checkpoint?.order === 1 ? (
                             <span className="text-muted">0 min</span>
                           ) : (
                             <strong>{Math.round((new Date(log.arrival_time).getTime() - new Date(log.schedule?.start_time).getTime()) / 60000)} min</strong>
                           )}
                         </td>
                         <td style={{ padding: '10px' }}>
                           <button 
                             style={{ border: 'none', borderRadius: '4px', padding: '4px 8px', fontSize: '0.7rem', fontWeight: 'bold', cursor: 'pointer', background: log.schedule?.unit?.show_on_map !== false ? 'var(--primary)' : 'rgba(255,255,255,0.1)', color: 'white', transition: 'all 0.2s' }}
                             onClick={(e) => { e.stopPropagation(); handleToggleVisibility(log.schedule?.unit?.id, log.schedule?.unit?.show_on_map !== false); }}
                             onMouseEnter={(e) => { if(log.schedule?.unit?.show_on_map !== false) e.currentTarget.style.filter = 'brightness(1.2)' }}
                             onMouseLeave={(e) => { if(log.schedule?.unit?.show_on_map !== false) e.currentTarget.style.filter = 'brightness(1)' }}
                           >
                             {log.schedule?.unit?.show_on_map !== false ? 'En Mapa' : 'Oculto'}
                           </button>
                         </td>
                       </tr>
                     ))}
                   </>
                 );
               })()}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL DETALLES DEL LOG O UNIDAD */}
      {selectedModalData && (
        <div className="modal-overlay" onClick={() => setSelectedModalData(null)}>
          <div className="modal-content glass-card animate-zoom-in" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
               <h3 style={{margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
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
                   prevLog = logs.slice(currentIndex + 1).find(l => l.schedule?.id === primaryLog.schedule?.id);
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

      <style>{`
        .loader-overlay-fullscreen {
          position: fixed;
          inset: 0;
          background: var(--bg-main);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 9999;
          color: var(--primary);
        }
        .header-actions { display: flex; gap: 1.5rem; align-items: center; }
        .notification-bell-container { position: relative; }
        .bell-btn { background: none; border: none; color: white; cursor: pointer; position: relative; padding: 10px; border-radius: 50%; transition: all 0.2s; }
        .bell-btn:hover { background: rgba(255,255,255,0.1); }
        .bell-btn.has-alerts { color: var(--warning); filter: drop-shadow(0 0 5px var(--warning)); }
        .bell-btn .counter { position: absolute; top: 0; right: 0; background: var(--danger); color: white; font-size: 0.7rem; font-weight: 800; padding: 2px 6px; border-radius: 10px; border: 2px solid #0f172a; }
        
        .bell-dropdown { position: absolute; top: 120%; right: 0; width: 340px; z-index: 2000; padding: 1.2rem; display: flex; flex-direction: column; gap: 1rem; background: #0f172a; border: 1px solid var(--glass-border); box-shadow: 0 10px 40px rgba(0,0,0,0.7); border-radius: 12px; }
        .bell-dropdown h4 { margin: 0; font-size: 0.95rem; border-bottom: 1px solid var(--glass-border); padding-bottom: 0.8rem; color: white; }
        .dropdown-list { max-height: 320px; overflow-y: auto; display: flex; flex-direction: column; gap: 0.5rem; padding-right: 5px; }
        .dropdown-list::-webkit-scrollbar { width: 4px; }
        .dropdown-list::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.2); border-radius: 4px; }
        .dropdown-item { display: flex; gap: 1rem; padding: 1rem; background: rgba(255,255,255,0.03); border-radius: 8px; font-size: 0.85rem; transition: background 0.2s, transform 0.2s; }
        .dropdown-item:hover { background: rgba(255,255,255,0.1); transform: translateY(-2px); }
        .dropdown-item.late { border-left: 4px solid var(--danger); }
        .dropdown-item.early { border-left: 4px solid #f59e0b; }
        .dropdown-item p { margin: 0; color: var(--text-muted); font-size: 0.8rem; margin-top: 4px; }

        .main-grid { display: grid; grid-template-columns: 1fr 340px; gap: 20px; margin-top: 20px; height: 600px; }
        .map-panel { height: 100%; display: flex; flex-direction: column; overflow: hidden; }
        .feed-panel { height: 100%; display: flex; flex-direction: column; gap: 1rem; overflow: hidden; background: rgba(15,23,42,0.4); }
        .feed-list { flex: 1; overflow-y: auto; padding-left: 1rem; display: flex; flex-direction: column; padding-right: 5px; }
        .feed-list::-webkit-scrollbar { width: 4px; }
        .feed-list::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.2); border-radius: 4px; }
        .feed-item { position: relative; padding: 1rem 1rem 1.5rem 1.5rem; border-left: 2px solid var(--glass-border); transition: background 0.3s, border-color 0.3s; border-radius: 0 8px 8px 0; margin-bottom: 0.5rem; }
        .feed-item:hover { background: rgba(255,255,255,0.03); border-left-color: var(--primary); }
        .feed-item:last-child { border-left-color: transparent; }
        .feed-item .marker-dot { position: absolute; left: -7px; top: 1.2rem; width: 12px; height: 12px; border-radius: 50%; background: var(--glass-border); border: 2px solid #0f172a; transition: transform 0.3s; }
        .feed-item:hover .marker-dot { transform: scale(1.3); }
        .feed-item.on_time .marker-dot { background: var(--success); }
        .feed-item.late .marker-dot { background: var(--danger); }
        .feed-item.early .marker-dot { background: #f59e0b; }
        .feed-item .time { font-size: 0.75rem; color: var(--text-muted); margin-bottom: 0.5rem; font-weight: 500; }
        .header-feed { display: flex; justify-content: space-between; align-items: start; margin-bottom: 0.4rem; }
        .status-pill { font-size: 0.65rem; font-weight: 800; padding: 4px 8px; border-radius: 6px; text-transform: uppercase; letter-spacing: 0.5px; }
        .status-pill.on_time { background: rgba(34,197,94,0.15); color: #4ade80; border: 1px solid rgba(34,197,94,0.3); }
        .status-pill.late { background: rgba(239,68,68,0.15); color: #f87171; border: 1px solid rgba(239,68,68,0.3); }
        .status-pill.early { background: rgba(245,158,11,0.15); color: #fbbf24; border: 1px solid rgba(245,158,11,0.3); }
        
        .unit-tooltip { background: var(--primary) !important; color: white !important; border: none !important; font-weight: bold !important; padding: 4px 8px !important; border-radius: 6px !important; box-shadow: 0 4px 10px rgba(0,0,0,0.3) !important; }
        .unit-popup { color: #0f172a; font-family: 'Inter', system-ui, sans-serif; }
        .unit-popup strong { font-size: 1.1rem; color: #1e293b; display: block; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
        .unit-popup .btn-details:hover { background: #2563eb !important; }

        .modal-overlay { position: fixed; inset: 0; background: rgba(15,23,42,0.8); backdrop-filter: blur(8px); z-index: 10000; display: flex; align-items: center; justify-content: center; }
        .modal-content { background: #0f172a; width: 100%; max-width: 400px; padding: 1.5rem; border-radius: 12px; display: flex; flex-direction: column; gap: 0.8rem; position: relative; border: 1px solid rgba(255,255,255,0.1); box-shadow: 0 20px 50px rgba(0,0,0,0.5); max-height: 90vh; }
        .modal-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 0.8rem; margin-bottom: 0.5rem; }
        .close-btn { background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); color: var(--text-muted); cursor: pointer; transition: all 0.2s; border-radius: 50%; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; }
        .close-btn:hover { color: white; background: rgba(255,255,255,0.1); transform: rotate(90deg); }
        .modal-body { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; overflow-y: auto; padding-right: 5px; }
        .modal-body::-webkit-scrollbar { width: 4px; }
        .modal-body::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.2); border-radius: 4px; }
        .info-group { display: flex; flex-direction: column; gap: 0.3rem; }
        .info-group label { font-size: 0.7rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; }
        .info-group p { margin: 0; font-size: 0.9rem; font-weight: 500; color: white; }
        .info-group:nth-child(3), .info-group:nth-child(4) { grid-column: span 2; }
      `}</style>
    </div>
  );
}

export default App;
