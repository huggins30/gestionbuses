const fs = require('fs');
const content = fs.readFileSync('old_pizarra_raw.html', 'utf8');

// Busquemos donde dice "totalDiasMostrar" o la lógica de días
const match = content.match(/function.*?\([\s\S]{0,1000}/g);
if (match) {
  match.slice(0, 5).forEach(m => console.log(m.substring(0, 200)));
} else {
  console.log("No functions found.");
}

// Check scripts
const scripts = content.match(/<script[\s\S]*?<\/script>/g);
if (scripts) {
  scripts.forEach((s, i) => {
    console.log(`Script ${i}: ${s.substring(0, 100)}... Length: ${s.length}`);
    if (s.length > 500) {
      fs.writeFileSync(`script_${i}.js`, s);
    }
  });
}
