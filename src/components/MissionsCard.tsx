import React, { useEffect, useState } from 'react';
import { Target, Zap, Star, CheckCircle2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

interface Mission {
  mission_id: string;
  progression: number;
  cible: number;
  bonus: number;
  accomplie: boolean;
}

interface MissionsCardProps {
  participantId: string;
  /** Change cette valeur pour recharger les missions (ex. après une partie) */
  refreshKey?: number | string;
}

const DEFAULT_MISSIONS: Mission[] = [
  { mission_id: 'echauffement', progression: 0, cible: 3, bonus: 150, accomplie: false },
  { mission_id: 'eclair', progression: 0, cible: 1, bonus: 200, accomplie: false },
  { mission_id: 'gros_score', progression: 0, cible: 2500, bonus: 300, accomplie: false }
];

export const MissionsCard: React.FC<MissionsCardProps> = ({ participantId, refreshKey }) => {
  const { t } = useLanguage();
  const [missions, setMissions] = useState<Mission[] | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!isSupabaseConfigured) {
        setMissions(DEFAULT_MISSIONS);
        return;
      }
      const { data, error } = await supabase.rpc('get_my_missions', {
        p_participant_id: participantId
      });
      if (cancelled) return;
      if (error || !data) {
        // Migration non appliquée ou erreur réseau : on n'affiche rien plutôt qu'une erreur
        setMissions(null);
        return;
      }
      setMissions(data as Mission[]);
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [participantId, refreshKey]);

  if (!missions || missions.length === 0) return null;

  const labels: Record<string, { title: string; desc: string; icon: React.ReactNode }> = {
    echauffement: {
      title: t.missionWarmup,
      desc: t.missionWarmupDesc,
      icon: <Target className="w-4 h-4" />
    },
    eclair: {
      title: t.missionFlash,
      desc: t.missionFlashDesc,
      icon: <Zap className="w-4 h-4" />
    },
    gros_score: {
      title: t.missionBigScore,
      desc: t.missionBigScoreDesc,
      icon: <Star className="w-4 h-4" />
    }
  };

  const earned = missions.filter(m => m.accomplie).reduce((sum, m) => sum + m.bonus, 0);

  return (
    <div className="p-3.5 rounded-2xl bg-raya-dark-card border border-raya-gold/30 text-left space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white">{t.missionsTitle}</h3>
          <p className="text-[10px] text-gray-400">{t.missionsSubtitle}</p>
        </div>
        <span className="shrink-0 px-2 py-1 rounded-full bg-raya-gold/10 border border-raya-gold/30 text-[11px] font-bold text-raya-gold">
          +{earned} {t.missionsEarned}
        </span>
      </div>

      <div className="space-y-2.5">
        {missions.map(m => {
          const info = labels[m.mission_id];
          if (!info) return null;
          const pct = Math.min(100, Math.round((m.progression / m.cible) * 100));
          return (
            <div key={m.mission_id} className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={m.accomplie ? 'text-emerald-400' : 'text-raya-gold'}>
                    {m.accomplie ? <CheckCircle2 className="w-4 h-4" /> : info.icon}
                  </span>
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-white block truncate">{info.title}</span>
                    <span className="text-[10px] text-gray-400 block truncate">{info.desc}</span>
                  </div>
                </div>
                <span
                  className={`shrink-0 text-xs font-bold ${
                    m.accomplie ? 'text-emerald-400' : 'text-raya-gold'
                  }`}
                >
                  {m.accomplie ? t.missionDone : `+${m.bonus}`}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-neutral-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    m.accomplie ? 'bg-emerald-400' : 'bg-raya-gold'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
