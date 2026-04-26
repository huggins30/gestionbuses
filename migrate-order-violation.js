/**
 * Migración: Agregar columna order_violation a logs_checkpoints
 * Ejecutar una sola vez: node migrate-order-violation.js
 */
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = (process.env.VITE_SUPABASE_URL || '').trim();
const supabaseKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();

if (!supabaseUrl || !supabaseKey) {
  console.log('❌ Error: No se encontraron las variables en el archivo .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function migrate() {
  console.log('🔄 Agregando columna order_violation a logs_checkpoints...');
  
  // Intentar insertar un registro de prueba con order_violation para verificar si ya existe
  const { data: testData, error: testError } = await supabase
    .from('logs_checkpoints')
    .select('id')
    .limit(1);
  
  // Usamos la API REST de Supabase para ejecutar SQL via RPC o directamente
  // Como no tenemos acceso directo a SQL, vamos a verificar si ya funciona
  const { data, error } = await supabase
    .from('logs_checkpoints')
    .insert([{
      schedule_id: '00000000-0000-0000-0000-000000000000', // ID falso para test
      checkpoint_id: '00000000-0000-0000-0000-000000000000',
      order_violation: false
    }]);

  if (error) {
    if (error.message.includes('order_violation')) {
      console.log('⚠️  La columna order_violation NO existe aún.');
      console.log('');
      console.log('🔧 DEBES ejecutar este SQL en el SQL Editor de Supabase:');
      console.log('');
      console.log('   ALTER TABLE logs_checkpoints ADD COLUMN IF NOT EXISTS order_violation BOOLEAN DEFAULT false;');
      console.log('');
      console.log('📍 Ve a: https://supabase.com/dashboard → Tu proyecto → SQL Editor');
    } else if (error.message.includes('violates foreign key')) {
      console.log('✅ La columna order_violation ya existe. (El error es por foreign key del test, es normal)');
    } else {
      console.log('⚠️ Error inesperado:', error.message);
      console.log('');
      console.log('🔧 Por seguridad, ejecuta este SQL en Supabase:');
      console.log('   ALTER TABLE logs_checkpoints ADD COLUMN IF NOT EXISTS order_violation BOOLEAN DEFAULT false;');
    }
  } else {
    console.log('✅ La columna ya existe. Limpiando registro de prueba...');
    if (data?.[0]?.id) {
      await supabase.from('logs_checkpoints').delete().eq('id', data[0].id);
    }
  }
}

migrate();
