import React from 'react';
import { X, Award, ShieldCheck, Share2, Calendar } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ isOpen, onClose }) => {
  const { t } = useLanguage();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md max-h-[85vh] flex flex-col bg-raya-dark-card border border-raya-dark-border rounded-2xl shadow-2xl overflow-hidden animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-raya-dark-border bg-raya-dark/50">
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <Award className="w-5 h-5 text-raya-gold" />
            <h2 className="text-base font-bold text-white">{t.rulesTitle}</h2>
          </div>
          <button
            onClick={onClose}
            aria-label={t.close}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-raya-dark-border transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-sm text-gray-300 leading-relaxed">
          {/* Article 1 */}
          <div className="p-3.5 rounded-xl bg-raya-dark/40 border border-raya-dark-border/60">
            <div className="flex items-center space-x-2 rtl:space-x-reverse mb-1.5 text-raya-gold font-semibold">
              <Calendar className="w-4 h-4" />
              <span>{t.rulesArticle1}</span>
            </div>
            <p>{t.rulesArticle1Text}</p>
          </div>

          {/* Article 2 */}
          <div className="p-3.5 rounded-xl bg-raya-dark/40 border border-raya-dark-border/60">
            <div className="flex items-center space-x-2 rtl:space-x-reverse mb-1.5 text-raya-red-light font-semibold">
              <Share2 className="w-4 h-4" />
              <span>{t.rulesArticle2}</span>
            </div>
            <p>{t.rulesArticle2Text}</p>
          </div>

          {/* Article 3 */}
          <div className="p-3.5 rounded-xl bg-raya-dark/40 border border-raya-dark-border/60">
            <div className="flex items-center space-x-2 rtl:space-x-reverse mb-1.5 text-emerald-400 font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>{t.rulesArticle3}</span>
            </div>
            <p>{t.rulesArticle3Text}</p>
          </div>

          {/* Article 4 */}
          <div className="p-3.5 rounded-xl bg-raya-dark/40 border border-raya-dark-border/60">
            <div className="flex items-center space-x-2 rtl:space-x-reverse mb-1.5 text-raya-gold font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>{t.rulesArticle4}</span>
            </div>
            <p>{t.rulesArticle4Text}</p>
          </div>

          {/* Détails du jeu Mahjong */}
          <div className="p-3.5 rounded-xl bg-gradient-to-r from-raya-red/10 to-raya-gold/10 border border-raya-red/20 text-xs text-gray-300 space-y-1.5">
            <p className="font-bold text-white">Règles du jeu :</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Associez 2 tuiles de produits Raya identiques pour les faire disparaître.</li>
              <li>Une tuile est libre si elle n'a rien sur le dessus et qu'au moins son côté gauche ou droit est dégagé.</li>
              <li>Enchaînez les paires en moins de 3.5 secondes pour activer le multiplicateur de Combo !</li>
              <li>Chaque participant dispose de 5 parties par jour maximum, toutes comptées dans son score cumulé.</li>
              <li>Réussissez les missions du jour pour gagner des points bonus.</li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-raya-dark-border bg-raya-dark/50">
          <button
            onClick={onClose}
            className="w-full py-3 rounded-xl font-bold text-sm bg-raya-red hover:bg-raya-red-dark text-white shadow-lg transition-all active:scale-[0.98]"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
};
