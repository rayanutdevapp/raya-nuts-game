import React from 'react';
import { Volume2, VolumeX, Globe, FileText, Trophy } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { soundManager } from '../utils/sound';

interface HeaderProps {
  onOpenRules: () => void;
  onOpenLeaderboard?: () => void;
  showLeaderboardBtn?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenRules,
  onOpenLeaderboard,
  showLeaderboardBtn = true
}) => {
  const { lang, setLanguage, t } = useLanguage();
  const [soundEnabled, setSoundEnabled] = React.useState(soundManager.enabled);

  const handleToggleSound = () => {
    const next = soundManager.toggleSound();
    setSoundEnabled(next);
  };

  const handleToggleLang = () => {
    setLanguage(lang === 'fr' ? 'ar' : 'fr');
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-raya-dark/95 backdrop-blur-md border-b border-raya-dark-border px-3 py-2.5">
      <div className="max-w-md mx-auto flex items-center justify-between">
        {/* Logo Raya & Titre */}
        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <img
            src="/brand/logo_white.svg"
            alt="Raya Foods"
            className="h-7 w-auto object-contain"
            onError={(e) => {
              // Fallback si SVG non chargé
              e.currentTarget.src = '/brand/logo.svg';
            }}
          />
          <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-raya-red text-white shadow-sm">
            Foire 2026
          </span>
        </div>

        {/* Contrôles utilisateur */}
        <div className="flex items-center space-x-1.5 rtl:space-x-reverse">
          {showLeaderboardBtn && onOpenLeaderboard && (
            <button
              onClick={onOpenLeaderboard}
              aria-label={t.leaderboardButton}
              className="p-2 rounded-lg bg-raya-dark-card hover:bg-raya-dark-border text-raya-gold transition-colors"
            >
              <Trophy className="w-4 h-4 text-raya-gold" />
            </button>
          )}

          <button
            onClick={onOpenRules}
            aria-label={t.rulesButton}
            className="p-2 rounded-lg bg-raya-dark-card hover:bg-raya-dark-border text-gray-300 transition-colors"
          >
            <FileText className="w-4 h-4" />
          </button>

          <button
            onClick={handleToggleSound}
            aria-label="Son"
            className="p-2 rounded-lg bg-raya-dark-card hover:bg-raya-dark-border text-gray-300 transition-colors"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-gray-500" />
            )}
          </button>

          <button
            onClick={handleToggleLang}
            aria-label="Changer de langue"
            className="flex items-center space-x-1 rtl:space-x-reverse px-2.5 py-1.5 rounded-lg bg-raya-dark-card hover:bg-raya-dark-border text-xs font-semibold text-gray-200 transition-colors"
          >
            <Globe className="w-3.5 h-3.5 text-raya-gold" />
            <span>{lang === 'fr' ? 'AR' : 'FR'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
