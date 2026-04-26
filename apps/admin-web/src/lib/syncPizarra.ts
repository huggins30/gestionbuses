import { createClient } from '@supabase/supabase-js';
import { supabase as newSupabase } from '../../../../packages/shared/supabase';

// Helper to calculate diff in days without date-fns
const differenceInDays = (date1: Date, date2: Date) => {
  const diffTime = Math.abs(date1.getTime() - date2.getTime());
  return Math.floor(diffTime / (1000 * 60 * 60 * 24));
};

export const syncPizarraFromFrontend = async (numerosPorDia: number[] = [23, 43, 43, 43, 43, 43, 48]) => {
  try {
    const OLD_SUPABASE_URL = 'https://cuazklemfqmhbwnlbakj.supabase.co';
    const OLD_SUPABASE_KEY = import.meta.env.VITE_OLD_SUPABASE_KEY;

    if (!OLD_SUPABASE_KEY) {
      throw new Error('Falta VITE_OLD_SUPABASE_KEY en el archivo .env. Por favor añádelo con la llave pública de la Pizarra vieja.');
    }

    const oldSupabase = createClient(OLD_SUPABASE_URL, OLD_SUPABASE_KEY);

    const NOMBRE_RUTA = 'Chorros Santa Juana';
    const HORA_INICIO = 6;
    const MINUTO_INICIO = 0;
    const INTERVALO_MINUTOS = 15;

    // 1. Route
    let routeId;
    const { data: routes, error: routeError } = await newSupabase
      .from('routes')
      .select('id, name')
      .ilike('name', `%${NOMBRE_RUTA}%`)
      .limit(1);

    if (routeError) throw routeError;

    if (!routes || routes.length === 0) {
      const { data: newRoute, error: createError } = await newSupabase
        .from('routes')
        .insert([{ name: NOMBRE_RUTA, description: 'Ruta principal', total_duration_minutes: 120 }])
        .select()
        .single();
        
      if (createError) throw createError;
      routeId = newRoute.id;
    } else {
      routeId = routes[0].id;
    }

    // 2. Units
    const { data: units, error: unitsError } = await newSupabase.from('units').select('id, internal_number');
    if (unitsError) throw unitsError;
    
    const unitMap: Record<string, string> = {};
    units.forEach((u: any) => { unitMap[u.internal_number] = u.id; });

    // 3. Drivers
    const { data: assignments, error: assignError } = await newSupabase.from('unit_drivers').select('unit_id, driver_id');
    if (assignError) throw assignError;

    const driverMap: Record<string, string> = {};
    assignments.forEach((a: any) => { driverMap[a.unit_id] = a.driver_id; });

    // 4. Old Pizarra Data
    const { data: pizarraRows, error: pizarraError } = await oldSupabase
      .from('pizarra_datos')
      .select('id, data')
      .order('updated_at', { ascending: false })
      .limit(1);

    if (pizarraError || !pizarraRows || pizarraRows.length === 0) {
      throw new Error('No se encontraron datos en la tabla pizarra_datos del sistema antiguo.');
    }

    let parsedData = pizarraRows[0].data;
    if (typeof parsedData === 'string') {
      try { parsedData = JSON.parse(parsedData); } catch (e) { /* ignore */ }
    }

    const { secuenciaCompleta, fechaInicio, indiceInicioGlobal, db_intercambios, intercambios } = parsedData;
    if (!secuenciaCompleta || !fechaInicio || indiceInicioGlobal === undefined) {
      throw new Error('El JSON de la pizarra no tiene el formato esperado.');
    }

    // 5. Calculate Rotation using the specific units per day from Pizarra
    const hoy = new Date();
    const hoySinHora = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    
    const [year, month, day] = fechaInicio.split('-').map(Number);
    const fechaActualObj = new Date(year, month - 1, day);
    
    const totalUnidades = secuenciaCompleta.length;
    
    // Distribución de unidades por día (Domingo, Lunes, Martes, Miercoles, Jueves, Viernes, Sabado)
    // Usamos el parámetro numerosPorDia que viene de la UI
    
    let indiceActual = indiceInicioGlobal;

    // Simular el avance de los días desde fechaInicio hasta ayer para encontrar el índice de hoy
    while (fechaActualObj < hoySinHora) {
      const diaSemana = fechaActualObj.getDay();
      indiceActual = (indiceActual + numerosPorDia[diaSemana]) % totalUnidades;
      fechaActualObj.setDate(fechaActualObj.getDate() + 1);
    }

    // Ya tenemos el indiceActual de HOY
    const diaSemanaHoy = hoySinHora.getDay();
    const cantidadHoy = numerosPorDia[diaSemanaHoy];
    
    // Extraer intercambios para el día de HOY
    const y0 = hoySinHora.getFullYear();
    const m0 = String(hoySinHora.getMonth() + 1).padStart(2, '0');
    const d0 = String(hoySinHora.getDate()).padStart(2, '0');
    const fechaKey = `${y0}-${m0}-${d0}`;
    const swapsDelDia = (db_intercambios && db_intercambios[fechaKey]) || (intercambios && intercambios[fechaKey]) || {};

    const secuenciaHoy = [];
    for (let i = 0; i < cantidadHoy; i++) {
      const indiceReal = (indiceActual + i) % totalUnidades;
      let numero = secuenciaCompleta[indiceReal];

      // Aplicar la lógica exacta del sistema viejo para intercambios (swaps)
      let swapData = null;
      if (swapsDelDia[numero]) {
        swapData = swapsDelDia[numero];
      } else if (swapsDelDia.original === numero) {
        swapData = swapsDelDia;
      }
      
      if (swapData && swapData.reemplazo) {
        numero = swapData.reemplazo;
      } else if (typeof swapsDelDia[numero] === 'number' || typeof swapsDelDia[numero] === 'string') {
        numero = swapsDelDia[numero]; // Por si es un formato clave-valor directo
      }

      secuenciaHoy.push(numero);
    }

    // 6. Generate Schedules
    const schedulesToInsert = [];
    const unidadesSaltadas: string[] = [];
    let horaSalida = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), HORA_INICIO, MINUTO_INICIO, 0);

    for (let i = 0; i < secuenciaHoy.length; i++) {
      const numeroUnidad = secuenciaHoy[i].toString();
      const unitId = unitMap[numeroUnidad];

      if (!unitId) {
        unidadesSaltadas.push(numeroUnidad);
        continue; // Skip units not found in NEW system
      }

      const driverId = driverMap[unitId] || null;

      schedulesToInsert.push({
        unit_id: unitId,
        route_id: routeId,
        start_time: horaSalida.toISOString(),
        dispatch_order: i + 1,
        status: 'pending',
        driver_id: driverId
      });

      horaSalida = new Date(horaSalida.getTime() + INTERVALO_MINUTOS * 60000);
    }

    // 7. Insert
    if (schedulesToInsert.length > 0) {
      const { error: insertError } = await newSupabase.from('schedules').insert(schedulesToInsert);
      if (insertError) throw insertError;
      
      let msg = `Éxito: Se programaron ${schedulesToInsert.length} itinerarios para hoy (Pizarra ID: ${pizarraRows[0].id}, Índice Inicio: ${indiceInicioGlobal}, Unidades: ${totalUnidades}).`;
      if (unidadesSaltadas.length > 0) {
        msg += `\n\n⚠️ Omitidas (Falta registrarlas en este sistema): ${unidadesSaltadas.join(', ')}`;
      }
      return msg;
    } else {
      let msg = 'Atención: No se generó ningún itinerario válido.';
      if (unidadesSaltadas.length > 0) {
        msg += `\n\n⚠️ Se omitieron todas estas unidades porque no existen en tu nuevo sistema: ${unidadesSaltadas.join(', ')}`;
      }
      return msg;
    }

  } catch (err: any) {
    throw new Error(err.message);
  }
};
