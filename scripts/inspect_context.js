const fs = require('fs');
const html = fs.readFileSync('raw_nuts.html', 'utf8');

const idx = html.indexOf('mix-gold');
console.log('1000 chars before mix-gold:');
console.log(html.slice(Math.max(0, idx - 1000), idx + 200));
