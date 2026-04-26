require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  (process.env.VITE_SUPABASE_URL || '').trim(),
  (process.env.VITE_SUPABASE_ANON_KEY || '').trim()
);

async function prepararEntorno() {
  const usuarios = [
    { email: 'admin@pizarra.com', role: 'admin' },
    { email: 'control@pizarra.com', role: 'controlador' },
    { email: 'chofer@pizarra.com', role: 'chofer' }
  ];

  console.log('🚀 Preparando accesos del sistema...');

  for (const u of usuarios) {
    console.log(`Configurando: ${u.email}...`);
    
    // 1. Intentar registrar (si no existe)
    const { data, error } = await supabase.auth.signUp({
      email: u.email,
      password: 'pizarra2024'
    });

    let userId = data.user?.id;

    if (error && error.message.includes('already registered')) {
        // Si ya existe, buscamos el ID
        const { data: profile } = await supabase.from('profiles').select('id').eq('username', u.email).single();
        if (profile) userId = profile.id;
    }

    // 2. Forzar el rol en la tabla profiles
    if (userId) {
       await supabase.from('profiles').upsert({
         id: userId,
         username: u.email,
         role: u.role,
         updated_at: new Date().toISOString()
       });
       console.log(`✅ ${u.email} listo con rol: ${u.role}`);
    } else {
       console.log(`❌ No se pudo procesar ${u.email}`);
    }
  }

  console.log('\n--- ACCESOS LISTOS ---');
  console.log('Contraseña para todos: pizarra2024');
  console.log('\nAdmin: admin@pizarra.com');
  console.log('Escáner: control@pizarra.com');
  console.log('Chofer: chofer@pizarra.com');
}

prepararEntorno();
