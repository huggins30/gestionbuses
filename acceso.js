require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// Limpiar valores (por si acaso tienen espacios extra en el .env)
const supabaseUrl = (process.env.VITE_SUPABASE_URL || '').trim();
const supabaseKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();

if (!supabaseUrl || !supabaseKey) {
  console.log('❌ Error: No se encontraron las variables en el archivo .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function crearAdmin() {
  const email = 'huggins3000@gmail.com';
  const pass = 'pizarra2024';

  console.log('--- Creando acceso de prueba ---');

  // 1. Intento de registro
  const { data, error } = await supabase.auth.signUp({
    email: email,
    password: pass
  });

  if (error) {
    if (error.message.includes('already registered')) {
      console.log('✅ El correo ya está registrado.');
      // Buscamos el ID si ya existe
      const { data: userData } = await supabase.from('profiles').select('id').eq('username', email).single();
      if (userData) data.user = userData;
    } else {
      console.log('❌ Error al registrar:', error.message);
      return;
    }
  } else {
    console.log('✅ Usuario registrado en Auth.');
  }

  // 2. Asignar rol manual en la tabla profiles
  console.log('Asignando rol de Administrador...');
  const userId = data.user?.id;

  if (userId) {
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ role: 'admin' })
      .eq('id', userId);

    if (profileError) {
      console.log('❌ Error al asignar rol:', profileError.message);
      console.log('Intentado insertar si no existe...');
      await supabase.from('profiles').upsert({ id: userId, username: email, role: 'admin' });
    } else {
      console.log('🚀 ¡ROL ASIGNADO! Ya puedes entrar.');
    }
  }

  console.log('\n--- TUS DATOS DE ACCESO ---');
  console.log('URL: http://localhost:5173');
  console.log('Usuario:', email);
  console.log('Contraseña:', pass);
}

crearAdmin();
