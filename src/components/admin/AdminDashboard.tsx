import React, { useState, useEffect } from 'react';
import {
  Users,
  Trophy,
  Gamepad2,
  Settings,
  BarChart3,
  Download,
  Search,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Lock,
  LogOut,
  Calendar,
  AlertCircle,
  Clock,
  ShieldAlert,
  ArrowRight
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { downloadCSV } from '../../utils/csv';

interface Participant {
  id: string;
  nom: string;
  prenom: string;
  telephone: string;
  instagram: string;
  tiktok: string;
  confirme_abonnements: boolean;
  statut_verification: 'en_attente' | 'verifie' | 'refuse';
  created_at: string;
}

interface Game {
  id: string;
  participant_id: string;
  participant_name?: string;
  participant_phone?: string;
  score: number;
  duree_ms: number;
  statut: 'en_cours' | 'validee' | 'rejetee';
  motif_rejet?: string;
  debut_at: string;
}

interface Finalist {
  rang: number;
  participant_id: string;
  nom: string;
  prenom: string;
  telephone: string;
  instagram: string;
  tiktok: string;
  score: number;
  duree_ms: number;
  statut_verification: 'en_attente' | 'verifie' | 'refuse';
}

interface DailyWinner {
  jour: string; // YYYY-MM-DD (jour d'Alger)
  participant_id: string;
  score: number;
  duree_ms: number;
  cadeau: string;
}

// Jour calendaire en heure d'Alger (même règle que la base : Africa/Algiers)
const dayKey = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Africa/Algiers' });

// Jours calendaires du concours, même lorsqu'aucune partie n'a encore été jouée.
const getContestDays = (startIso: string, endIso: string): string[] => {
  const startDay = dayKey(startIso);
  const endDay = dayKey(endIso);
  const start = Date.parse(`${startDay}T00:00:00Z`);
  const end = Date.parse(`${endDay}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return [];

  const days: string[] = [];
  for (let timestamp = start; timestamp <= end && days.length < 366; timestamp += 86_400_000) {
    days.push(new Date(timestamp).toISOString().slice(0, 10));
  }
  return days;
};

// Formate une date ISO pour <input type="datetime-local" /> en heure locale
const toLocalInputValue = (isoOrLocal: string): string => {
  if (!isoOrLocal) return '';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(isoOrLocal)) return isoOrLocal;
  const d = new Date(isoOrLocal);
  if (Number.isNaN(d.getTime())) return isoOrLocal.slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// Classement journalier : meilleur score validé par participant sur un jour précis
const buildDailyRanking = (parts: Participant[], gms: Game[], day: string): Finalist[] => {
  const best = new Map<string, { score: number; duree_ms: number }>();
  gms.forEach(g => {
    if (g.statut !== 'validee') return;
    if (day !== 'all' && dayKey(g.debut_at) !== day) return;
    const cur = best.get(g.participant_id);
    if (!cur || g.score > cur.score || (g.score === cur.score && g.duree_ms < cur.duree_ms)) {
      best.set(g.participant_id, { score: g.score, duree_ms: g.duree_ms });
    }
  });

  const list: Finalist[] = [];
  parts.forEach(p => {
    const b = best.get(p.id);
    if (b) {
      list.push({
        rang: 0,
        participant_id: p.id,
        nom: p.nom,
        prenom: p.prenom,
        telephone: p.telephone,
        instagram: p.instagram,
        tiktok: p.tiktok,
        score: b.score,
        duree_ms: b.duree_ms,
        statut_verification: p.statut_verification
      });
    }
  });
  list.sort((a, b) => b.score - a.score || a.duree_ms - b.duree_ms);
  list.forEach((f, idx) => { f.rang = idx + 1; });
  return list;
};

export const AdminDashboard: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'stats' | 'finalists' | 'participants' | 'games' | 'config'>('stats');

  // Données
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [finalists, setFinalists] = useState<Finalist[]>([]);
  const [contestConfig, setContestConfig] = useState({
    date_debut: '2026-11-30T09:00',
    date_fin: '2026-12-09T20:00',
    statut: 'actif' as 'actif' | 'clos',
    nb_gagnants: 3,
    tentatives_max_par_jour: 5
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'en_attente' | 'verifie' | 'refuse'>('all');
  const [loading, setLoading] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dailyWinners, setDailyWinners] = useState<DailyWinner[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>('all');

  // Vérifier la session admin existante
  useEffect(() => {
    if (isSupabaseConfigured) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) {
          setIsAuthenticated(true);
          loadAdminData();
        }
      });
    } else {
      // Mode démo local sans clés Supabase renseignées
      loadMockAdminData();
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoading(true);

    try {
      if (isSupabaseConfigured) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: adminEmail,
          password: adminPassword
        });

        if (error) throw error;
        setIsAuthenticated(true);
        loadAdminData();
      } else {
        // Mode développement / local
        if (adminEmail === 'admin@raya-foods.com' && adminPassword === 'raya2026') {
          setIsAuthenticated(true);
          loadMockAdminData();
        } else {
          setAuthError('Identifiants incorrects (démo: admin@raya-foods.com / raya2026)');
        }
      }
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Échec de connexion');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setIsAuthenticated(false);
  };

  const loadAdminData = async () => {
    setLoading(true);
    setLoadError(null);
    const errors: string[] = [];
    try {
      // 1. Charger participants
      const { data: partData, error: partError } = await supabase
        .from('participants')
        .select('*')
        .order('created_at', { ascending: false });
      if (partError) errors.push(`participants : ${partError.message}`);
      else if (partData) setParticipants(partData);

      // 2. Charger parties
      const { data: gameData, error: gameError } = await supabase
        .from('parties')
        .select('*, participants(nom, prenom, telephone)')
        .order('created_at', { ascending: false });
      if (gameError) errors.push(`parties : ${gameError.message}`);
      else if (gameData) {
        const mapped = gameData.map(g => ({
          ...g,
          participant_name: `${g.participants?.prenom || ''} ${g.participants?.nom || ''}`,
          participant_phone: g.participants?.telephone
        }));
        setGames(mapped);
      }

      // 3. Charger config
      const { data: cfg, error: cfgError } = await supabase
        .from('concours_config')
        .select('*')
        .eq('id', 1)
        .single();
      if (cfgError) errors.push(`concours_config : ${cfgError.message}`);
      else if (cfg) setContestConfig(cfg);

      // 3 bis. Gagnants du jour
      const { data: dw, error: dwError } = await supabase
        .from('gagnants_jour')
        .select('*')
        .order('jour', { ascending: false });
      if (dwError) errors.push(`gagnants_jour : ${dwError.message}`);
      else if (dw) setDailyWinners(dw);

      // 4. Finalistes : classement cumulé officiel calculé par le serveur
      // Repli sur la RPC SECURITY DEFINER get_public_participants si la vue classement
      // renvoie "permission denied" sur une base pas encore migrée (000008).
      let rankingRows: Array<{ participant_id: string; score: number; duree_ms: number }> | undefined;
      const { data: rankingData, error: rankError } = await supabase
        .from('classement')
        .select('rang, participant_id, score, duree_ms');

      if (!rankError && rankingData) {
        rankingRows = rankingData;
      } else {
        const { data: rpcData, error: rpcError } = await supabase
          .rpc('get_public_participants', { limit_count: 500 });
        if (!rpcError && rpcData) {
          rankingRows = (rpcData as Array<{ participant_id: string; score: number | null; duree_ms: number | null }>)
            .filter((r): r is { participant_id: string; score: number; duree_ms: number } =>
              r.score !== null && r.duree_ms !== null
            );
        } else if (rankError) {
          errors.push(`classement : ${rankError.message}`);
        }
      }
      computeFinalists(partData || [], gameData || [], rankingRows);
    } catch (err) {
      console.error('Erreur chargement données admin:', err);
      errors.push(err instanceof Error ? err.message : String(err));
    } finally {
      if (errors.length > 0) {
        console.error('Erreurs chargement admin:', errors);
        setLoadError(errors.join(' | '));
      }
      setLoading(false);
    }
  };

  const loadMockAdminData = () => {
    const mockParticipants: Participant[] = [
      { id: 'p1', nom: 'Benali', prenom: 'Amine', telephone: '+213550123456', instagram: '@amine_b', tiktok: '@amine.dz', confirme_abonnements: true, statut_verification: 'en_attente', created_at: '2026-11-30T10:15:00Z' },
      { id: 'p2', nom: 'Mekki', prenom: 'Sarah', telephone: '+213660234567', instagram: '@sarah.m', tiktok: '@sarah_raya', confirme_abonnements: true, statut_verification: 'verifie', created_at: '2026-11-30T11:20:00Z' },
      { id: 'p3', nom: 'Khellaf', prenom: 'Karim', telephone: '+213770345678', instagram: '@karim_k', tiktok: '@karimk', confirme_abonnements: true, statut_verification: 'en_attente', created_at: '2026-11-30T12:05:00Z' },
      { id: 'p4', nom: 'Touati', prenom: 'Yacine', telephone: '+213551456789', instagram: '@yacine_t', tiktok: '@yacinet', confirme_abonnements: true, statut_verification: 'en_attente', created_at: '2026-11-30T13:40:00Z' },
      { id: 'p5', nom: 'Derradji', prenom: 'Lina', telephone: '+213662567890', instagram: '@lina_d', tiktok: '@linadz', confirme_abonnements: true, statut_verification: 'refuse', created_at: '2026-11-30T14:10:00Z' },
    ];

    const mockGames: Game[] = [
      { id: 'g1', participant_id: 'p1', participant_name: 'Amine Benali', participant_phone: '+213550123456', score: 2850, duree_ms: 68000, statut: 'validee', debut_at: '2026-11-30T10:16:00Z' },
      { id: 'g2', participant_id: 'p2', participant_name: 'Sarah Mekki', participant_phone: '+213660234567', score: 2720, duree_ms: 72000, statut: 'validee', debut_at: '2026-11-30T11:21:00Z' },
      { id: 'g3', participant_id: 'p3', participant_name: 'Karim Khellaf', participant_phone: '+213770345678', score: 2640, duree_ms: 79000, statut: 'validee', debut_at: '2026-11-30T12:06:00Z' },
      { id: 'g4', participant_id: 'p4', participant_name: 'Yacine Touati', participant_phone: '+213551456789', score: 2510, duree_ms: 84000, statut: 'validee', debut_at: '2026-11-30T13:41:00Z' },
      { id: 'g5', participant_id: 'p5', participant_name: 'Lina Derradji', participant_phone: '+213662567890', score: 2430, duree_ms: 88000, statut: 'validee', debut_at: '2026-11-30T14:11:00Z' },
      { id: 'g6', participant_id: 'p1', participant_name: 'Amine Benali', participant_phone: '+213550123456', score: 0, duree_ms: 8000, statut: 'rejetee', motif_rejet: 'Durée suspecte (< 15s)', debut_at: '2026-11-30T10:12:00Z' }
    ];

    setParticipants(mockParticipants);
    setGames(mockGames);
    computeFinalists(mockParticipants, mockGames);
  };

  const computeFinalists = (
    parts: Participant[],
    gms: Game[],
    ranking?: Array<{ participant_id: string; score: number; duree_ms: number }>
  ) => {
    // Score par participant : total cumulé du classement serveur (5 meilleures parties par jour
    // + bonus des missions). Sans classement (mode démo), on retient le meilleur score.
    const bestScores = new Map<string, { score: number; duree_ms: number }>();
    if (ranking && ranking.length > 0) {
      ranking.forEach(r => {
        bestScores.set(r.participant_id, { score: r.score, duree_ms: r.duree_ms });
      });
    } else {
      gms.forEach(g => {
        if (g.statut === 'validee') {
          const cur = bestScores.get(g.participant_id);
          if (!cur || g.score > cur.score || (g.score === cur.score && g.duree_ms < cur.duree_ms)) {
            bestScores.set(g.participant_id, { score: g.score, duree_ms: g.duree_ms });
          }
        }
      });
    }

    const list: Finalist[] = [];
    parts.forEach(p => {
      const best = bestScores.get(p.id);
      if (best) {
        list.push({
          rang: 0,
          participant_id: p.id,
          nom: p.nom,
          prenom: p.prenom,
          telephone: p.telephone,
          instagram: p.instagram,
          tiktok: p.tiktok,
          score: best.score,
          duree_ms: best.duree_ms,
          statut_verification: p.statut_verification
        });
      }
    });

    // Trier par score desc, puis durée asc
    list.sort((a, b) => b.score - a.score || a.duree_ms - b.duree_ms);
    list.forEach((f, idx) => {
      f.rang = idx + 1;
    });

    setFinalists(list);
  };

  // Action: Valider / Refuser un finaliste
  const handleUpdateVerification = async (
    participantId: string,
    newStatus: Participant['statut_verification']
  ) => {
    if (isSupabaseConfigured) {
      const { error } = await supabase
        .from('participants')
        .update({ statut_verification: newStatus })
        .eq('id', participantId);
      if (error) {
        alert(`Échec de la mise à jour : ${error.message}`);
        return;
      }
    }

    setParticipants(prev =>
      prev.map(p => p.id === participantId ? { ...p, statut_verification: newStatus } : p)
    );
    setFinalists(prev =>
      prev.map(f => f.participant_id === participantId ? { ...f, statut_verification: newStatus } : f)
    );

    setActionMessage(
      `Statut mis à jour : ${
        newStatus === 'verifie' ? 'Vérifié ✓' : newStatus === 'refuse' ? 'Refusé ✕' : 'Remis en attente'
      }`
    );
    setTimeout(() => setActionMessage(null), 3000);
  };

  // Action: Désigner le gagnant du jour (réservé aux participants vérifiés)
  const handleSetDailyWinner = async (f: Finalist, jour: string) => {
    if (f.statut_verification !== 'verifie') {
      alert('Vérifiez d\'abord ses abonnements (bouton ✓) avant de le désigner gagnant du jour.');
      return;
    }
    const cadeau = prompt(`Cadeau du ${jour} pour ${f.prenom} ${f.nom} :`, 'Petit cadeau Raya');
    if (cadeau === null) return;

    const row: DailyWinner = {
      jour,
      participant_id: f.participant_id,
      score: f.score,
      duree_ms: f.duree_ms,
      cadeau
    };

    if (isSupabaseConfigured) {
      const { error } = await supabase.from('gagnants_jour').upsert(row, { onConflict: 'jour' });
      if (error) {
        alert(`Échec de l'enregistrement : ${error.message}`);
        return;
      }
    }

    setDailyWinners(prev => [row, ...prev.filter(w => w.jour !== jour)]);
    setActionMessage(`Gagnant du ${jour} : ${f.prenom} ${f.nom}`);
    setTimeout(() => setActionMessage(null), 3000);
  };

  // Action: Sauvegarder les dates et paramètres du concours
  const handleSaveConfig = async () => {
    const startMs = new Date(contestConfig.date_debut).getTime();
    const endMs = new Date(contestConfig.date_fin).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      alert('La date de fin doit être postérieure à la date de début.');
      return;
    }

    setSavingConfig(true);
    try {
      const payload = {
        date_debut: new Date(startMs).toISOString(),
        date_fin: new Date(endMs).toISOString(),
        tentatives_max_par_jour: Math.max(1, Math.min(20, contestConfig.tentatives_max_par_jour)),
        updated_at: new Date().toISOString()
      };

      if (isSupabaseConfigured) {
        const { error } = await supabase
          .from('concours_config')
          .update(payload)
          .eq('id', 1);
        if (error) {
          alert(`Échec de l'enregistrement : ${error.message}`);
          return;
        }
      }

      setActionMessage('Paramètres du concours enregistrés ✓');
      setTimeout(() => setActionMessage(null), 3000);
    } finally {
      setSavingConfig(false);
    }
  };

  // Action: Invalider manuellement une partie
  const handleInvalidateGame = async (gameId: string) => {
    const reason = prompt('Motif de l\'invalidation manuelle :', 'Soupçon de triche');
    if (!reason) return;

    if (isSupabaseConfigured) {
      await supabase
        .from('parties')
        .update({ statut: 'rejetee', motif_rejet: reason })
        .eq('id', gameId);
    }

    setGames(prev =>
      prev.map(g => g.id === gameId ? { ...g, statut: 'rejetee', motif_rejet: reason } : g)
    );
  };

  // Action: Clôturer le concours
  const handleCloseContest = async () => {
    if (!confirm('Êtes-vous sûr de vouloir clôturer le concours et figer les 3 gagnants officiels ?')) return;

    // Récupérer les 3 premiers finalistes éligibles (statut verifie ou non refuse)
    const eligibleWinners = finalists
      .filter(f => f.statut_verification === 'verifie')
      .slice(0, 3);

    if (eligibleWinners.length < 3) {
      alert(`Attention : seulement ${eligibleWinners.length} finaliste(s) ont le statut "Vérifié". Veuillez vérifier les abonnements des 3 premiers.`);
      return;
    }

    if (isSupabaseConfigured) {
      await supabase
        .from('concours_config')
        .update({ statut: 'clos' })
        .eq('id', 1);

      // Enregistrer dans la table gagnants
      for (let i = 0; i < eligibleWinners.length; i++) {
        const w = eligibleWinners[i];
        await supabase.from('gagnants').upsert({
          participant_id: w.participant_id,
          rang: i + 1,
          verifie: true,
          cadeau: `Coffret Prestige Raya Foire 2026 - Rang ${i + 1}`
        }, { onConflict: 'rang' });
      }
    }

    setContestConfig(prev => ({ ...prev, statut: 'clos' }));
    alert('Le concours a été officiellement clôturé ! Les 3 gagnants ont été figés.');
  };

  // Exports CSV
  const exportParticipants = () => {
    downloadCSV(
      'participants_raya_nuts',
      ['ID', 'Nom', 'Prénom', 'Téléphone', 'Instagram', 'TikTok', 'Abonnements Confirmés', 'Statut Vérification', 'Date Inscription'],
      participants.map(p => [
        p.id, p.nom, p.prenom, p.telephone, p.instagram, p.tiktok,
        p.confirme_abonnements ? 'OUI' : 'NON', p.statut_verification, p.created_at
      ])
    );
  };

  const exportGames = () => {
    downloadCSV(
      'parties_raya_nuts',
      ['ID Partie', 'Participant', 'Téléphone', 'Score', 'Durée (ms)', 'Statut', 'Motif Rejet', 'Date Début'],
      games.map(g => [
        g.id, g.participant_name || '', g.participant_phone || '', g.score,
        g.duree_ms, g.statut, g.motif_rejet || '', g.debut_at
      ])
    );
  };

  const exportFinalists = () => {
    const rowsToExport = selectedDay === 'all' ? finalists : buildDailyRanking(participants, games, selectedDay);
    downloadCSV(
      selectedDay === 'all' ? 'classement_cumule_raya' : `classement_${selectedDay}_raya`,
      ['Rang', 'Nom', 'Prénom', 'Téléphone', 'Instagram', 'TikTok', 'Score Validé', 'Durée (ms)', 'Statut Vérification'],
      rowsToExport.map(f => [
        f.rang, f.nom, f.prenom, f.telephone, f.instagram, f.tiktok,
        f.score, f.duree_ms, f.statut_verification
      ])
    );
  };

  // Écran de connexion si non authentifié
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-raya-dark flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-raya-dark-card border border-raya-dark-border rounded-3xl p-6 shadow-2xl">
          <div className="text-center mb-6">
            <div className="inline-flex p-3 rounded-2xl bg-raya-red/10 border border-raya-red/30 mb-3">
              <Lock className="w-6 h-6 text-raya-red" />
            </div>
            <h1 className="text-xl font-black text-white">Back-Office Raya Nuts</h1>
            <p className="text-xs text-gray-400 mt-1">Espace réservé à l'équipe organisatrice</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {authError && (
              <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/40 text-red-200 text-xs">
                {authError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">Email Administrateur</label>
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="admin@raya-foods.com"
                className="w-full px-3 py-2.5 text-sm rounded-xl bg-raya-dark border border-raya-dark-border text-white focus:outline-none focus:border-raya-red"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">Mot de passe</label>
              <input
                type="password"
                required
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2.5 text-sm rounded-xl bg-raya-dark border border-raya-dark-border text-white focus:outline-none focus:border-raya-red"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl font-bold text-sm bg-raya-red hover:bg-raya-red-dark text-white shadow-lg shadow-raya-red/20 transition-all active:scale-[0.98]"
            >
              {loading ? 'Connexion en cours...' : 'Se Connecter'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Filtrage des participants
  const filteredParticipants = participants.filter(p => {
    const matchesSearch =
      p.nom.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.prenom.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.telephone.includes(searchQuery) ||
      p.instagram.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.tiktok.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'all' || p.statut_verification === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Calculs statistiques
  const totalInscriptions = participants.length;
  const totalParties = games.length;
  const partiesValidees = games.filter(g => g.statut === 'validee').length;
  const partiesRejetees = games.filter(g => g.statut === 'rejetee').length;
  const tauxReussite = totalParties > 0 ? Math.round((partiesValidees / totalParties) * 100) : 0;
  const topScore = games.reduce((max, g) => g.statut === 'validee' && g.score > max ? g.score : max, 0);

  // Classement cumulé ('all') ou par jour (24 h heure d'Alger)
  const todayKey = dayKey(new Date().toISOString());
  const dayOptions = Array.from(new Set([
    ...getContestDays(contestConfig.date_debut, contestConfig.date_fin),
    todayKey,
    ...games.map(g => dayKey(g.debut_at))
  ])).sort().reverse();
  const shownFinalists = selectedDay === 'all' ? finalists : buildDailyRanking(participants, games, selectedDay);
  const winnerOfSelectedDay = selectedDay === 'all' ? undefined : dailyWinners.find(w => w.jour === selectedDay);
  const winnerParticipant = winnerOfSelectedDay
    ? participants.find(p => p.id === winnerOfSelectedDay.participant_id)
    : undefined;

  return (
    <div className="min-h-screen bg-raya-dark text-raya-cream">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-raya-dark-card border-b border-raya-dark-border px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <span className="font-black text-lg text-white">Raya Nuts Admin</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-raya-red/20 border border-raya-red/40 text-raya-red-light font-bold">
              Foire 2026
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <a
              href="/"
              target="_blank"
              className="px-3 py-1.5 rounded-xl bg-raya-dark border border-raya-dark-border text-xs text-gray-300 hover:text-white flex items-center gap-1.5"
            >
              <span>Voir le Jeu</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              onClick={handleLogout}
              className="p-2 rounded-xl bg-raya-dark border border-raya-dark-border text-gray-400 hover:text-red-400 transition-colors"
              title="Déconnexion"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Notification Toast */}
      {actionMessage && (
        <div className="fixed bottom-4 right-4 z-50 px-4 py-3 rounded-2xl bg-emerald-600 text-white font-bold text-xs shadow-2xl animate-fade-in flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{actionMessage}</span>
        </div>
      )}

      {/* Contenu Principal */}
      <div className="max-w-6xl mx-auto p-4 space-y-6">
        {loadError && (
          <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/40 text-red-200 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Chargement incomplet des données</div>
              <div className="font-mono break-all">{loadError}</div>
              <button onClick={loadAdminData} className="mt-1 underline">Réessayer</button>
            </div>
          </div>
        )}

        {/* Navigation par Onglets */}
        <div className="flex flex-wrap gap-2 border-b border-raya-dark-border pb-3">
          {[
            { id: 'stats', label: 'Statistiques & KPIs', icon: BarChart3 },
            { id: 'finalists', label: 'Top 3 & Finalistes', icon: Trophy },
            { id: 'participants', label: 'Participants', icon: Users },
            { id: 'games', label: 'Audit Anti-Triche', icon: ShieldAlert },
            { id: 'config', label: 'Dates & Clôture', icon: Settings },
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  isActive
                    ? 'bg-raya-red text-white shadow-lg shadow-raya-red/25'
                    : 'bg-raya-dark-card hover:bg-neutral-800 text-gray-400'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* ============================================================ */}
        {/* ONGLET 1 : STATISTIQUES & KPIS */}
        {/* ============================================================ */}
        {activeTab === 'stats' && (
          <div className="space-y-6 animate-fade-in">
            {/* Grille de KPIs */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-raya-dark-card border border-raya-dark-border">
                <span className="text-[11px] font-semibold text-gray-400 block mb-1">Participants Uniques</span>
                <span className="text-2xl font-black text-white">{totalInscriptions}</span>
              </div>

              <div className="p-4 rounded-2xl bg-raya-dark-card border border-raya-dark-border">
                <span className="text-[11px] font-semibold text-gray-400 block mb-1">Total Parties Jouées</span>
                <span className="text-2xl font-black text-white">{totalParties}</span>
              </div>

              <div className="p-4 rounded-2xl bg-raya-dark-card border border-raya-dark-border">
                <span className="text-[11px] font-semibold text-gray-400 block mb-1">Taux de Victoire</span>
                <span className="text-2xl font-black text-emerald-400">{tauxReussite}%</span>
              </div>

              <div className="p-4 rounded-2xl bg-raya-dark-card border border-raya-dark-border">
                <span className="text-[11px] font-semibold text-gray-400 block mb-1">Record du Score</span>
                <span className="text-2xl font-black text-raya-gold">{topScore.toLocaleString()} pts</span>
              </div>
            </div>

            {/* Détails anti-triche */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-raya-dark-card border border-raya-dark-border space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-raya-red" />
                  Filtrage Anti-Triche Serveur
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between p-2 rounded-lg bg-neutral-900/60">
                    <span className="text-gray-400">Parties validées :</span>
                    <span className="font-bold text-emerald-400">{partiesValidees}</span>
                  </div>
                  <div className="flex justify-between p-2 rounded-lg bg-neutral-900/60">
                    <span className="text-gray-400">Tentatives de triche rejetées :</span>
                    <span className="font-bold text-red-400">{partiesRejetees}</span>
                  </div>
                  <div className="flex justify-between p-2 rounded-lg bg-neutral-900/60">
                    <span className="text-gray-400">Statut du concours :</span>
                    <span className={`font-bold uppercase ${contestConfig.statut === 'actif' ? 'text-emerald-400' : 'text-red-400'}`}>
                      {contestConfig.statut}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-raya-dark-card border border-raya-dark-border space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-raya-gold" />
                  Période du Concours (Foire 9 Jours)
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between p-2 rounded-lg bg-neutral-900/60">
                    <span className="text-gray-400">Date début :</span>
                    <span className="font-mono text-white">{new Date(contestConfig.date_debut).toLocaleDateString()}</span>
                  </div>
                  <div className="flex justify-between p-2 rounded-lg bg-neutral-900/60">
                    <span className="text-gray-400">Date clôture :</span>
                    <span className="font-mono text-white">{new Date(contestConfig.date_fin).toLocaleDateString()}</span>
                  </div>
                  <div className="flex justify-between p-2 rounded-lg bg-neutral-900/60">
                    <span className="text-gray-400">Limite quotidienne par joueur :</span>
                    <span className="font-bold text-white">{contestConfig.tentatives_max_par_jour} parties/jour</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* ONGLET 2 : WORKFLOW DES FINALISTES (TOP 3 & GAGNANT DU JOUR) */}
        {/* ============================================================ */}
        {activeTab === 'finalists' && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">Contrôle des Finalistes & Gagnant du Jour</h2>
                <p className="text-xs text-gray-400">
                  Classement général cumulé (5 meilleures parties/jour + bonus missions) ou classement sur 24 h (heure d'Alger). Vérifiez les abonnements avant validation.
                </p>
              </div>
              <button
                onClick={exportFinalists}
                className="px-3.5 py-2 rounded-xl bg-raya-dark-card border border-raya-dark-border hover:bg-neutral-800 text-xs font-bold text-raya-gold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="text-gray-400">Vue :</label>
              <select
                value={selectedDay}
                onChange={(e) => setSelectedDay(e.target.value)}
                className="px-3 py-2 rounded-xl bg-raya-dark-card border border-raya-dark-border text-white focus:outline-none"
              >
                <option value="all">Général cumulé (tous les jours)</option>
                {dayOptions.map(d => (
                  <option key={d} value={d}>{d === todayKey ? `${d} (aujourd'hui)` : d}</option>
                ))}
              </select>
              {winnerOfSelectedDay && (
                <span className="px-2.5 py-1 rounded-full bg-raya-gold/15 border border-raya-gold/40 text-raya-gold font-bold">
                  🏆 Gagnant : {winnerParticipant ? `${winnerParticipant.prenom} ${winnerParticipant.nom}` : winnerOfSelectedDay.participant_id}
                  {winnerOfSelectedDay.cadeau ? ` — ${winnerOfSelectedDay.cadeau}` : ''}
                </span>
              )}
            </div>

            <div className="bg-raya-dark-card border border-raya-dark-border rounded-2xl overflow-hidden divide-y divide-raya-dark-border">
              {shownFinalists.length === 0 ? (
                <div className="p-8 text-center text-gray-400 text-xs">
                  Aucun finaliste pour le moment.
                </div>
              ) : (
                shownFinalists.slice(0, 10).map((f) => {
                  const isTop3 = f.rang <= 3;
                  const instaUrl = `https://www.instagram.com/${f.instagram.replace('@', '')}/`;
                  const tiktokUrl = `https://www.tiktok.com/@${f.tiktok.replace('@', '')}`;

                  return (
                    <div
                      key={f.participant_id}
                      className={`p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                        isTop3 ? 'bg-gradient-to-r from-raya-gold/10 via-transparent to-transparent' : ''
                      }`}
                    >
                      <div className="flex items-start md:items-center space-x-3 min-w-0">
                        {/* Rang */}
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-xs shrink-0 ${
                          f.rang === 1 ? 'bg-yellow-400 text-black' :
                          f.rang === 2 ? 'bg-slate-300 text-black' :
                          f.rang === 3 ? 'bg-amber-600 text-white' :
                          'bg-neutral-800 text-gray-400'
                        }`}>
                          #{f.rang}
                        </div>

                        {/* Coordonnées */}
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-white text-sm">{f.prenom} {f.nom}</span>
                            {winnerOfSelectedDay?.participant_id === f.participant_id && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-raya-gold/20 text-raya-gold">🏆 Gagnant du jour</span>
                            )}
                            <span className="text-xs font-mono text-gray-400">{f.telephone}</span>
                          </div>

                          {/* Liens réseaux sociaux pour audit immédiat */}
                          <div className="flex items-center gap-3 mt-1 text-xs">
                            {f.instagram && (
                              <a
                                href={instaUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-pink-400 hover:underline flex items-center gap-1"
                              >
                                <span>{f.instagram}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}

                            {f.tiktok && (
                              <a
                                href={tiktokUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-gray-300 hover:underline flex items-center gap-1"
                              >
                                <span>{f.tiktok}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Score, Statut & Boutons d'Action */}
                      <div className="flex items-center space-x-3 self-end md:self-auto">
                        <div className="text-right">
                          <span className="text-sm font-black text-raya-gold block">{f.score.toLocaleString()} pts</span>
                          <span className="text-[10px] text-gray-400">{Math.round(f.duree_ms / 1000)}s</span>
                        </div>

                        {/* Statut Badge */}
                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase ${
                          f.statut_verification === 'verifie'
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : f.statut_verification === 'refuse'
                            ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                            : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                        }`}>
                          {f.statut_verification}
                        </span>

                        {/* Boutons validation */}
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleUpdateVerification(f.participant_id, 'verifie')}
                            title="Valider l'abonnement"
                            className="p-1.5 rounded-lg bg-emerald-600/30 hover:bg-emerald-600 text-emerald-300 hover:text-white transition-colors"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => handleUpdateVerification(f.participant_id, 'refuse')}
                            title="Refuser (non abonné)"
                            className="p-1.5 rounded-lg bg-red-600/30 hover:bg-red-600 text-red-300 hover:text-white transition-colors"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>

                          {selectedDay !== 'all' && (
                            <button
                              onClick={() => handleSetDailyWinner(f, selectedDay)}
                              disabled={f.statut_verification !== 'verifie'}
                              title={f.statut_verification === 'verifie' ? 'Désigner gagnant du jour' : 'Vérifiez d\'abord ses abonnements (✓)'}
                              className="p-1.5 rounded-lg bg-raya-gold/20 hover:bg-raya-gold text-raya-gold hover:text-black transition-colors disabled:opacity-30 disabled:pointer-events-none"
                            >
                              <Trophy className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* ONGLET 3 : PARTICIPANTS (CRM) */}
        {/* ============================================================ */}
        {activeTab === 'participants' && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Recherche par nom, téléphone, pseudo..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-raya-dark-card border border-raya-dark-border text-white focus:outline-none focus:border-raya-red"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                  className="px-3 py-2 text-xs rounded-xl bg-raya-dark-card border border-raya-dark-border text-white focus:outline-none"
                >
                  <option value="all">Tous les statuts</option>
                  <option value="en_attente">En attente</option>
                  <option value="verifie">Vérifiés</option>
                  <option value="refuse">Refusés</option>
                </select>

                <button
                  onClick={exportParticipants}
                  className="px-3 py-2 rounded-xl bg-raya-dark-card border border-raya-dark-border hover:bg-neutral-800 text-xs font-bold text-raya-gold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </div>
            </div>

            <div className="bg-raya-dark-card border border-raya-dark-border rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-300">
                <thead className="bg-neutral-900/60 uppercase text-[10px] text-gray-400 font-bold border-b border-raya-dark-border">
                  <tr>
                    <th className="p-3">Participant</th>
                    <th className="p-3">Téléphone</th>
                    <th className="p-3">Instagram</th>
                    <th className="p-3">TikTok</th>
                    <th className="p-3">Statut</th>
                    <th className="p-3">Date</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-raya-dark-border/50">
                  {filteredParticipants.map(p => (
                    <tr key={p.id} className="hover:bg-neutral-800/30">
                      <td className="p-3 font-bold text-white">{p.prenom} {p.nom}</td>
                      <td className="p-3 font-mono">{p.telephone}</td>
                      <td className="p-3 text-pink-400">{p.instagram || '—'}</td>
                      <td className="p-3">{p.tiktok || '—'}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          p.statut_verification === 'verifie' ? 'bg-emerald-500/20 text-emerald-400' :
                          p.statut_verification === 'refuse' ? 'bg-red-500/20 text-red-400' :
                          'bg-amber-500/20 text-amber-400'
                        }`}>
                          {p.statut_verification}
                        </span>
                      </td>
                      <td className="p-3 text-gray-500">{new Date(p.created_at).toLocaleDateString()}</td>
                      <td className="p-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleUpdateVerification(p.id, 'verifie')}
                            disabled={p.statut_verification === 'verifie'}
                            title="Valider l'abonnement"
                            className="p-1.5 rounded-lg bg-emerald-600/30 hover:bg-emerald-600 text-emerald-300 hover:text-white transition-colors disabled:opacity-30 disabled:pointer-events-none"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleUpdateVerification(p.id, 'refuse')}
                            disabled={p.statut_verification === 'refuse'}
                            title="Refuser (non abonné)"
                            className="p-1.5 rounded-lg bg-red-600/30 hover:bg-red-600 text-red-300 hover:text-white transition-colors disabled:opacity-30 disabled:pointer-events-none"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                          {p.statut_verification !== 'en_attente' && (
                            <button
                              onClick={() => handleUpdateVerification(p.id, 'en_attente')}
                              title="Remettre en attente"
                              className="p-1.5 rounded-lg bg-amber-600/30 hover:bg-amber-600 text-amber-300 hover:text-white transition-colors"
                            >
                              <Clock className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredParticipants.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-gray-500">Aucun participant à afficher.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* ONGLET 4 : PARTIES & AUDIT ANTI-TRICHE */}
        {/* ============================================================ */}
        {activeTab === 'games' && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">Journal des Parties & Rejeu</h2>
                <p className="text-xs text-gray-400">Historique complet des parties validées ou rejetées par le moteur anti-triche.</p>
              </div>
              <button
                onClick={exportGames}
                className="px-3.5 py-2 rounded-xl bg-raya-dark-card border border-raya-dark-border hover:bg-neutral-800 text-xs font-bold text-raya-gold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>

            <div className="bg-raya-dark-card border border-raya-dark-border rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-300">
                <thead className="bg-neutral-900/60 uppercase text-[10px] text-gray-400 font-bold border-b border-raya-dark-border">
                  <tr>
                    <th className="p-3">Joueur</th>
                    <th className="p-3">Score</th>
                    <th className="p-3">Durée</th>
                    <th className="p-3">Statut</th>
                    <th className="p-3">Motif / Détails</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-raya-dark-border/50">
                  {games.map(g => (
                    <tr key={g.id} className="hover:bg-neutral-800/30">
                      <td className="p-3 font-semibold text-white">
                        <div>{g.participant_name || 'Anonyme'}</div>
                        <div className="text-[10px] font-mono text-gray-500">{g.participant_phone}</div>
                      </td>
                      <td className="p-3 font-bold text-raya-gold">{g.score.toLocaleString()} pts</td>
                      <td className="p-3 font-mono">{Math.round(g.duree_ms / 1000)}s</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          g.statut === 'validee' ? 'bg-emerald-500/20 text-emerald-400' :
                          g.statut === 'rejetee' ? 'bg-red-500/20 text-red-400' :
                          'bg-neutral-700 text-gray-300'
                        }`}>
                          {g.statut}
                        </span>
                      </td>
                      <td className="p-3 text-gray-400">{g.motif_rejet || '—'}</td>
                      <td className="p-3 text-right">
                        {g.statut === 'validee' && (
                          <button
                            onClick={() => handleInvalidateGame(g.id)}
                            className="px-2 py-1 rounded bg-red-950 hover:bg-red-900 text-red-300 text-[10px] font-bold"
                          >
                            Invalider
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* ONGLET 5 : CONFIGURATION DU CONCOURS & CLÔTURE */}
        {/* ============================================================ */}
        {activeTab === 'config' && (
          <div className="space-y-6 max-w-xl animate-fade-in">
            <div className="p-5 rounded-2xl bg-raya-dark-card border border-raya-dark-border space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Settings className="w-4 h-4 text-raya-gold" />
                Paramètres du Concours
              </h3>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-gray-300 mb-1">Date et heure de début</label>
                  <input
                    type="datetime-local"
                    value={toLocalInputValue(contestConfig.date_debut)}
                    onChange={(e) => setContestConfig({ ...contestConfig, date_debut: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-raya-dark border border-raya-dark-border text-white"
                  />
                </div>

                <div>
                  <label className="block text-gray-300 mb-1">Date et heure de fin</label>
                  <input
                    type="datetime-local"
                    value={toLocalInputValue(contestConfig.date_fin)}
                    onChange={(e) => setContestConfig({ ...contestConfig, date_fin: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-raya-dark border border-raya-dark-border text-white"
                  />
                </div>

                <div>
                  <label className="block text-gray-300 mb-1">Nombre maximum de parties par jour par joueur</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={contestConfig.tentatives_max_par_jour}
                    onChange={(e) => setContestConfig({ ...contestConfig, tentatives_max_par_jour: parseInt(e.target.value) || 5 })}
                    className="w-full px-3 py-2 rounded-xl bg-raya-dark border border-raya-dark-border text-white"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleSaveConfig}
                  disabled={savingConfig}
                  className="w-full py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-50"
                >
                  {savingConfig ? 'Enregistrement...' : 'Enregistrer les paramètres'}
                </button>
              </div>
            </div>

            {/* Zone de Clôture Officielle */}
            <div className="p-5 rounded-2xl bg-gradient-to-r from-red-950/40 to-neutral-900 border border-red-600/40 space-y-3">
              <div className="flex items-center space-x-2 text-raya-red-light font-bold text-sm">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>Clôture Officielle du Concours</span>
              </div>
              <p className="text-xs text-gray-300">
                Cette action fige définitivement le classement, enregistre les 3 gagnants officiels vérifiés dans la base et désactive les nouvelles soumissions.
              </p>

              <button
                onClick={handleCloseContest}
                className="w-full py-3.5 rounded-xl font-bold text-xs bg-raya-red hover:bg-raya-red-dark text-white shadow-xl shadow-raya-red/20 transition-all active:scale-[0.98]"
              >
                Clôturer le Concours et Déclarer les 3 Gagnants
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
