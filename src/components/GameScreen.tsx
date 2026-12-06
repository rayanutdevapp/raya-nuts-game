import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Clock, Zap, Lightbulb, Shuffle, Undo2, AlertTriangle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { GameState, Tile } from '../engine/types';
import { createGame, selectTile, undoLastMove, requestHint, performShuffle } from '../engine/game';
import { soundManager } from '../utils/sound';
import { MahjongBoard } from './MahjongBoard';
import { VictoryModal } from './VictoryModal';

interface GameScreenProps {
  seed: string;
  level: number;
  partieId?: string;
  onExit: () => void;
  onGameCompleted: (moves: GameState['moves'], durationMs: number, score: number) => Promise<{ validatedScore: number; rank?: number } | void>;
  onViewLeaderboard: () => void;
}

export const GameScreen: React.FC<GameScreenProps> = ({
  seed,
  level,
  partieId,
  onExit,
  onGameCompleted,
  onViewLeaderboard
}) => {
  const { t } = useLanguage();

  const [gameState, setGameState] = useState<GameState>(() => createGame(seed, level));
  const [hintPair, setHintPair] = useState<[Tile, Tile] | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showVictory, setShowVictory] = useState(false);
  const [finalValidatedScore, setFinalValidatedScore] = useState<number>(0);
  const [finalRank, setFinalRank] = useState<number>(1);

  const timerRef = useRef<number | null>(null);
  const gameStartTimestamp = useRef<number>(Date.now());

  // Chronomètre en direct
  useEffect(() => {
    if (gameState.status === 'playing' || gameState.status === 'blocked') {
      timerRef.current = window.setInterval(() => {
        const seconds = Math.floor((Date.now() - gameStartTimestamp.current) / 1000);
        setElapsedSeconds(seconds);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState.status]);

  // Détection de fin de partie (Victoire)
  useEffect(() => {
    if (gameState.status === 'won' && !showVictory && !isSubmitting) {
      soundManager.playVictory();
      setIsSubmitting(true);

      const totalDurationMs = Date.now() - gameStartTimestamp.current;

      onGameCompleted(gameState.moves, totalDurationMs, gameState.score)
        .then((result) => {
          if (result) {
            setFinalValidatedScore(result.validatedScore);
            if (result.rank) setFinalRank(result.rank);
          } else {
            setFinalValidatedScore(gameState.score);
          }
          setShowVictory(true);
        })
        .catch((err) => {
          console.error('Erreur soumission partie:', err);
          setFinalValidatedScore(gameState.score);
          setShowVictory(true);
        })
        .finally(() => {
          setIsSubmitting(false);
        });
    }
  }, [gameState.status]);

  // Clic sur une tuile
  const handleTileClick = (tileId: string) => {
    if (gameState.status !== 'playing' && gameState.status !== 'blocked') return;

    // Effacer l'indice visuel actuel
    if (hintPair) setHintPair(null);

    const now = Date.now();
    const result = selectTile(gameState, tileId, now);

    if (result.action === 'selected') {
      soundManager.playClick();
      setGameState(result.state);
    } else if (result.action === 'unselected') {
      soundManager.playClick();
      setGameState(result.state);
    } else if (result.action === 'matched') {
      if (result.state.combo > 0) {
        soundManager.playCombo(result.state.combo);
      } else {
        soundManager.playMatch();
      }
      setGameState(result.state);
    } else {
      soundManager.playError();
    }
  };

  // Annuler (Undo)
  const handleUndo = () => {
    if (gameState.undosRemaining <= 0) return;
    soundManager.playClick();
    const next = undoLastMove(gameState);
    setGameState(next);
  };

  // Indice (Hint)
  const handleHint = () => {
    if (gameState.hintsRemaining <= 0) return;
    soundManager.playClick();
    const { state: nextState, hintPair: foundPair } = requestHint(gameState);
    setGameState(nextState);
    if (foundPair) {
      setHintPair(foundPair);
    }
  };

  // Mélange (Shuffle)
  const handleShuffle = () => {
    if (gameState.shufflesRemaining <= 0) return;
    soundManager.playClick();
    const next = performShuffle(gameState);
    setGameState(next);
  };

  // Rejouer une nouvelle partie
  const handlePlayAgain = () => {
    setShowVictory(false);
    gameStartTimestamp.current = Date.now();
    setElapsedSeconds(0);
    setGameState(createGame(`${seed}_replay_${Date.now()}`, level));
  };

  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = elapsedSeconds % 60;
  const timeFormatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const progressPercent = Math.round(
    ((gameState.totalPairs - gameState.pairsRemaining) / gameState.totalPairs) * 100
  );

  return (
    <div className="min-h-screen bg-raya-dark flex flex-col justify-between overflow-x-hidden animate-fade-in">
      {/* Top Header Barre de Jeu */}
      <div className="sticky top-0 z-30 bg-raya-dark/95 backdrop-blur-md border-b border-raya-dark-border px-3 py-2 flex items-center justify-between">
        <button
          onClick={onExit}
          className="p-1.5 rounded-lg text-gray-400 hover:text-white bg-raya-dark-card border border-raya-dark-border"
          aria-label="Quitter"
        >
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
        </button>

        {/* Chrono & Progression */}
        <div className="flex items-center space-x-3 rtl:space-x-reverse">
          <div className="flex items-center space-x-1.5 rtl:space-x-reverse px-2.5 py-1 rounded-full bg-raya-dark-card border border-raya-dark-border text-xs text-white">
            <Clock className="w-3.5 h-3.5 text-raya-red-light" />
            <span className="font-mono font-bold">{timeFormatted}</span>
          </div>

          <div className="flex items-center space-x-1 text-xs text-gray-300">
            <span className="font-bold text-white">{gameState.totalPairs - gameState.pairsRemaining}</span>
            <span>/</span>
            <span>{gameState.totalPairs} paires</span>
          </div>
        </div>

        {/* Score & Combo Multiplier */}
        <div className="flex items-center space-x-1.5 rtl:space-x-reverse">
          {gameState.combo > 0 && (
            <div className="flex items-center space-x-0.5 px-2 py-0.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 text-black text-[11px] font-black animate-pulse">
              <Zap className="w-3 h-3 fill-black" />
              <span>x{(1 + gameState.combo * 0.3).toFixed(1)}</span>
            </div>
          )}

          <div className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-raya-red to-raya-red-dark text-white text-xs font-black shadow-md">
            {gameState.score} pts
          </div>
        </div>
      </div>

      {/* Barre de progression subtile */}
      <div className="w-full bg-raya-dark-border h-1">
        <div
          className="bg-gradient-to-r from-raya-red via-raya-gold to-emerald-400 h-1 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Message d'avertissement de blocage */}
      {gameState.status === 'blocked' && (
        <div className="mx-4 my-2 p-2.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 text-xs flex items-center justify-between animate-bounce-subtle">
          <div className="flex items-center space-x-2 rtl:space-x-reverse">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{t.blockedMessage}</span>
          </div>
          <button
            onClick={handleShuffle}
            disabled={gameState.shufflesRemaining <= 0}
            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-black font-bold text-xs"
          >
            Mélanger
          </button>
        </div>
      )}

      {/* Zone du Plateau Mahjong */}
      <div className="flex-1 flex items-center justify-center py-2">
        <MahjongBoard
          tiles={gameState.tiles}
          selectedTileId={gameState.selectedTileId}
          hintPair={hintPair}
          onTileClick={handleTileClick}
          disabled={isSubmitting}
        />
      </div>

      {/* Barre d'outils inférieure (Undo, Hint, Shuffle) */}
      <div className="sticky bottom-0 z-30 bg-raya-dark/95 backdrop-blur-md border-t border-raya-dark-border p-3">
        <div className="max-w-md mx-auto grid grid-cols-3 gap-2">
          {/* Annuler (Undo) */}
          <button
            onClick={handleUndo}
            disabled={gameState.undosRemaining <= 0 || gameState.moveHistory.length === 0}
            className="flex flex-col items-center justify-center p-2 rounded-xl bg-raya-dark-card hover:bg-neutral-800 border border-raya-dark-border disabled:opacity-40 transition-all active:scale-95"
          >
            <div className="relative">
              <Undo2 className="w-5 h-5 text-gray-300" />
              <span className="absolute -top-1 -right-2 px-1 text-[9px] font-bold rounded-full bg-raya-red text-white">
                {gameState.undosRemaining}
              </span>
            </div>
            <span className="text-[10px] text-gray-300 font-semibold mt-1">{t.undo}</span>
          </button>

          {/* Indice (Hint) */}
          <button
            onClick={handleHint}
            disabled={gameState.hintsRemaining <= 0 || gameState.status !== 'playing'}
            className="flex flex-col items-center justify-center p-2 rounded-xl bg-raya-dark-card hover:bg-neutral-800 border border-raya-dark-border disabled:opacity-40 transition-all active:scale-95"
          >
            <div className="relative">
              <Lightbulb className="w-5 h-5 text-raya-gold" />
              <span className="absolute -top-1 -right-2 px-1 text-[9px] font-bold rounded-full bg-raya-gold-dark text-black">
                {gameState.hintsRemaining}
              </span>
            </div>
            <span className="text-[10px] text-gray-300 font-semibold mt-1">{t.hint}</span>
          </button>

          {/* Mélanger (Shuffle) */}
          <button
            onClick={handleShuffle}
            disabled={gameState.shufflesRemaining <= 0 || gameState.status === 'won'}
            className="flex flex-col items-center justify-center p-2 rounded-xl bg-raya-dark-card hover:bg-neutral-800 border border-raya-dark-border disabled:opacity-40 transition-all active:scale-95"
          >
            <div className="relative">
              <Shuffle className="w-5 h-5 text-emerald-400" />
              <span className="absolute -top-1 -right-2 px-1 text-[9px] font-bold rounded-full bg-emerald-500 text-black">
                {gameState.shufflesRemaining}
              </span>
            </div>
            <span className="text-[10px] text-gray-300 font-semibold mt-1">{t.shuffle}</span>
          </button>
        </div>
      </div>

      {/* Modal de Victoire */}
      <VictoryModal
        isOpen={showVictory}
        score={finalValidatedScore || gameState.score}
        durationMs={elapsedSeconds * 1000}
        partieId={partieId}
        provisionalRank={finalRank}
        onPlayAgain={handlePlayAgain}
        onViewLeaderboard={onViewLeaderboard}
      />
    </div>
  );
};
