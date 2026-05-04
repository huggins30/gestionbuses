require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  (process.env.VITE_SUPABASE_URL || '').trim(),
  (process.env.VITE_SUPABASE_ANON_KEY || '').trim()
);

const busNumbers = [1, 2, 17, 8, 14, 92, 15, 19, 16, 23, 56, 20, 21, 35, 13, 25, 24, 69, 36, 22, 29, 47, 34, 41, 33, 48, 44, 38, 100, 50, 39, 60, 51, 61, 54, 62, 42, 64, 49, 12, 45, 75, 6, 77, 27, 46, 70, 66, 78, 57, 81, 72, 73, 58, 89, 79, 86, 83, 59, 11, 95, 90, 87, 94, 96, 97, 103, 91, 63, 55, 99, 102, 101, 28, 52, 93, 9, 67, 4, 7];

function generatePlate() {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const numbers = '0123456789';
  
  // Format: AA123BB (7 characters)
  let plate = '';
  plate += letters.charAt(Math.floor(Math.random() * letters.length));
  plate += letters.charAt(Math.floor(Math.random() * letters.length));
  plate += numbers.charAt(Math.floor(Math.random() * numbers.length));
  plate += numbers.charAt(Math.floor(Math.random() * numbers.length));
  plate += numbers.charAt(Math.floor(Math.random() * numbers.length));
  plate += letters.charAt(Math.floor(Math.random() * letters.length));
  plate += letters.charAt(Math.floor(Math.random() * letters.length));
  
  return plate;
}

async function registerUnits() {
  console.log('🚍 Registrando unidades masivamente...');
  
  const unitsToInsert = busNumbers.map(num => ({
    plate: generatePlate(),
    model: 'ENCAVA (32 Pax)',
    internal_number: num.toString(),
    qr_code: `BUS-${num}`,
    status: 'active',
    show_on_map: true
  }));

  const { data, error } = await supabase
    .from('units')
    .insert(unitsToInsert)
    .select();

  if (error) {
    console.error('❌ Error registrando unidades:', error.message);
  } else {
    console.log(`✅ ${data.length} unidades registradas exitosamente.`);
    // Save to JSON for the user
    const fs = require('fs');
    fs.writeFileSync('units_registered.json', JSON.stringify(data, null, 2));
    console.log('📄 Detalle guardado en units_registered.json');
  }
}

registerUnits();
