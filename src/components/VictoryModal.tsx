import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Trophy, Clock, Star, RotateCcw, Share2, Award, PlayCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { supabase, isSupabaseConfigured, getSavedSession } from '../lib/supabase';
import { MissionsCard } from './MissionsCard';

interface VictoryModalProps {
  isOpen: boolean;
  score: number;
  durationMs: number;
  partieId?: string;
  provisionalRank?: number;
  onPlayAgain: () => void;
  onViewLeaderboard: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  isOpen,
  score,
  durationMs,
  partieId,
  provisionalRank = 1,
  onPlayAgain,
  onViewLeaderboard
}) => {
  const { t } = useLanguage();
  const [cumul, setCumul] = useState<{ total: number; rang: number } | null>(null);
  const [youtubeBonusState, setYoutubeBonusState] = useState<'idle' | 'opened' | 'loading' | 'claimed' | 'already' | 'error'>('idle');
  const participantId = getSavedSession()?.id;

  const claimYoutubeBonus = async () => {
    if (!partieId) return;
    setYoutubeBonusState('loading');
    const { data, error } = await supabase.functions.invoke('claim-youtube-bonus', {
      body: { partie_id: partieId }
    });
    if (error || !data) {
      setYoutubeBonusState('error');
      return;
    }
    if (data.awarded) {
      setYoutubeBonusState('claimed');
      if (participantId) {
        const { data: rankData } = await supabase.rpc('get_participant_rank', { p_participant_id: participantId });
        if (rankData?.length) setCumul({ total: rankData[0].score, rang: rankData[0].rang });
      }
    } else if (data.already_claimed) {
      setYoutubeBonusState('already');
    } else {
      setYoutubeBonusState('error');
    }
  };

  // Total cumulé et rang à jour après la partie
  useEffect(() => {
    if (!isOpen || !participantId || !isSupabaseConfigured) return;
    let cancelled = false;
    supabase
      .rpc('get_participant_rank', { p_participant_id: participantId })
      .then(({ data }) => {
        if (!cancelled && data && data.length > 0) {
          setCumul({ total: data[0].score, rang: data[0].rang });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, participantId, score]);

  useEffect(() => {
    if (isOpen) {
      // Déclenchement du feu d'artifice de confettis aux couleurs de Raya
      const end = Date.now() + 2.5 * 1000;
      const colors = ['#e50d1a', '#f8e4c5', '#ffd79b', '#ffffff', '#7ba05b'];

      (function frame() {
        confetti({
          particleCount: 4,
          angle: 60,
          spread: 55,
          origin: { x: 0 },
          colors
        });
        confetti({
          particleCount: 4,
          angle: 120,
          spread: 55,
          origin: { x: 1 },
          colors
        });

        if (Date.now() < end) {
          requestAnimationFrame(frame);
        }
      })();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const minutes = Math.floor(durationMs / 60000);
  const seconds = Math.floor((durationMs % 60000) / 1000);
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const handleShare = async () => {
    const text = `🎉 J'ai obtenu un score de ${score} points au grand jeu concours Raya Nuts de la Foire de la Production Nationale ! Viens tenter ta chance ! #RayaNuts`;
    const url = window.location.origin;

    if (navigator.share) {
      try {
        await navigator.share({ title: 'Raya Nuts Game', text, url });
      } catch {}
    } else {
      navigator.clipboard.writeText(`${text} ${url}`);
      alert('Score copié dans le presse-papier !');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-sm max-h-[92vh] overflow-y-auto bg-gradient-to-b from-raya-dark-card to-neutral-900 border border-raya-gold/30 rounded-3xl p-6 shadow-2xl text-center animate-scale-in">
        {/* Trophée animé */}
        <div className="relative mx-auto w-20 h-20 flex items-center justify-center rounded-full bg-gradient-to-tr from-raya-gold-dark via-raya-gold to-yellow-200 shadow-xl mb-4 animate-bounce-subtle">
          <Trophy className="w-10 h-10 text-neutral-900" />
          <Star className="absolute -top-1 -right-1 w-6 h-6 text-yellow-300 fill-yellow-300 animate-spin" style={{ animationDuration: '6s' }} />
        </div>

        {/* Titres */}
        <h2 className="text-2xl font-black text-white mb-1 tracking-tight">
          {t.victoryTitle}
        </h2>
        <p className="text-xs text-gray-300 mb-6">
          {t.victorySubtitle}
        </p>

        {/* Carte de score */}
        <div className="bg-neutral-950/70 border border-neutral-800 rounded-2xl p-4 mb-6 space-y-3">
          <div>
            <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
              {t.finalScore}
            </span>
            <span className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-raya-gold via-yellow-300 to-raya-gold-dark">
              {score.toLocaleString()} pts
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-neutral-800/80 text-xs">
            <div className="flex items-center justify-center space-x-1.5 rtl:space-x-reverse text-gray-300">
              <Clock className="w-3.5 h-3.5 text-raya-red-light" />
              <span>{formattedTime}</span>
            </div>
            <div className="flex items-center justify-center space-x-1.5 rtl:space-x-reverse text-gray-300">
              <Award className="w-3.5 h-3.5 text-raya-gold" />
              <span>Rang : #{cumul?.rang ?? provisionalRank}</span>
            </div>
          </div>

          {cumul && (
            <div className="pt-2 border-t border-neutral-800/80">
              <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                {t.totalPoints}
              </span>
              <span className="text-lg font-black text-white">{cumul.total.toLocaleString()} pts</span>
            </div>
          )}
        </div>

        {participantId && (
          <div className="mb-6">
            <MissionsCard participantId={participantId} refreshKey={score} />
          </div>
        )}

        {participantId && partieId && !partieId.startsWith('local_') && isSupabaseConfigured && (
          <div className="mb-5 rounded-2xl border border-red-500/30 bg-red-950/20 p-4 text-left">
            <div className="mb-2 flex items-center gap-2 text-white">
              <PlayCircle className="h-5 w-5 text-red-400" />
              <h3 className="font-bold">{t.youtubeBonusTitle}</h3>
            </div>
            <p className="mb-3 text-xs text-gray-300">{t.youtubeBonusText}</p>
            {youtubeBonusState === 'claimed' || youtubeBonusState === 'already' ? (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-950/50 p-3 text-sm font-semibold text-emerald-300">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>{youtubeBonusState === 'claimed' ? t.youtubeBonusSuccess : t.youtubeBonusAlreadyClaimed}</span>
              </div>
            ) : (
              <div className="space-y-2">
                <a
                  href="https://www.youtube.com/@rayanuts2972"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setYoutubeBonusState('opened')}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-red-500"
                >
                  <PlayCircle className="h-4 w-4" />
                  {t.youtubeSubscribe}
                </a>
                {(youtubeBonusState === 'opened' || youtubeBonusState === 'error') && (
                  <button
                    type="button"
                    onClick={claimYoutubeBonus}
                    className="w-full rounded-xl border border-raya-gold/50 bg-raya-gold/10 px-4 py-3 text-sm font-bold text-raya-gold"
                  >
                    {youtubeBonusState === 'error' ? t.youtubeRetryClaim : t.youtubeClaim}
                  </button>
                )}
                {youtubeBonusState === 'loading' && (
                  <p className="flex items-center justify-center gap-2 text-xs text-gray-300"><Loader2 className="h-4 w-4 animate-spin" />{t.youtubeBonusWorking}</p>
                )}
                {youtubeBonusState === 'error' && <p className="text-xs text-red-300">{t.youtubeBonusError}</p>}
              </div>
            )}
            <button type="button" onClick={onViewLeaderboard} className="mt-3 w-full py-1 text-xs text-gray-400 underline underline-offset-2">
              {t.continueWithoutBonus}
            </button>
          </div>
        )}

        {/* Boutons d'actions */}
        <div className="space-y-2.5">
          <button
            onClick={onViewLeaderboard}
            className="w-full py-3.5 rounded-xl font-bold text-sm bg-gradient-to-r from-raya-gold-dark to-yellow-500 hover:brightness-110 text-neutral-900 shadow-lg shadow-raya-gold/10 transition-all active:scale-[0.98] flex items-center justify-center space-x-2 rtl:space-x-reverse"
          >
            <Trophy className="w-4 h-4 text-neutral-900" />
            <span>{t.viewRankings}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onPlayAgain}
              className="py-3 rounded-xl font-semibold text-xs bg-raya-dark-card hover:bg-neutral-800 border border-raya-dark-border text-white transition-all flex items-center justify-center space-x-1.5 rtl:space-x-reverse"
            >
              <RotateCcw className="w-3.5 h-3.5 text-raya-red-light" />
              <span>{t.playAgain}</span>
            </button>

            <button
              onClick={handleShare}
              className="py-3 rounded-xl font-semibold text-xs bg-raya-dark-card hover:bg-neutral-800 border border-raya-dark-border text-white transition-all flex items-center justify-center space-x-1.5 rtl:space-x-reverse"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>{t.shareScore}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
