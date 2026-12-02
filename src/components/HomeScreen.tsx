import React, { useState } from 'react';
import { Play, Trophy, FileText, QrCode, Sparkles, Gift, Flame, User, LogOut } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { ParticipantSession, clearSession } from '../lib/supabase';
import { MissionsCard } from './MissionsCard';

interface HomeScreenProps {
  session: ParticipantSession | null;
  onStartGame: () => void;
  onOpenLeaderboard: () => void;
  onOpenRules: () => void;
  onOpenRegistration: () => void;
  onLogout: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  session,
  onStartGame,
  onOpenLeaderboard,
  onOpenRules,
  onOpenRegistration,
  onLogout
}) => {
  const { t } = useLanguage();
  const [showQrModal, setShowQrModal] = useState(false);

  const handlePlayClick = () => {
    if (session) {
      onStartGame();
    } else {
      onOpenRegistration();
    }
  };

  return (
    <div className="min-h-screen bg-raya-dark flex flex-col justify-between p-4 animate-fade-in max-w-md mx-auto">
      {/* Hero Section */}
      <div className="space-y-4 pt-2">
        {/* Badge Foire */}
        <div className="flex items-center justify-center">
          <div className="inline-flex items-center space-x-2 rtl:space-x-reverse px-3 py-1 rounded-full bg-raya-dark-card border border-raya-gold/40 text-xs text-raya-gold shadow-md">
            <Flame className="w-3.5 h-3.5 text-raya-red-light animate-bounce-subtle" />
            <span className="font-bold uppercase tracking-wider">{t.fairTitle}</span>
          </div>
        </div>

        {/* Titre Principal & Packaging Raya Showcase */}
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-raya-gold via-white to-raya-gold-light tracking-tight leading-none">
            {t.appTitle}
          </h1>
          <p className="text-xs text-gray-300 font-medium">
            {t.subtitle} • {t.daysContest}
          </p>
        </div>

        {/* Visuel Produits & Cadeaux */}
        <div className="relative rounded-3xl overflow-hidden bg-gradient-to-b from-raya-red/25 via-neutral-900 to-raya-dark-card border border-raya-dark-border p-5 text-center shadow-2xl">
          <div className="absolute top-3 right-3">
            <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-raya-red text-white shadow-md">
              <Gift className="w-3 h-3" />
              3 Gagnants
            </span>
          </div>

          {/* Grille d'échantillons de produits */}
          <div className="flex items-center justify-center space-x-2 rtl:space-x-reverse my-3">
            <img
              src="/products/mix-gold.webp"
              alt="Mix Gold"
              className="w-16 h-16 object-contain transform -rotate-6 hover:rotate-0 transition-transform filter drop-shadow-lg"
            />
            <img
              src="/products/pistache.webp"
              alt="Pistache"
              className="w-20 h-20 object-contain transform scale-110 z-10 filter drop-shadow-xl"
            />
            <img
              src="/products/clusters.webp"
              alt="Clusters"
              className="w-16 h-16 object-contain transform rotate-6 hover:rotate-0 transition-transform filter drop-shadow-lg"
            />
          </div>

          <p className="text-xs text-gray-200 font-semibold max-w-xs mx-auto">
            {t.prizes}
          </p>
        </div>

        {/* Profil connecté */}
        {session ? (
          <div className="p-3.5 rounded-2xl bg-raya-dark-card border border-raya-gold/40 flex items-center justify-between">
            <div className="flex items-center space-x-2.5 rtl:space-x-reverse min-w-0">
              <div className="w-9 h-9 rounded-full bg-raya-red flex items-center justify-center text-white font-bold text-sm shrink-0">
                {session.prenom[0]?.toUpperCase() || 'R'}
              </div>
              <div className="truncate">
                <span className="text-[10px] text-gray-400 uppercase tracking-wider block">Joueur inscrit</span>
                <span className="text-sm font-bold text-white truncate block">
                  {session.prenom} {session.nom}
                </span>
              </div>
            </div>

            <button
              onClick={onLogout}
              title="Changer de participant"
              className="p-2 rounded-xl text-gray-400 hover:text-red-400 hover:bg-neutral-800 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="p-3 rounded-2xl bg-raya-dark-card/60 border border-raya-dark-border text-center">
            <p className="text-xs text-gray-400">
              Participation gratuite • Inscription rapide avec votre numéro algérien
            </p>
          </div>
        )}

        {/* Missions du jour */}
        {session && <MissionsCard participantId={session.id} />}
      </div>

      {/* Boutons d'Action Principaux */}
      <div className="space-y-3 pt-6 pb-2">
        {/* Gros bouton Jouer */}
        <button
          onClick={handlePlayClick}
          className="w-full py-4 rounded-2xl font-black text-base bg-gradient-to-r from-raya-red via-raya-red-light to-raya-red hover:brightness-110 text-white shadow-xl shadow-raya-red/30 transition-all active:scale-[0.98] flex items-center justify-center space-x-2.5 rtl:space-x-reverse"
        >
          <Play className="w-5 h-5 fill-white" />
          <span>{session ? 'Lancer une Partie' : t.playNow}</span>
        </button>

        {/* Classement & Règlement */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={onOpenLeaderboard}
            className="py-3 px-3 rounded-xl font-bold text-xs bg-raya-dark-card hover:bg-neutral-800 border border-raya-dark-border text-raya-gold transition-all flex items-center justify-center space-x-2 rtl:space-x-reverse"
          >
            <Trophy className="w-4 h-4 text-raya-gold shrink-0" />
            <span className="truncate">{t.leaderboardButton}</span>
          </button>

          <button
            onClick={onOpenRules}
            className="py-3 px-3 rounded-xl font-bold text-xs bg-raya-dark-card hover:bg-neutral-800 border border-raya-dark-border text-gray-300 transition-all flex items-center justify-center space-x-2 rtl:space-x-reverse"
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span className="truncate">{t.rulesButton}</span>
          </button>
        </div>

        {/* Bouton QR Code Stand */}
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => setShowQrModal(true)}
            className="flex-1 py-2.5 rounded-xl font-medium text-xs text-gray-400 hover:text-white bg-raya-dark-card/40 hover:bg-raya-dark-card border border-raya-dark-border/40 transition-colors flex items-center justify-center space-x-1.5 rtl:space-x-reverse"
          >
            <QrCode className="w-4 h-4 text-raya-gold" />
            <span>QR Code Stand</span>
          </button>

          <a
            href="/admin"
            className="py-2.5 px-3 rounded-xl font-medium text-[11px] text-gray-500 hover:text-gray-300 bg-raya-dark-card/20 hover:bg-raya-dark-card/60 border border-raya-dark-border/20 transition-colors"
          >
            Admin
          </a>
        </div>
      </div>

      {/* Modal QR Code */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-xs bg-raya-dark-card border border-raya-gold/40 rounded-3xl p-6 text-center animate-scale-in">
            <h3 className="text-base font-bold text-white mb-1">Scannez pour Jouer !</h3>
            <p className="text-xs text-gray-400 mb-4">Accès direct mobile sans téléchargement</p>

            <div className="p-3 bg-white rounded-2xl shadow-xl inline-block mb-4">
              <img
                src="/qr/raya-nuts-qr.png"
                alt="QR Code Raya Nuts Game"
                className="w-48 h-48 object-contain"
              />
            </div>

            <p className="text-[11px] font-mono text-gray-300 mb-4">
              raya-nuts-game.vercel.app
            </p>

            <button
              onClick={() => setShowQrModal(false)}
              className="w-full py-2.5 rounded-xl bg-raya-dark-border hover:bg-neutral-700 text-xs font-bold text-white transition-colors"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
