const fs = require('fs');
const html = fs.readFileSync('raw_nuts.html', 'utf8');

const logoMatches = [...html.matchAll(/<img[^>]+(logo|raya)[^>]+>/gi)];
logoMatches.forEach(m => console.log('Logo match:', m[0]));

// Also check meta tags and colors
const colorMatches = [...html.matchAll(/(raya-[a-z0-9-]+|#[0-9a-f]{3,6})/gi)];
const uniqueColors = new Set(colorMatches.map(m => m[0]));
console.log('Colors / classes found:', [...uniqueColors].slice(0, 30));
