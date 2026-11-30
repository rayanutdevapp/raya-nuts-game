const fs = require('fs');
const html = fs.readFileSync('raw_nuts.html', 'utf8');

// Match each product block
// Each block has:
// <img class="[^"]*h-\[300px\][^"]*" src="([^"]+)"\s+alt="([^"]+)"
// and then <a href="([^"]+/produits/[^"]+)"
const cardRegex = /<img[^>]*class="[^"]*h-\[300px\][^"]*"[^>]*src="([^"]+)"[^>]*alt="([^"]+)"[\s\S]*?<a[^>]+href="([^"]+)"/gi;

let match;
const products = [];
while ((match = cardRegex.exec(html)) !== null) {
  const [_, imgUrl, title, productUrl] = match;
  products.push({
    title: title.trim(),
    imgUrl,
    productUrl
  });
}

console.log(`Extracted ${products.length} products:`);
products.forEach((p, idx) => {
  console.log(`${idx + 1}. [${p.title}] -> ${p.imgUrl} (${p.productUrl})`);
});

fs.writeFileSync('extracted_products.json', JSON.stringify(products, null, 2));
