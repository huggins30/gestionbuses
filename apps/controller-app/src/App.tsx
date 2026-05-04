import { useState, useEffect } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { supabase } from '../../../packages/shared/supabase';
import { toLocalISO } from '../../../packages/shared/dateUtils';
import { CheckCircle, AlertTriangle, MapPin, Loader2, XCircle } from 'lucide-react';
import { LoginPage } from '../../../packages/ui/Auth';
import '../../../packages/ui/index.css';
import './App.css';

function App() {
  const [session, setSession] = useState<any>(null);
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<any>(null);
  const [statusMessage, setStatusMessage] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [isVerifying, setIsVerifying] = useState(true);
  const [checkpoints, setCheckpoints] = useState<any[]>([]);

  useEffect(() => {
    const verifyAndSetSession = async (currentSession: any) => {
      if (!currentSession) {
        setSession(null);
        setIsVerifying(false);
        return;
      }

      try {
        const { data } = await supabase.from('profiles')
          .select('is_active')
          .eq('id', currentSession.user.id)
          .single();

        if (data && data.is_active) {
          setSession(currentSession);
        } else {
          await supabase.auth.signOut();
          setSession(null);
        }
      } catch (err) {
        setSession(null);
      } finally {
        setIsVerifying(false);
      }
    };

    // Consultar sesión inicial
    supabase.auth.getSession().then(({ data: { session } }) => {
      verifyAndSetSession(session);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (_event === 'SIGNED_IN') {
        verifyAndSetSession(session);
      } else if (_event === 'SIGNED_OUT') {
        setSession(null);
        setIsVerifying(false);
      }
    });
    
    fetchCheckpoints();
    return () => { authListener.subscription.unsubscribe(); };
  }, []);

  const fetchCheckpoints = async () => {
    const { data } = await supabase.from('checkpoints').select('*').order('order', { ascending: true });
    setCheckpoints(data || []);
  };

  useEffect(() => {
    if (!session || !selectedCheckpoint) return;

    const scanner = new Html5QrcodeScanner("reader", { 
      fps: 10, 
      qrbox: { width: 250, height: 250 } 
    }, false);

    scanner.render((result) => {
      processScan(result);
      scanner.clear(); // Pausar tras escanear
    }, () => {});

    return () => { scanner.clear().catch(() => {}); };
  }, [session, selectedCheckpoint]);

  const processScan = async (scannedCode: string) => {
    setLoading(true);
    setStatusMessage(null);

    try {
      // 1. Buscar la unidad por su QR
      const { data: unit } = await supabase
        .from('units')
        .select('id, internal_number')
        .eq('qr_code', scannedCode)
        .maybeSingle();

      if (!unit) {
        setStatusMessage({ type: 'error', text: `QR Inválido: "${scannedCode}" no reconocido.` });
        setLoading(false);
        return;
      }

      // 2. Buscar si esa unidad tiene una ruta activa o programada
      const { data: schedules, error: schError } = await supabase
        .from('schedules')
        .select(`
          id, 
          start_time,
          status,
          dispatch_order,
          route_id,
          routes(name)
        `)
        .in('status', ['active', 'pending'])
        .eq('unit_id', unit.id)
        .order('start_time', { ascending: false });

      console.log(`Buscando programación para unidad ${unit.internal_number}:`, schedules);

      const schedule = schedules?.[0];

      if (schError || !schedule) {
        setStatusMessage({ 
          type: 'error', 
          text: `La Unidad ${unit.internal_number} existe, pero no tiene viajes 'Activos' ni 'Pendientes' en el sistema ahora mismo.` 
        });
        setLoading(false);
        return;
      }

      // ═══════════════════════════════════════════════════════════
      // 3. DETERMINAR TIEMPO DE INICIO (ESTABLECER ORDEN DINÁMICO)
      // ═══════════════════════════════════════════════════════════
      let actualStartTime = new Date(schedule.start_time);
      const now = new Date();

      if (selectedCheckpoint.order === 1) {
        actualStartTime = now;
      } else if (schedule.status === 'pending') {
        // Si escanea un punto intermedio "saltándose" el origen
        actualStartTime = new Date(now.getTime() - (selectedCheckpoint.minutes_from_start * 60000));
      }

      // ═══════════════════════════════════════════════════════════
      // 4. VALIDACIÓN DE ORDEN (SECUENCIA DE ARRASTRE / FIRST-COME)
      // ═══════════════════════════════════════════════════════════
      let orderViolation = false;
      let orderViolationMsg = '';

      if (selectedCheckpoint.order > 1) {
        // Buscar schedules activos de la misma ruta que iniciaron ANTES
        // Esto define el orden dinámico basado en la llegada a la primera parada
        const actualStartTimeISO = toLocalISO(actualStartTime);

        const { data: previousSchedules } = await supabase
          .from('schedules')
          .select('id, start_time, unit_id, units(internal_number)')
          .eq('route_id', schedule.route_id)
          .eq('status', 'active')
          .lt('start_time', actualStartTimeISO)
          .order('start_time', { ascending: true });

        if (previousSchedules && previousSchedules.length > 0) {
          // Para cada schedule anterior, verificar si ya pasó por este checkpoint
          for (const prevSched of previousSchedules) {
            const { data: prevLogs } = await supabase
              .from('logs_checkpoints')
              .select('id')
              .eq('schedule_id', prevSched.id)
              .eq('checkpoint_id', selectedCheckpoint.id)
              .limit(1);

            if (!prevLogs || prevLogs.length === 0) {
              // ¡La unidad anterior NO ha pasado aún por este checkpoint!
              orderViolation = true;
              const prevUnitNumber = (prevSched as any).units?.internal_number || 'Desconocida';
              orderViolationMsg = `⚠️ ADELANTÓ ORDEN: La Unidad ${prevUnitNumber} inició ruta antes y aún no ha pasado por ${selectedCheckpoint.name}.`;
              break; // Basta con detectar la primera violación
            }
          }
        }
      }

      // ═══════════════════════════════════════════════════════════
      // 4.1. SINCRONIZACIÓN DE INICIO DE VIAJE (ACTUALIZAR BD)
      // ═══════════════════════════════════════════════════════════
      if (selectedCheckpoint.order === 1 || schedule.status === 'pending') {
        await supabase.from('schedules').update({ 
          status: 'active', 
          start_time: toLocalISO(actualStartTime)
        }).eq('id', schedule.id);
        
        if (selectedCheckpoint.order === 1) {
          console.log("Viaje iniciado en Punto 1. Sincronizando hora de salida.");
        }
      }

      // ═══════════════════════════════════════════════════════════
      // 5. CÁLCULO DE TIEMPO Y ESTADO
      // ═══════════════════════════════════════════════════════════
      const expectedTime = new Date(actualStartTime.getTime() + selectedCheckpoint.minutes_from_start * 60000);
      const diffMinutes = Math.round((now.getTime() - expectedTime.getTime()) / 60000);
      
      let status: 'on_time' | 'early' | 'late' = 'on_time';
      
      if (selectedCheckpoint.order === 1) {
        status = 'on_time';
      } else if (diffMinutes > 5) {
        status = 'late';    // Más de 5 min después de lo esperado = ATRASADA
      } else if (diffMinutes < -5 || orderViolation) {
        status = 'early';   // Más de 5 min antes O violación de orden = ADELANTADA
      }
      // Si está entre -5 y +5 min sin violación de orden = TIEMPO CORRECTO

      // 6. Buscar el escaneo anterior para calcular el tiempo entre paradas (Segment Time)
      const { data: prevLogs } = await supabase
        .from('logs_checkpoints')
        .select('arrival_time, checkpoint:checkpoints(name)')
        .eq('schedule_id', schedule.id)
        .order('arrival_time', { ascending: false })
        .limit(1);

      const previousScan = prevLogs?.[0];
      let segmentInfo = '';
      if (previousScan) {
        const prevTime = new Date(previousScan.arrival_time);
        const diffSegments = Math.round((now.getTime() - prevTime.getTime()) / 60000);
        segmentInfo = ` | Tramo desde ${(previousScan as any).checkpoint.name}: ${diffSegments} min.`;
      }

      // ═══════════════════════════════════════════════════════════
      // 7. REGISTRAR LOG CON TODA LA INFORMACIÓN
      // ═══════════════════════════════════════════════════════════
      const { error: logError } = await supabase.from('logs_checkpoints').insert([{
        schedule_id: schedule.id,
        checkpoint_id: selectedCheckpoint.id,
        arrival_time: toLocalISO(now),
        diff_minutes: diffMinutes,
        status: status,
        order_violation: orderViolation
      }]);

      if (logError) throw logError;

      // 8. Actualizar la última posición de la unidad en el mapa
      await supabase.from('units').update({
        last_lat: selectedCheckpoint.lat,
        last_lng: selectedCheckpoint.lng,
        updated_at: toLocalISO(now)
      }).eq('id', unit.id);

      // ═══════════════════════════════════════════════════════════
      // 9. CONSTRUIR MENSAJE DE RESULTADO
      // ═══════════════════════════════════════════════════════════
      let statusLabel = '';
      let msgType = 'success';
      
      if (selectedCheckpoint.order === 1) {
        statusLabel = '🏁 INICIO DE RUTA';
        msgType = 'success';
      } else if (status === 'on_time') {
        statusLabel = '✅ TIEMPO CORRECTO';
      } else if (status === 'early') {
        statusLabel = '⚡ UNIDAD ADELANTADA';
        msgType = 'warning';
      } else {
        statusLabel = '🚨 UNIDAD ATRASADA';
        msgType = 'warning';
      }

      let fullMsg = `Unidad ${unit.internal_number} en ${selectedCheckpoint.name}: ${statusLabel}${selectedCheckpoint.order !== 1 ? ` (${diffMinutes > 0 ? '+' : ''}${diffMinutes} min)` : ''}`;
      if (orderViolation) fullMsg += `\n${orderViolationMsg}`;
      if (segmentInfo) fullMsg += segmentInfo;

      setStatusMessage({ type: msgType === 'warning' ? 'warning' : 'success', text: fullMsg });

    } catch (e) {
      setStatusMessage({ type: 'error', text: 'Error de conexión con el sistema.' });
    }
    setLoading(false);
  };

  if (isVerifying) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-dark)' }}>
        <Loader2 className="animate-spin" size={48} color="var(--primary)" />
      </div>
    );
  }

  if (!session) {
    return <LoginPage requiredRole="controlador" onSession={setSession} />;
  }

  return (
    <div className="app-container">
      <header className="glass-card header">
        <MapPin color="var(--primary)" />
        <h1>Escáner de Ruta</h1>
        <button className="btn btn-outline btn-sm" onClick={() => supabase.auth.signOut()}>Salir</button>
      </header>

      <main className="content">
        {/* Selector de Punto de Control */}
        <div className="glass-card info-card">
          <label>¿Dónde te encuentras ahora?</label>
          <select className="input-glass" onChange={(e) => setSelectedCheckpoint(JSON.parse(e.target.value))}>
            <option value="">Seleccione su ubicación...</option>
            {checkpoints.map(cp => (
              <option key={cp.id} value={JSON.stringify(cp)}>{cp.name} (Parada #{cp.order})</option>
            ))}
          </select>
        </div>

        {/* Cámara de Escaneo */}
        <div className="glass-card scanner-container">
          {!selectedCheckpoint ? (
            <div className="overlay-msg">Seleccione un punto de control primero.</div>
          ) : (
            <div id="reader"></div>
          )}
        </div>

        {/* Mensajes de Resultado */}
        {statusMessage && (
          <div className={`status-box animate-slide-up ${statusMessage.type}`}>
             {statusMessage.type === 'success' ? <CheckCircle /> : statusMessage.type === 'warning' ? <AlertTriangle /> : <XCircle />}
             <p style={{ whiteSpace: 'pre-line' }}>{statusMessage.text}</p>
             <button className="btn btn-primary" onClick={() => setStatusMessage(null)}>Siguiente</button>
          </div>
        )}

        {loading && <div className="loader-overlay"><Loader2 className="animate-spin" /></div>}
      </main>
    </div>
  );
}

export default App;
