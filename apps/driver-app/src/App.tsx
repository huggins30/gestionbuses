import { useState, useEffect } from 'react';
import { supabase } from '../../../packages/shared/supabase';
import { getLocalDayStart, getLocalDayEnd } from '../../../packages/shared/dateUtils';
import { Bus, Check, LogOut, Loader2, QrCode } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { LoginPage } from '../../../packages/ui/Auth';
import '../../../packages/ui/index.css';
import './App.css';

function App() {
  const [session, setSession] = useState<any>(null);
  const [schedule, setSchedule] = useState<any>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [lastLog, setLastLog] = useState<any>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [appState, setAppState] = useState<'loading' | 'login' | 'loadingSchedule' | 'noSchedule' | 'ready'>('loading');

  // Al arrancar: verificar si ya hay una sesión guardada
  useEffect(() => {
    let cancelled = false;
    const timeout = setTimeout(() => {
      if (!cancelled) setAppState('login'); // Safety: si en 5s no responde, ir al login
    }, 5000);

    supabase.auth.getSession().then(async ({ data: { session: existingSession } }) => {
      if (cancelled) return;
      clearTimeout(timeout);
      if (existingSession) {
        await loadProfileAndSchedule(existingSession);
      } else {
        setAppState('login');
      }
    });

    return () => { cancelled = true; clearTimeout(timeout); };
  }, []);

  const loadProfileAndSchedule = async (rawSession: any) => {
    setAppState('loading');
    try {
      // 1. Cargar perfil enriquecido (con unidad asignada)
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('is_active, unit_drivers(unit:units(*))')
        .eq('id', rawSession.user.id)
        .single();

      if (profileError || !profile || !profile.is_active) {
        await supabase.auth.signOut();
        setAppState('login');
        return;
      }

      const enrichedSession = { ...rawSession, profile };
      setSession(enrichedSession);

      // 2. Buscar turno activo
      setAppState('loadingSchedule');

      let scheduleData: any = null;

      // Calcular rango del día de hoy en hora LOCAL (Venezuela UTC-4)
      const todayStart = getLocalDayStart();
      const tomorrowStart = getLocalDayEnd();

      // Primero por driver_id explícito — DE HOY — más reciente primero
      const { data: byDriverList } = await supabase
        .from('schedules')
        .select('*, routes(*), units(*)')
        .eq('status', 'active')
        .eq('driver_id', rawSession.user.id)
        .gte('start_time', todayStart)
        .lt('start_time', tomorrowStart)
        .order('start_time', { ascending: false })
        .limit(1);

      if (byDriverList && byDriverList.length > 0) {
        scheduleData = byDriverList[0];
      } else {
        // Fallback 1: schedule de hoy por unidad asignada
        const assignedUnits: any[] = profile.unit_drivers || [];
        for (const ud of assignedUnits) {
          const unitId = ud?.unit?.id;
          if (!unitId) continue;
          const { data: byUnitList } = await supabase
            .from('schedules')
            .select('*, routes(*), units(*)')
            .eq('status', 'active')
            .eq('unit_id', unitId)
            .gte('start_time', todayStart)
            .lt('start_time', tomorrowStart)
            .order('start_time', { ascending: false })
            .limit(1);
          if (byUnitList && byUnitList.length > 0) {
            scheduleData = byUnitList[0];
            break;
          }
        }

        // Fallback 2: cualquier schedule activo por driver_id (sin filtro de fecha)
        if (!scheduleData) {
          const { data: anyActive } = await supabase
            .from('schedules')
            .select('*, routes(*), units(*)')
            .eq('status', 'active')
            .eq('driver_id', rawSession.user.id)
            .order('start_time', { ascending: false })
            .limit(1);
          if (anyActive && anyActive.length > 0) scheduleData = anyActive[0];
        }
      }

      setSchedule(scheduleData);
      setAppState(scheduleData ? 'ready' : 'noSchedule');

    } catch (err) {
      console.error('Error loading driver session:', err);
      setAppState('login');
    }
  };

  // Timer del reloj
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Cargar último log del schedule activo y suscribirse a nuevos escaneos
  useEffect(() => {
    if (!schedule) return;

    const fetchLogs = async () => {
      const { data } = await supabase
        .from('logs_checkpoints')
        .select('*, checkpoint:checkpoints(name, order, minutes_from_start)')
        .eq('schedule_id', schedule.id)
        .order('arrival_time', { ascending: false });
        
      if (data) {
        setLogs(data);
        if (data.length > 0) setLastLog(data[0]);
        else setLastLog(null);
      }
    };

    fetchLogs();

    // Suscripción en tiempo real a nuevos escaneos
    const channel = supabase
      .channel(`driver-logs-${schedule.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'logs_checkpoints',
        filter: `schedule_id=eq.${schedule.id}`
      }, () => fetchLogs())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [schedule]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setSchedule(null);
    setAppState('login');
  };

  // --- RENDERIZADO SEGÚN ESTADO ---

  if (appState === 'loading') {
    return (
      <div style={{ position: 'fixed', inset: 0, background: 'var(--bg-main, #0f172a)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary, #6366f1)' }}>
        <Loader2 className="animate-spin" size={48} />
      </div>
    );
  }

  if (appState === 'login') {
    return <LoginPage requiredRole="chofer" onSession={(s) => loadProfileAndSchedule(s)} />;
  }

  if (appState === 'loadingSchedule') {
    return (
      <div style={{ position: 'fixed', inset: 0, background: 'var(--bg-main, #0f172a)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem', color: 'var(--primary, #6366f1)' }}>
        <Loader2 className="animate-spin" size={40} />
        <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Buscando tu turno activo...</p>
      </div>
    );
  }

  if (appState === 'noSchedule') {
    const assignedUnit = session?.profile?.unit_drivers?.[0]?.unit;
    return (
      <div className="app-container empty">
        {assignedUnit && (
          <header className="glass-card driver-header" style={{ marginBottom: '2rem' }}>
            <div className="unit-info">
              <Bus size={32} color="var(--primary)" />
              <div>
                <h2>Unidad Asignada: {assignedUnit.internal_number}</h2>
                <p>Placa: {assignedUnit.plate}</p>
              </div>
            </div>
          </header>
        )}
        <div className="glass-card">
          <h1>Fuera de Turno</h1>
          <p>No tienes una ruta activa programada.</p>
          <button className="btn btn-outline" onClick={handleSignOut} style={{ marginTop: '1rem' }}><LogOut size={18} /> Salir</button>
        </div>
      </div>
    );
  }

  // appState === 'ready'
  // Calcular el estado visual a partir del último log
  const statusConfig = !lastLog
    ? { label: 'En Espera del Primer Escaneo', color: 'var(--glass-border)', bg: 'rgba(255,255,255,0.03)', emoji: '⏳' }
    : lastLog.checkpoint?.order === 1
      ? { label: 'Inicio de Ruta', color: '#22c55e', bg: 'rgba(34,197,94,0.1)', emoji: '🏁' }
      : lastLog.status === 'on_time'
        ? { label: 'Tiempo Correcto', color: '#22c55e', bg: 'rgba(34,197,94,0.1)', emoji: '✅' }
        : lastLog.status === 'late'
          ? { label: `ATRASADA`, color: '#ef4444', bg: 'rgba(239,68,68,0.1)', emoji: '🚨' }
          : { label: 'ADELANTADA', color: '#f59e0b', bg: 'rgba(245,158,11,0.1)', emoji: '⚡' };

  return (
    <div className="app-container">
      <header className="glass-card driver-header">
        <div className="unit-info">
          <Bus size={32} color="var(--primary)" />
          <div>
            <h2>Unidad: {schedule.units.internal_number}</h2>
            <p>{schedule.routes.name}</p>
          </div>
        </div>
        <div className="time-display">
          {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </header>

      <main className="driver-layout">
        
        {/* PANEL IZQUIERDO: QR */}
        <div className="glass-card side-panel qr-panel">
          <h3>Identificación de Unidad</h3>
          <div className="qr-box">
             <QRCodeCanvas value={schedule.units?.qr_code || schedule.units?.internal_number || 'UNKNOWN'} size={200} fgColor="#0f172a" bgColor="#ffffff" />
          </div>
          <p style={{fontSize: '0.85rem', color: 'var(--text-muted)'}}>Presenta este código al controlador en cada parada para registrar tu llegada.</p>
        </div>

        {/* PANEL CENTRAL: ESTADO */}
        <div className="center-panel">
          <div className="glass-card status-card" style={{ borderColor: statusConfig.color, background: statusConfig.bg, transition: 'all 0.5s ease' }}>
             <div className="status-header">
                <span style={{ fontSize: '3rem' }}>{statusConfig.emoji}</span>
                <h1 style={{ color: statusConfig.color, margin: '0.5rem 0' }}>{statusConfig.label}</h1>
             </div>

             {lastLog ? (
               <>
                 <div className="diff-value" style={{ color: statusConfig.color }}>
                   {lastLog.diff_minutes > 0 ? `+${lastLog.diff_minutes}` : lastLog.diff_minutes} min
                 </div>
                 <div style={{ marginTop: '1.5rem', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '1rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                   <p style={{ margin: '0 0 4px' }}>📍 Último punto: <strong style={{ color: 'white' }}>{lastLog.checkpoint?.name}</strong></p>
                   <p style={{ margin: 0 }}>🕐 Hora de escaneo: <strong style={{ color: 'white' }}>{new Date(lastLog.arrival_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong></p>
                 </div>
               </>
             ) : (
               <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '1rem' }}>
                 Aún no se ha registrado ningún escaneo en esta ruta.
               </p>
             )}
          </div>
        </div>

        {/* PANEL DERECHO: HISTORIAL */}
        <div className="glass-card side-panel feed-panel">
          <h3>Historial de Hoy</h3>
          <div className="driver-feed">
             {logs.length === 0 ? (
               <p style={{color: 'var(--text-muted)', fontSize: '0.85rem', textAlign: 'center', marginTop: '2rem'}}>Sin escaneos aún.</p>
             ) : (
               logs.map(log => (
                  <div key={log.id} className={`feed-item ${log.status}`}>
                     <div className="time">{new Date(log.arrival_time).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}</div>
                     <div className="marker-dot"></div>
                     <div className="content">
                       <strong>{log.checkpoint?.name}</strong>
                       <span className={`status-pill ${log.status}`}>
                         {log.checkpoint?.order === 1 ? '🏁 INICIO' : (log.status === 'on_time' ? '✅ A TIEMPO' : log.status === 'late' ? `🚨 ATRASADA (+${log.diff_minutes}m)` : `⚡ ADELANTADA (${log.diff_minutes}m)`)}
                       </span>
                     </div>
                  </div>
               ))
             )}
          </div>
        </div>
      </main>

      <footer className="glass-card driver-footer">
          <button className="btn btn-outline" onClick={handleSignOut}><LogOut size={18} /> Salir</button>
          <button className="btn btn-primary"><Check size={18} /> Reportar Final</button>
      </footer>
    </div>
  );
}

export default App;
