import fs from 'fs';
import path from 'path';
import QRCode from 'qrcode';

async function generateQRCodes() {
  const targetUrl = process.env.VITE_APP_URL || 'https://raya-nuts-game.vercel.app';
  const qrDir = path.resolve('public/qr');
  fs.mkdirSync(qrDir, { recursive: true });

  const pngPath = path.join(qrDir, 'raya-nuts-qr.png');
  const svgPath = path.join(qrDir, 'raya-nuts-qr.svg');

  console.log(`Generating high-definition QR Codes for: ${targetUrl}`);

  // 1. Haute définition PNG (1024x1024) avec couleurs de la marque Raya
  await QRCode.toFile(pngPath, targetUrl, {
    width: 1024,
    margin: 2,
    color: {
      dark: '#141414', // Fond sombre élégant
      light: '#ffffff'
    },
    errorCorrectionLevel: 'H'
  });
  console.log(`-> Saved PNG (1024px): ${pngPath}`);

  // 2. Format SVG vectoriel (infiniment redimensionnable pour stands & kakémonos)
  const svgString = await QRCode.toString(targetUrl, {
    type: 'svg',
    margin: 2,
    color: {
      dark: '#e50d1a', // Rouge officiel Raya
      light: '#ffffff'
    },
    errorCorrectionLevel: 'H'
  });
  fs.writeFileSync(svgPath, svgString, 'utf8');
  console.log(`-> Saved SVG vector: ${svgPath}`);

  console.log('QR Codes successfully generated!');
}

generateQRCodes().catch(console.error);
