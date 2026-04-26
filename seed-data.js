require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  (process.env.VITE_SUPABASE_URL || '').trim(),
  (process.env.VITE_SUPABASE_ANON_KEY || '').trim()
);

async function seedData() {
  console.log('🌱 Sembrando datos de prueba para Mérida ITS...');

  try {
    // 1. Verificar si la ruta ya existe, sino crearla
    let { data: route } = await supabase.from('routes').select('id, name').eq('name', 'Ruta Chama - Centro').single();
    
    if (!route) {
        const { data: newRoute, error: rErr } = await supabase.from('routes').insert([
          { name: 'Ruta Chama - Centro', description: 'Atraviesa Mérida de Sur a Norte' }
        ]).select().single();
        if (rErr) throw rErr;
        route = newRoute;
        console.log(`✅ Ruta creada: ${route.name}`);
    } else {
        console.log(`ℹ️ Ruta "${route.name}" ya existía.`);
    }

    // 2. Crear Checkpoints para esa ruta (borramos anteriores para limpiar)
    await supabase.from('checkpoints').delete().eq('route_id', route.id);
    const checkpoints = [
      { route_id: route.id, name: 'San Jacinto (Inicio)', order: 1, lat: 8.5833, lng: -71.1333, minutes_from_start: 0 },
      { route_id: route.id, name: 'Pueblo Viejo', order: 2, lat: 8.5862, lng: -71.1364, minutes_from_start: 15 },
      { route_id: route.id, name: 'Viaducto Campo Elías', order: 3, lat: 8.5912, lng: -71.1415, minutes_from_start: 25 },
      { route_id: route.id, name: 'Plaza Bolívar (Final)', order: 4, lat: 8.5983, lng: -71.1448, minutes_from_start: 40 }
    ];

    await supabase.from('checkpoints').insert(checkpoints);
    console.log(`✅ ${checkpoints.length} puntos de control listos.`);

    // 3. Crear una Unidad (Bus) de prueba vinculada al QR
    let { data: unit } = await supabase.from('units').select('*').eq('plate', 'A00B77K').single();
    if (!unit) {
        const { data: newUnit, error: uErr } = await supabase.from('units').insert([
          { 
            plate: 'A00B77K', 
            model: 'Encava ENT-610', 
            internal_number: 'B-001',
            qr_code: 'UNIT-B001',
            last_lat: 8.5878, // Centro de Mérida
            last_lng: -71.1448
          }
        ]).select().single();
        if (uErr) throw uErr;
        unit = newUnit;
        console.log(`✅ Unidad ${unit.internal_number} registrada.`);
    } else {
        await supabase.from('units').update({ 
          qr_code: 'UNIT-B001',
          last_lat: 8.5878,
          last_lng: -71.1448
        }).eq('id', unit.id);
        console.log(`ℹ️ Unidad ${unit.internal_number} actualizada con posición GPS y QR.`);
    }

    // 4. Buscar al Chofer
    const { data: choferProfile } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', 'chofer@pizarra.com')
      .single();

    if (!choferProfile) {
      console.log('⚠️ No se encontró al chofer@pizarra.com. Ejecuta primero node setup-sistema.js');
      return;
    }

    // 5. Crear una Programación ("Schedule") ACTIVA para hoy si no hay una ya activa para este bus
    const { data: activeSchedule } = await supabase.from('schedules')
      .select('id')
      .eq('unit_id', unit.id)
      .eq('status', 'active')
      .maybeSingle();

    if (!activeSchedule) {
        const { data: schedule, error: sErr } = await supabase.from('schedules').insert([
          {
            unit_id: unit.id,
            driver_id: choferProfile.id,
            route_id: route.id,
            start_time: new Date().toISOString(),
            status: 'active'
          }
        ]).select().single();
        if (sErr) throw sErr;
        console.log(`🚀 Salida ACTIVA programada. ID: ${schedule.id}`);
    } else {
        console.log('ℹ️ Ya existe una salida activa para esta unidad.');
    }

    console.log('\n--- DATOS DE PRUEBA LISTOS ---');
    console.log('Código QR para escanear en Controller App: UNIT-B001');
    console.log('Puntos de control disponibles en la selección del Controlador.');

  } catch (error) {
    console.error('❌ Error sembrando datos:', error.message);
  }
}

seedData();
