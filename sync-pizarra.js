import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { differenceInDays, parseISO, setHours, setMinutes, setSeconds, addMinutes } from 'date-fns';

// Cargar variables de entorno (asegúrate de tener .env configurado con las credenciales del NUEVO sistema)
dotenv.config();

// 1. CREDENCIALES DEL SISTEMA VIEJO (Pizarra)
// Extraídas de: https://supabase.com/dashboard/project/cuazklemfqmhbwnlbakj
const OLD_SUPABASE_URL = 'https://cuazklemfqmhbwnlbakj.supabase.co';
const OLD_SUPABASE_KEY = process.env.OLD_SUPABASE_KEY || 'PON_AQUI_EL_ANON_KEY_DEL_PROYECTO_VIEJO';
const oldSupabase = createClient(OLD_SUPABASE_URL, OLD_SUPABASE_KEY);

// 2. CREDENCIALES DEL SISTEMA NUEVO (Control de Unidades)
const NEW_SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const NEW_SUPABASE_KEY = process.env.VITE_SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const newSupabase = createClient(NEW_SUPABASE_URL, NEW_SUPABASE_KEY);

const NOMBRE_RUTA = 'Chorros Santa Juana';
const HORA_INICIO = 6; // 6:00 AM
const MINUTO_INICIO = 0;
const INTERVALO_MINUTOS = 15;

async function syncPizarra() {
  try {
    console.log('🔄 Iniciando sincronización desde la Pizarra...');

    // 1. Obtener la ruta en el nuevo sistema o crearla si no existe
    let routeId;
    const { data: routes, error: routeError } = await newSupabase
      .from('routes')
      .select('id, name')
      .ilike('name', `%${NOMBRE_RUTA}%`)
      .limit(1);

    if (routeError) throw routeError;

    if (!routes || routes.length === 0) {
      console.log(`⚠️ No se encontró la ruta "${NOMBRE_RUTA}". Creándola automáticamente...`);
      const { data: newRoute, error: createError } = await newSupabase
        .from('routes')
        .insert([{ name: NOMBRE_RUTA, description: 'Ruta principal', total_duration_minutes: 120 }])
        .select()
        .single();
        
      if (createError) throw createError;
      routeId = newRoute.id;
      console.log(`✅ Ruta creada automáticamente con ID: ${routeId}`);
    } else {
      routeId = routes[0].id;
      console.log(`✅ Ruta encontrada: ${routes[0].name} (ID: ${routeId})`);
    }

    // 2. Obtener todas las unidades del nuevo sistema para mapear "numero" a "unit_id"
    const { data: units, error: unitsError } = await newSupabase
      .from('units')
      .select('id, internal_number');

    if (unitsError) throw unitsError;
    
    // Crear un diccionario rápido: {'1': 'uuid-del-bus-1', ...}
    const unitMap = {};
    units.forEach(u => {
      unitMap[u.internal_number] = u.id;
    });

    // 2.5 Obtener asignaciones de choferes a unidades
    const { data: assignments, error: assignError } = await newSupabase
      .from('unit_drivers')
      .select('unit_id, driver_id');

    if (assignError) throw assignError;

    // Crear diccionario rápido de choferes: {'uuid-del-bus-1': 'uuid-del-chofer', ...}
    const driverMap = {};
    assignments.forEach(a => {
      driverMap[a.unit_id] = a.driver_id;
    });

    // 3. Obtener los datos de la Pizarra vieja
    const { data: pizarraRows, error: pizarraError } = await oldSupabase
      .from('pizarra_datos')
      .select('id, data')
      .order('updated_at', { ascending: false })
      .limit(1); // Tomamos la última pizarra actualizada

    if (pizarraError || !pizarraRows || pizarraRows.length === 0) {
      throw new Error('No se encontraron datos en la tabla pizarra_datos del sistema antiguo.');
    }

    const pizarraData = pizarraRows[0].data;
    console.log('JSON recibido de la base de datos antigua:', JSON.stringify(pizarraData).slice(0, 200) + '...');
    
    // Si la data está envuelta en un string (como suele pasar cuando se guarda doble json stringify)
    let parsedData = pizarraData;
    if (typeof parsedData === 'string') {
      try {
        parsedData = JSON.parse(parsedData);
      } catch (e) {
        // ignora
      }
    }

    const { secuenciaCompleta, fechaInicio, indiceInicioGlobal } = parsedData;

    if (!secuenciaCompleta || !fechaInicio || indiceInicioGlobal === undefined) {
      console.log('Faltan claves. Las claves disponibles son:', Object.keys(parsedData));
      throw new Error('El JSON de la pizarra no tiene el formato esperado (faltan secuencia, fechaInicio o indice).');
    }

    // 4. Calcular la rotación del día de HOY
    const hoy = new Date();
    // Normalizamos para comparar fechas sin horas
    const fechaInicioObj = parseISO(fechaInicio);
    
    const diffDays = differenceInDays(hoy, fechaInicioObj);
    const totalUnidades = secuenciaCompleta.length;
    
    // En las pizarras rotativas, el índice avanza 1 posición por día (o dependiendo de tu lógica, esto avanza hacia adelante)
    const indiceHoyRaw = indiceInicioGlobal + diffDays;
    const indiceHoy = ((indiceHoyRaw % totalUnidades) + totalUnidades) % totalUnidades; // Asegurar número positivo

    // Rotar el arreglo para que el "indiceHoy" quede al inicio
    const secuenciaHoy = [
      ...secuenciaCompleta.slice(indiceHoy),
      ...secuenciaCompleta.slice(0, indiceHoy)
    ];

    console.log(`📅 Días transcurridos desde ${fechaInicio}: ${diffDays}`);
    console.log(`🔀 Índice calculado para hoy: ${indiceHoy}`);
    console.log(`🚌 Orden de salida para hoy (${totalUnidades} unidades): ${secuenciaHoy.join(', ')}`);

    // 5. Generar los registros (schedules)
    const schedulesToInsert = [];
    
    // Configurar la hora de inicio de HOY (06:00 AM)
    let horaSalida = setSeconds(setMinutes(setHours(hoy, HORA_INICIO), MINUTO_INICIO), 0);

    for (let i = 0; i < secuenciaHoy.length; i++) {
      const numeroUnidad = secuenciaHoy[i].toString();
      const unitId = unitMap[numeroUnidad];

      if (!unitId) {
        console.warn(`⚠️ Advertencia: La unidad #${numeroUnidad} está en la pizarra pero NO existe en el nuevo sistema. Se omitirá.`);
        continue;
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

      // Sumar 15 minutos para la siguiente unidad
      horaSalida = addMinutes(horaSalida, INTERVALO_MINUTOS);
    }

    // 6. Insertar en el nuevo sistema
    if (schedulesToInsert.length > 0) {
      console.log(`\n💾 Insertando ${schedulesToInsert.length} itinerarios en la base de datos...`);
      
      const { error: insertError } = await newSupabase
        .from('schedules')
        .insert(schedulesToInsert);

      if (insertError) throw insertError;
      console.log('✅ ¡Itinerarios sincronizados correctamente!');
    } else {
      console.log('❌ No se generó ningún itinerario válido (verificar unidades faltantes).');
    }

  } catch (err) {
    console.error('❌ Error en el script:', err.message);
  }
}

syncPizarra();
