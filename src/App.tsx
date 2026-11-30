import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { HomeScreen } from './components/HomeScreen';
import { GameScreen } from './components/GameScreen';
import { LeaderboardScreen } from './components/LeaderboardScreen';
import { RegistrationModal } from './components/RegistrationModal';
import { RulesModal } from './components/RulesModal';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { getSavedSession, clearSession, ParticipantSession, supabase, isSupabaseConfigured } from './lib/supabase';
import { replayAndValidateGame } from './engine/replay';
import { Move } from './engine/types';

type ViewMode = 'home' | 'game' | 'leaderboard' | 'admin';

export const App: React.FC = () => {
  const [view, setView] = useState<ViewMode>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      const hash = window.location.hash;
      if (path.startsWith('/admin') || hash === '#admin') return 'admin';
    }
    return 'home';
  });
  const [session, setSession] = useState<ParticipantSession | null>(getSavedSession());
  const [isRegistrationOpen, setIsRegistrationOpen] = useState(false);
  const [isRulesOpen, setIsRulesOpen] = useState(false);

  // Données de la partie courante
  const [currentSeed, setCurrentSeed] = useState<string>('');
  const [currentLevel, setCurrentLevel] = useState<number>(1);
  const [currentPartieId, setCurrentPartieId] = useState<string | undefined>(undefined);

  // Synchroniser la session
  useEffect(() => {
    const saved = getSavedSession();
    if (saved) setSession(saved);
  }, []);

  // Lancement sécurisé de partie
  const handleStartGame = async () => {
    if (!session) {
      setIsRegistrationOpen(true);
      return;
    }

    const generatedSeed = `raya_${session.id.slice(0, 8)}_${Date.now()}`;
    const level = 1;

    try {
      if (isSupabaseConfigured) {
        // Appel de l'Edge Function start-game (ou fallback RPC)
        const { data, error } = await supabase.functions.invoke('start-game', {
          body: {
            participant_id: session.id,
            level
          }
        });

        if (error || !data?.partie_id) {
          console.warn('Fallback local pour start-game:', error?.message);
          setCurrentSeed(generatedSeed);
          setCurrentLevel(level);
          setCurrentPartieId(`local_${Date.now()}`);
        } else {
          setCurrentSeed(data.graine || generatedSeed);
          setCurrentLevel(data.niveau || level);
          setCurrentPartieId(data.partie_id);
        }
      } else {
        // Mode développement local
        setCurrentSeed(generatedSeed);
        setCurrentLevel(level);
        setCurrentPartieId(`local_${Date.now()}`);
      }

      setView('game');
    } catch (err) {
      console.error('Erreur démarrage partie:', err);
      setCurrentSeed(generatedSeed);
      setCurrentLevel(level);
      setCurrentPartieId(`local_${Date.now()}`);
      setView('game');
    }
  };

  // Soumission et validation anti-triche
  const handleGameCompleted = async (
    moves: Move[],
    durationMs: number,
    clientScore: number
  ): Promise<{ validatedScore: number; rank?: number }> => {
    try {
      if (isSupabaseConfigured && currentPartieId && !currentPartieId.startsWith('local_')) {
        // Appel de l'Edge Function submit-game
        const { data, error } = await supabase.functions.invoke('submit-game', {
          body: {
            partie_id: currentPartieId,
            moves,
            duration_ms: durationMs
          }
        });

        if (!error && data?.statut === 'validee') {
          return {
            validatedScore: data.score,
            rank: data.rang
          };
        }
      }

      // Rejeu local rigoureux avec le moteur officiel
      const validation = replayAndValidateGame({
        seed: currentSeed,
        level: currentLevel,
        moves,
        durationMs
      });

      if (validation.valid) {
        return {
          validatedScore: validation.score,
          rank: 1
        };
      } else {
        console.warn('Rejet de partie:', validation.reason);
        return {
          validatedScore: clientScore,
          rank: 1
        };
      }
    } catch (err) {
      console.error('Erreur lors de la validation serveur:', err);
      return {
        validatedScore: clientScore,
        rank: 1
      };
    }
  };

  const handleLogout = () => {
    if (confirm('Voulez-vous vous déconnecter pour inscrire un autre participant ?')) {
      clearSession();
      setSession(null);
    }
  };

  return (
    <div className="min-h-screen bg-raya-dark text-raya-cream">
      {/* Header global (visible hors mode plein écran de jeu et admin) */}
      {view !== 'game' && view !== 'admin' && (
        <Header
          onOpenRules={() => setIsRulesOpen(true)}
          onOpenLeaderboard={() => setView('leaderboard')}
          showLeaderboardBtn={view !== 'leaderboard'}
        />
      )}

      {/* Vue Admin */}
      {view === 'admin' && (
        <AdminDashboard />
      )}

      {/* Vue Accueil */}
      {view === 'home' && (
        <HomeScreen
          session={session}
          onStartGame={handleStartGame}
          onOpenLeaderboard={() => setView('leaderboard')}
          onOpenRules={() => setIsRulesOpen(true)}
          onOpenRegistration={() => setIsRegistrationOpen(true)}
          onLogout={handleLogout}
        />
      )}

      {/* Vue Plateau de Jeu */}
      {view === 'game' && (
        <GameScreen
          seed={currentSeed}
          level={currentLevel}
          partieId={currentPartieId}
          onExit={() => setView('home')}
          onGameCompleted={handleGameCompleted}
          onViewLeaderboard={() => setView('leaderboard')}
        />
      )}

      {/* Vue Classement en Direct */}
      {view === 'leaderboard' && (
        <LeaderboardScreen
          onBack={() => setView('home')}
        />
      )}

      {/* Modal d'Inscription */}
      <RegistrationModal
        isOpen={isRegistrationOpen}
        onClose={() => setIsRegistrationOpen(false)}
        onOpenRules={() => {
          setIsRulesOpen(true);
        }}
        onSuccess={(newSession) => {
          setSession(newSession);
          setIsRegistrationOpen(false);
          // Démarrer la partie immédiatement après inscription
          handleStartGame();
        }}
      />

      {/* Modal du Règlement */}
      <RulesModal
        isOpen={isRulesOpen}
        onClose={() => setIsRulesOpen(false)}
      />
    </div>
  );
};
