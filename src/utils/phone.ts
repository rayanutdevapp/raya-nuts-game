/**
 * Utilitaires de validation et normalisation des numéros de téléphone algériens.
 * Opérateurs mobiles supportés :
 * - Ooredoo : 05xx xx xx xx
 * - Mobilis : 06xx xx xx xx
 * - Djezzy   : 07xx xx xx xx
 */

export interface PhoneValidationResult {
  isValid: boolean;
  normalized: string;
  carrier?: 'Ooredoo' | 'Mobilis' | 'Djezzy';
  error?: string;
}

export function validateAlgerianPhone(input: string): PhoneValidationResult {
  // Retirer tous les espaces, tirets, parenthèses et points
  const cleaned = input.replace(/[\s\-\(\)\.]/g, '');

  let standard = cleaned;

  // Si commence par +213 ou 00213, transformer en 0...
  if (standard.startsWith('+213')) {
    standard = '0' + standard.slice(4);
  } else if (standard.startsWith('00213')) {
    standard = '0' + standard.slice(5);
  } else if (standard.startsWith('213') && standard.length === 12) {
    standard = '0' + standard.slice(3);
  }

  // Vérification de la longueur (exactement 10 chiffres pour le format national 05/06/07)
  if (!/^0[567][0-9]{8}$/.test(standard)) {
    return {
      isValid: false,
      normalized: cleaned,
      error: 'Numéro algérien invalide (doit commencer par 05, 06 ou 07 et contenir 10 chiffres).'
    };
  }

  // Détection de l'opérateur
  const prefix = standard.substring(0, 2);
  let carrier: 'Ooredoo' | 'Mobilis' | 'Djezzy' | undefined;
  if (prefix === '05') carrier = 'Ooredoo';
  else if (prefix === '06') carrier = 'Mobilis';
  else if (prefix === '07') carrier = 'Djezzy';

  // Format canonique standardisé international pour la base de données
  const canonical = '+213' + standard.slice(1);

  return {
    isValid: true,
    normalized: canonical,
    carrier
  };
}

export function formatPhoneDisplay(phone: string): string {
  const v = validateAlgerianPhone(phone);
  if (!v.isValid) return phone;
  // Affichage convivial : 05XX XX XX XX
  const nat = '0' + v.normalized.slice(4);
  return `${nat.slice(0, 4)} ${nat.slice(4, 6)} ${nat.slice(6, 8)} ${nat.slice(8, 10)}`;
}
