import React, { useEffect, useState } from 'react';
import { ArrowLeft, Trophy, Medal, Clock, RefreshCw, Flame, User } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { supabase, isSupabaseConfigured, getSavedSession } from '../lib/supabase';

interface LeaderboardEntry {
  rang: number;
  participant_id: string;
  pseudo: string;
  score: number;
  duree_ms: number;
}

interface LeaderboardScreenProps {
  onBack: () => void;
}

export const LeaderboardScreen: React.FC<LeaderboardScreenProps> = ({ onBack }) => {
  const { t } = useLanguage();
  const session = getSavedSession();

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [userRank, setUserRank] = useState<LeaderboardEntry | null>(null);

  const fetchLeaderboard = async () => {
    setLoading(true);
    try {
      if (isSupabaseConfigured) {
        // Lecture via la vue publique ou la fonction RPC
        const { data, error } = await supabase
          .from('classement')
          .select('rang, participant_id, pseudo, score, duree_ms')
          .order('rang', { ascending: true })
          .limit(50);

        if (error) throw error;
        setLeaderboard(data || []);

        // Si le joueur est connecté, rechercher son rang
        if (session) {
          const found = (data || []).find(e => e.participant_id === session.id);
          if (found) {
            setUserRank(found);
          } else {
            // Requête ciblée si hors du top 50
            const { data: rankData } = await supabase
              .rpc('get_participant_rank', { p_participant_id: session.id });
            if (rankData && rankData.length > 0) {
              setUserRank(rankData[0]);
            }
          }
        }
      } else {
        // Données d'exemple réalistes pour le développement local
        const mockData: LeaderboardEntry[] = [
          { rang: 1, participant_id: 'p1', pseudo: 'Amine B.', score: 2850, duree_ms: 68000 },
          { rang: 2, participant_id: 'p2', pseudo: 'Sarah M.', score: 2720, duree_ms: 72000 },
          { rang: 3, participant_id: 'p3', pseudo: 'Karim K.', score: 2640, duree_ms: 79000 },
          { rang: 4, participant_id: 'p4', pseudo: 'Yacine T.', score: 2510, duree_ms: 84000 },
          { rang: 5, participant_id: 'p5', pseudo: 'Lina D.', score: 2430, duree_ms: 88000 },
          { rang: 6, participant_id: 'p6', pseudo: 'Mehdi A.', score: 2390, duree_ms: 92000 },
        ];
        if (session) {
          mockData.push({
            rang: 7,
            participant_id: session.id,
            pseudo: `${session.prenom} ${session.nom[0]?.toUpperCase() || ''}.`,
            score: 2280,
            duree_ms: 95000
          });
          setUserRank({
            rang: 7,
            participant_id: session.id,
            pseudo: `${session.prenom} ${session.nom[0]?.toUpperCase() || ''}.`,
            score: 2280,
            duree_ms: 95000
          });
        }
        setLeaderboard(mockData);
      }
    } catch (err) {
      console.error('Erreur chargement classement:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();

    // Abonnement Supabase Realtime aux nouvelles parties validées
    if (isSupabaseConfigured) {
      const channel = supabase
        .channel('realtime_classement')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'parties' },
          () => {
            fetchLeaderboard();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, []);

  const formatDuration = (ms: number) => {
    const min = Math.floor(ms / 60000);
    const sec = Math.floor((ms % 60000) / 1000);
    return `${min}m ${sec}s`;
  };

  return (
    <div className="min-h-screen bg-raya-dark flex flex-col pb-8 animate-fade-in">
      {/* Top Bar */}
      <div className="sticky top-0 z-30 bg-raya-dark/95 backdrop-blur-md border-b border-raya-dark-border px-4 py-3 flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center space-x-1.5 rtl:space-x-reverse text-gray-300 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-5 h-5 rtl:rotate-180" />
          <span className="text-xs font-semibold">{t.backHome}</span>
        </button>

        <h1 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Trophy className="w-4 h-4 text-raya-gold" />
          {t.rankingsTitle}
        </h1>

        <button
          onClick={fetchLeaderboard}
          disabled={loading}
          className="p-1.5 rounded-lg bg-raya-dark-card text-gray-300 hover:text-white transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="max-w-md w-full mx-auto p-4 space-y-4 flex-1">
        {/* Banner Top 3 - Foire */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-raya-red/20 via-raya-dark-card to-raya-gold/20 border border-raya-gold/30 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-raya-gold/10 border border-raya-gold/30 text-raya-gold text-xs font-bold mb-2">
            <Flame className="w-3.5 h-3.5 text-raya-gold animate-bounce-subtle" />
            3 Grands Gagnants Récompensés
          </div>
          <p className="text-xs text-gray-300">
            {t.rankingsSubtitle}
          </p>
        </div>

        {/* Position de l'utilisateur connecté */}
        {userRank && (
          <div className="p-3.5 rounded-xl bg-raya-dark-card border-2 border-raya-gold/60 shadow-lg flex items-center justify-between">
            <div className="flex items-center space-x-3 rtl:space-x-reverse">
              <div className="w-8 h-8 rounded-full bg-raya-gold/20 border border-raya-gold flex items-center justify-center font-black text-sm text-raya-gold">
                #{userRank.rang}
              </div>
              <div>
                <span className="text-[10px] font-bold text-raya-gold uppercase tracking-wider block">
                  {t.yourPosition}
                </span>
                <span className="text-sm font-bold text-white">{userRank.pseudo}</span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-sm font-black text-raya-gold block">
                {userRank.score.toLocaleString()} pts
              </span>
              <span className="text-[10px] text-gray-400">
                {formatDuration(userRank.duree_ms)}
              </span>
            </div>
          </div>
        )}

        {/* Liste du classement */}
        <div className="bg-raya-dark-card border border-raya-dark-border rounded-2xl overflow-hidden divide-y divide-raya-dark-border/50">
          {loading && leaderboard.length === 0 ? (
            <div className="p-8 text-center text-gray-400 text-xs">
              Chargement du classement en direct...
            </div>
          ) : leaderboard.length === 0 ? (
            <div className="p-8 text-center text-gray-400 text-xs">
              {t.noPlayersYet}
            </div>
          ) : (
            leaderboard.map((entry) => {
              const isCurrentUser = session && entry.participant_id === session.id;
              const isTop1 = entry.rang === 1;
              const isTop2 = entry.rang === 2;
              const isTop3 = entry.rang === 3;

              return (
                <div
                  key={`${entry.rang}-${entry.participant_id}`}
                  className={`flex items-center justify-between p-3.5 transition-colors ${
                    isCurrentUser ? 'bg-raya-gold/10 font-bold' : 'hover:bg-neutral-800/40'
                  }`}
                >
                  <div className="flex items-center space-x-3 rtl:space-x-reverse min-w-0">
                    {/* Badge Rang */}
                    <div className="w-7 h-7 shrink-0 flex items-center justify-center">
                      {isTop1 ? (
                        <div className="w-7 h-7 rounded-full bg-yellow-400 text-black flex items-center justify-center font-black text-xs shadow-md shadow-yellow-500/30">
                          1
                        </div>
                      ) : isTop2 ? (
                        <div className="w-7 h-7 rounded-full bg-slate-300 text-black flex items-center justify-center font-black text-xs shadow-md">
                          2
                        </div>
                      ) : isTop3 ? (
                        <div className="w-7 h-7 rounded-full bg-amber-600 text-white flex items-center justify-center font-black text-xs shadow-md">
                          3
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-gray-400">
                          #{entry.rang}
                        </span>
                      )}
                    </div>

                    {/* Pseudo */}
                    <div className="truncate">
                      <span className="text-sm font-semibold text-white truncate block">
                        {entry.pseudo}
                      </span>
                    </div>
                  </div>

                  {/* Score & Durée */}
                  <div className="text-right shrink-0">
                    <span className="text-sm font-bold text-raya-gold block">
                      {entry.score.toLocaleString()} pts
                    </span>
                    <span className="text-[10px] text-gray-400 flex items-center justify-end gap-1">
                      <Clock className="w-3 h-3 text-gray-500" />
                      {formatDuration(entry.duree_ms)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
