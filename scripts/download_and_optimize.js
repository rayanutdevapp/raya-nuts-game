import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const selectedProducts = [
  {
    id: 1,
    slug: 'mix-gold',
    name: 'Mix Gold',
    shortName: 'Mix Gold',
    category: 'Mix Premium',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01M75EKFAMNTNA77F845TANHXC.png',
    productUrl: 'https://raya-foods.com/fr/produits/mix-gold',
    bonusPoints: 120,
    color: '#D4AF37'
  },
  {
    id: 2,
    slug: 'mix-classic',
    name: 'Mix Classic',
    shortName: 'Classic',
    category: 'Mix Premium',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01M75ENM7GNEVFSSS52M17GEYX.png',
    productUrl: 'https://raya-foods.com/fr/produits/mix-classic',
    bonusPoints: 100,
    color: '#C5A059'
  },
  {
    id: 3,
    slug: 'mix-energy',
    name: 'Mix Energy',
    shortName: 'Energy',
    category: 'Mix Premium',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01M75EQR1CFZJM1CPR6XQK1XJF.png',
    productUrl: 'https://raya-foods.com/fr/produits/mix-energy',
    bonusPoints: 110,
    color: '#E67E22'
  },
  {
    id: 4,
    slug: 'amandes',
    name: 'Amandes Grillées',
    shortName: 'Amandes',
    category: 'Nuts',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01M75ET193FWCHBEHKX8BCH22S.png',
    productUrl: 'https://raya-foods.com/fr/produits/amandes',
    bonusPoints: 100,
    color: '#A0522D'
  },
  {
    id: 5,
    slug: 'noix-de-cajou',
    name: 'Noix de Cajou',
    shortName: 'Cajou',
    category: 'Nuts',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01M75EVSBJHFZ8BQ71XRQNHWEW.png',
    productUrl: 'https://raya-foods.com/fr/produits/noix-de-cajou',
    bonusPoints: 130,
    color: '#EDC9AF'
  },
  {
    id: 6,
    slug: 'pistache',
    name: 'Pistaches Grillées',
    shortName: 'Pistache',
    category: 'Nuts',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01M75EXVD172CS3RT4KZX8VDZQ.png',
    productUrl: 'https://raya-foods.com/fr/produits/pistache',
    bonusPoints: 150,
    color: '#93C572'
  },
  {
    id: 7,
    slug: 'clusters',
    name: 'Chocas Clusters',
    shortName: 'Clusters',
    category: 'Snacks',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01JKDTTQFKTS5ZDDSEPDSC64SZ.png',
    productUrl: 'https://raya-foods.com/fr/produits/clusters',
    bonusPoints: 110,
    color: '#8B4513'
  },
  {
    id: 8,
    slug: 'cluster-boite',
    name: 'Cluster Boîte',
    shortName: 'Cluster Box',
    category: 'Snacks',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01JKDV5KDW93Y191BK9MRX5QHR.png',
    productUrl: 'https://raya-foods.com/fr/produits/cluster-boite',
    bonusPoints: 110,
    color: '#D2691E'
  },
  {
    id: 9,
    slug: 'nutsy-amandes',
    name: 'Nutsy Amandes',
    shortName: 'Nutsy Amande',
    category: 'Barres',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01JEXVMAFMK8DY42JKWSQH1P9Y.png',
    productUrl: 'https://raya-foods.com/fr/produits/nutsy-amandes',
    bonusPoints: 100,
    color: '#DEB887'
  },
  {
    id: 10,
    slug: 'nutsy-noisettes',
    name: 'Nutsy Noisettes',
    shortName: 'Nutsy Noisette',
    category: 'Barres',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01JEXVMHS7XH9CWSAARH9K4G64.png',
    productUrl: 'https://raya-foods.com/fr/produits/nutsy-noisettes',
    bonusPoints: 100,
    color: '#CD853F'
  },
  {
    id: 11,
    slug: 'nutsy-raisin-sec',
    name: 'Nutsy Raisin Sec',
    shortName: 'Nutsy Raisin',
    category: 'Barres',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01JEXVMMNFK9DZ69ZYYPZ49WVZ.png',
    productUrl: 'https://raya-foods.com/fr/produits/nutsy-raisin-sec',
    bonusPoints: 100,
    color: '#551A8B'
  },
  {
    id: 12,
    slug: 'noix-de-cajou-sans-sel',
    name: 'Cajou Sans Sel',
    shortName: 'Cajou Doux',
    category: 'Nuts Sans Sel',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01M75EZFTJBB0HC39R7BH92S0E.png',
    productUrl: 'https://raya-foods.com/fr/produits/noix-de-cajou-sans-sel',
    bonusPoints: 120,
    color: '#F4A460'
  },
  {
    id: 13,
    slug: 'amandes-sans-sel',
    name: 'Amandes Sans Sel',
    shortName: 'Amande Doux',
    category: 'Nuts Sans Sel',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01M75F166SHE444R7E7A17RJK4.png',
    productUrl: 'https://raya-foods.com/fr/produits/amandes-sans-sel',
    bonusPoints: 100,
    color: '#BC8F8F'
  },
  {
    id: 14,
    slug: 'pistaches-sans-sel',
    name: 'Pistaches Sans Sel',
    shortName: 'Pistache Doux',
    category: 'Nuts Sans Sel',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01M75F2KCVK7ZNBEZRYETM4AAV.png',
    productUrl: 'https://raya-foods.com/fr/produits/pistaches-sans-sel',
    bonusPoints: 140,
    color: '#7BA05B'
  },
  {
    id: 15,
    slug: 'graines-de-tournesol',
    name: 'Graines de Tournesol',
    shortName: 'Tournesol',
    category: 'Graines',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01M75FK9NAPRA4EZHV9NZ3PF1E.png',
    productUrl: 'https://raya-foods.com/fr/produits/graines-de-tournesol',
    bonusPoints: 90,
    color: '#FFD700'
  },
  {
    id: 16,
    slug: 'pop-corn-caramel',
    name: 'Pop Corn Caramel',
    shortName: 'Pop Corn',
    category: 'Pop Corn',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01KZ6HRXHESJNB76ZH25EGEVKA.png',
    productUrl: 'https://raya-foods.com/fr/produits/pop-corn-caramel',
    bonusPoints: 90,
    color: '#FFA500'
  },
  {
    id: 17,
    slug: 'chocas-au-lait',
    name: 'Chocas au Lait',
    shortName: 'Chocas Lait',
    category: 'Chocolats',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01JEXDCE4WWC5H1YVK7QAKA1F3.png',
    productUrl: 'https://raya-foods.com/fr/produits/chocas-au-lait',
    bonusPoints: 100,
    color: '#704214'
  },
  {
    id: 18,
    slug: 'chocas-noir',
    name: 'Chocas Noir',
    shortName: 'Chocas Noir',
    category: 'Chocolats',
    imgUrl: 'https://raya-foods.com/storage/products/thumbnails/01JEXSGCXDJP9A94HMHP0NMM93.png',
    productUrl: 'https://raya-foods.com/fr/produits/chocas-noir',
    bonusPoints: 110,
    color: '#3B2219'
  }
];

async function main() {
  const publicDir = path.resolve('public');
  const productsDir = path.join(publicDir, 'products');
  const brandDir = path.join(publicDir, 'brand');
  const dataDir = path.resolve('src/data');

  fs.mkdirSync(productsDir, { recursive: true });
  fs.mkdirSync(brandDir, { recursive: true });
  fs.mkdirSync(dataDir, { recursive: true });

  console.log('Downloading logos...');
  const logos = [
    { url: 'https://raya-foods.com/images/logo.svg', dest: path.join(brandDir, 'logo.svg') },
    { url: 'https://raya-foods.com/images/logo_white.svg', dest: path.join(brandDir, 'logo_white.svg') }
  ];

  for (const logo of logos) {
    try {
      const res = await fetch(logo.url);
      if (res.ok) {
        const text = await res.text();
        fs.writeFileSync(logo.dest, text);
        console.log(`Saved logo: ${logo.dest}`);
      }
    } catch (err) {
      console.warn(`Could not download ${logo.url}:`, err.message);
    }
  }

  console.log('\nProcessing 18 Raya Nuts products...');
  const finalProducts = [];

  for (const item of selectedProducts) {
    console.log(`Processing [${item.id}/18] ${item.name}...`);
    const webpPath = path.join(productsDir, `${item.slug}.webp`);
    
    try {
      const res = await fetch(item.imgUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const arrayBuffer = await res.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // Optimize image: 256x256 WebP with transparent background and padded contain
      await sharp(buffer)
        .trim()
        .resize(256, 256, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .webp({ quality: 90 })
        .toFile(webpPath);

      console.log(`-> Saved: ${webpPath}`);

      finalProducts.push({
        id: item.id,
        slug: item.slug,
        name: item.name,
        shortName: item.shortName,
        category: item.category,
        image: `/products/${item.slug}.webp`,
        productUrl: item.productUrl,
        bonusPoints: item.bonusPoints,
        color: item.color
      });
    } catch (err) {
      console.error(`Error processing ${item.slug}:`, err.message);
      // Fallback: still keep entry
      finalProducts.push({
        id: item.id,
        slug: item.slug,
        name: item.name,
        shortName: item.shortName,
        category: item.category,
        image: `/products/${item.slug}.webp`,
        productUrl: item.productUrl,
        bonusPoints: item.bonusPoints,
        color: item.color
      });
    }
  }

  // Save products.json
  const jsonPath = path.join(dataDir, 'products.json');
  fs.writeFileSync(jsonPath, JSON.stringify(finalProducts, null, 2), 'utf8');
  console.log(`\nSuccessfully generated ${jsonPath} with ${finalProducts.length} items!`);
}

main().catch(console.error);
