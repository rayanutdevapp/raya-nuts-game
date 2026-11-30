import React, { useState } from 'react';
import { X, CheckCircle, ExternalLink, AlertCircle, Shield, Sparkles } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { validateAlgerianPhone } from '../utils/phone';
import { supabase, isSupabaseConfigured, saveSession, ParticipantSession } from '../lib/supabase';

interface RegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (session: ParticipantSession) => void;
  onOpenRules: () => void;
}

export const RegistrationModal: React.FC<RegistrationModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onOpenRules
}) => {
  const { t } = useLanguage();

  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [telephone, setTelephone] = useState('');
  const [instagram, setInstagram] = useState('');
  const [tiktok, setTiktok] = useState('');

  const [hasFollowedInsta, setHasFollowedInsta] = useState(false);
  const [hasFollowedTiktok, setHasFollowedTiktok] = useState(false);
  const [confirmeAbonnements, setConfirmeAbonnements] = useState(false);
  const [accepteReglement, setAccepteReglement] = useState(false);
  const [accepteDonnees, setAccepteDonnees] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  // Validation du téléphone en direct
  const phoneValidation = validateAlgerianPhone(telephone);

  const handleOpenInstagram = () => {
    window.open('https://www.instagram.com/raya.nuts/', '_blank', 'noopener,noreferrer');
    setHasFollowedInsta(true);
  };

  const handleOpenTiktok = () => {
    window.open('https://www.tiktok.com/@rayanuts', '_blank', 'noopener,noreferrer');
    setHasFollowedTiktok(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Validations
    if (!nom.trim() || !prenom.trim()) {
      setErrorMessage('Veuillez renseigner votre nom et prénom.');
      return;
    }

    if (!phoneValidation.isValid) {
      setErrorMessage(phoneValidation.error || 'Numéro de téléphone algérien invalide.');
      return;
    }

    if (!instagram.trim()) {
      setErrorMessage('Veuillez renseigner votre pseudo Instagram.');
      return;
    }

    if (!tiktok.trim()) {
      setErrorMessage('Veuillez renseigner votre pseudo TikTok.');
      return;
    }

    if (!confirmeAbonnements) {
      setErrorMessage('Veuillez cocher la confirmation de vos abonnements Instagram et TikTok.');
      return;
    }

    if (!accepteReglement) {
      setErrorMessage('Vous devez accepter le règlement du concours pour participer.');
      return;
    }

    if (!accepteDonnees) {
      setErrorMessage('Vous devez accepter le traitement de vos données pour la remise des prix.');
      return;
    }

    setLoading(true);

    const canonicalPhone = phoneValidation.normalized;
    const cleanInsta = instagram.startsWith('@') ? instagram : `@${instagram}`;
    const cleanTiktok = tiktok.startsWith('@') ? tiktok : `@${tiktok}`;

    try {
      if (isSupabaseConfigured) {
        // Enregistrement réel dans Supabase
        const { data, error } = await supabase
          .from('participants')
          .insert({
            nom: nom.trim(),
            prenom: prenom.trim(),
            telephone: canonicalPhone,
            instagram: cleanInsta,
            tiktok: cleanTiktok,
            confirme_abonnements: true,
            accepte_reglement: true,
            accepte_donnees: true,
            statut_verification: 'en_attente'
          })
          .select('id, nom, prenom, telephone, instagram, tiktok')
          .single();

        if (error) {
          if (error.code === '23505') {
            // Contrainte d'unicité violée : numéro déjà inscrit
            // On récupère le profil existant pour que le joueur puisse jouer
            const { data: existing } = await supabase
              .from('participants')
              .select('id, nom, prenom, telephone, instagram, tiktok')
              .eq('telephone', canonicalPhone)
              .single();

            if (existing) {
              const session: ParticipantSession = existing;
              saveSession(session);
              onSuccess(session);
              return;
            } else {
              setErrorMessage('Ce numéro de téléphone est déjà enregistré.');
              return;
            }
          }
          throw error;
        }

        const session: ParticipantSession = data;
        saveSession(session);
        onSuccess(session);
      } else {
        // Mode développement local hors-ligne / mock
        const mockSession: ParticipantSession = {
          id: `local_part_${Date.now()}`,
          nom: nom.trim(),
          prenom: prenom.trim(),
          telephone: canonicalPhone,
          instagram: cleanInsta,
          tiktok: cleanTiktok
        };
        saveSession(mockSession);
        onSuccess(mockSession);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Une erreur est survenue lors de l\'inscription.';
      setErrorMessage(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md max-h-[92vh] flex flex-col bg-raya-dark-card border border-raya-dark-border rounded-2xl shadow-2xl overflow-hidden animate-scale-in">
        {/* En-tête */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-raya-dark-border bg-raya-dark/70">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-raya-red-light" />
              {t.registerTitle}
            </h2>
            <p className="text-xs text-gray-400">{t.registerSubtitle}</p>
          </div>
          <button
            onClick={onClose}
            aria-label={t.close}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-raya-dark-border transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulaire */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {errorMessage && (
            <div className="flex items-start space-x-2 rtl:space-x-reverse p-3 rounded-xl bg-red-950/40 border border-red-500/50 text-red-200 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Nom et Prénom */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">{t.firstName} *</label>
              <input
                type="text"
                required
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                placeholder={t.firstNamePlaceholder}
                className="w-full px-3 py-2 text-sm rounded-xl bg-raya-dark border border-raya-dark-border focus:border-raya-red focus:outline-none text-white placeholder-gray-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">{t.lastName} *</label>
              <input
                type="text"
                required
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder={t.lastNamePlaceholder}
                className="w-full px-3 py-2 text-sm rounded-xl bg-raya-dark border border-raya-dark-border focus:border-raya-red focus:outline-none text-white placeholder-gray-500"
              />
            </div>
          </div>

          {/* Téléphone Algérien */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-gray-300">{t.phone} *</label>
              {phoneValidation.carrier && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  {phoneValidation.carrier}
                </span>
              )}
            </div>
            <input
              type="tel"
              required
              value={telephone}
              onChange={(e) => setTelephone(e.target.value)}
              placeholder={t.phonePlaceholder}
              className={`w-full px-3 py-2 text-sm rounded-xl bg-raya-dark border focus:outline-none text-white placeholder-gray-500 ${
                telephone && !phoneValidation.isValid
                  ? 'border-red-500 focus:border-red-500'
                  : 'border-raya-dark-border focus:border-raya-red'
              }`}
            />
            <p className="text-[11px] text-gray-500 mt-1">
              Format valide : 05/06/07 xx xx xx xx (1 seule inscription par numéro).
            </p>
          </div>

          {/* Réseaux Sociaux : Pseudos */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">{t.instagram} *</label>
              <input
                type="text"
                required
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder={t.instagramPlaceholder}
                className="w-full px-3 py-2 text-sm rounded-xl bg-raya-dark border border-raya-dark-border focus:border-raya-red focus:outline-none text-white placeholder-gray-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">{t.tiktok} *</label>
              <input
                type="text"
                required
                value={tiktok}
                onChange={(e) => setTiktok(e.target.value)}
                placeholder={t.tiktokPlaceholder}
                className="w-full px-3 py-2 text-sm rounded-xl bg-raya-dark border border-raya-dark-border focus:border-raya-red focus:outline-none text-white placeholder-gray-500"
              />
            </div>
          </div>

          {/* Boutons d'abonnements obligatoires */}
          <div className="p-3.5 rounded-xl bg-raya-dark/60 border border-raya-dark-border space-y-2">
            <p className="text-xs font-semibold text-raya-gold flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-raya-gold" />
              Étape obligatoire pour être éligible au podium :
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleOpenInstagram}
                className={`flex items-center justify-center space-x-1.5 rtl:space-x-reverse px-3 py-2 text-xs font-bold rounded-lg transition-all ${
                  hasFollowedInsta
                    ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                    : 'bg-gradient-to-r from-purple-600 to-pink-600 hover:brightness-110 text-white'
                }`}
              >
                <span>{hasFollowedInsta ? 'Instagram ✓' : 'Suivre Instagram'}</span>
                <ExternalLink className="w-3 h-3" />
              </button>

              <button
                type="button"
                onClick={handleOpenTiktok}
                className={`flex items-center justify-center space-x-1.5 rtl:space-x-reverse px-3 py-2 text-xs font-bold rounded-lg transition-all ${
                  hasFollowedTiktok
                    ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                    : 'bg-black hover:bg-neutral-900 border border-neutral-700 text-white'
                }`}
              >
                <span>{hasFollowedTiktok ? 'TikTok ✓' : 'Suivre TikTok'}</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Cases à cocher */}
          <div className="space-y-2.5 pt-1 text-xs text-gray-300">
            <label className="flex items-start space-x-2.5 rtl:space-x-reverse cursor-pointer">
              <input
                type="checkbox"
                required
                checked={confirmeAbonnements}
                onChange={(e) => setConfirmeAbonnements(e.target.checked)}
                className="mt-0.5 rounded border-gray-600 text-raya-red focus:ring-raya-red bg-raya-dark w-4 h-4"
              />
              <span className="font-medium text-white">{t.confirmFollows}</span>
            </label>

            <label className="flex items-start space-x-2.5 rtl:space-x-reverse cursor-pointer">
              <input
                type="checkbox"
                required
                checked={accepteReglement}
                onChange={(e) => setAccepteReglement(e.target.checked)}
                className="mt-0.5 rounded border-gray-600 text-raya-red focus:ring-raya-red bg-raya-dark w-4 h-4"
              />
              <span>
                {t.acceptRules}{' '}
                <button
                  type="button"
                  onClick={onOpenRules}
                  className="text-raya-gold underline hover:text-white"
                >
                  (lire le règlement)
                </button>
              </span>
            </label>

            <label className="flex items-start space-x-2.5 rtl:space-x-reverse cursor-pointer">
              <input
                type="checkbox"
                required
                checked={accepteDonnees}
                onChange={(e) => setAccepteDonnees(e.target.checked)}
                className="mt-0.5 rounded border-gray-600 text-raya-red focus:ring-raya-red bg-raya-dark w-4 h-4"
              />
              <span>{t.acceptData}</span>
            </label>
          </div>

          {/* Bouton de soumission */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl font-bold text-sm bg-gradient-to-r from-raya-red to-raya-red-dark hover:from-raya-red-light hover:to-raya-red text-white shadow-xl shadow-raya-red/25 transition-all active:scale-[0.98] disabled:opacity-50"
            >
              {loading ? 'Enregistrement...' : t.submitRegister}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
