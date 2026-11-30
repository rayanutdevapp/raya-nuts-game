const fs = require('fs');
const html = fs.readFileSync('raw_nuts.html', 'utf8');

// Let's inspect links and images
const productRegex = /<a[^>]+href="([^"]*\/produits\/[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
let match;
const products = [];
while ((match = productRegex.exec(html)) !== null) {
  const url = match[1];
  const inner = match[2];
  const imgMatch = inner.match(/src="([^"]+)"/i);
  const titleMatch = inner.match(/<h[23456][^>]*>([^<]+)<\/h[23456]>/i) || inner.match(/class="[^"]*title[^"]*"[^>]*>([^<]+)</i);
  const altMatch = inner.match(/alt="([^"]*)"/i);
  
  products.push({
    url,
    img: imgMatch ? imgMatch[1] : null,
    title: titleMatch ? titleMatch[1].trim() : (altMatch ? altMatch[1].trim() : null),
    rawInner: inner.slice(0, 200).replace(/\s+/g, ' ')
  });
}

console.log(`Found ${products.length} product links:`);
products.forEach((p, i) => {
  console.log(`[${i}] Title: ${p.title} | Img: ${p.img} | Url: ${p.url}`);
});
