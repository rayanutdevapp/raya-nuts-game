// Edge Function: submit-game
// Reçoit les coups, rejoue la partie sur le serveur, recalcule le score officiel et valide ou rejette

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { corsHeaders } from '../_shared/cors.ts';
import { replayAndValidate } from '../_shared/replay_engine.ts';

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Supabase environment variables not configured.');
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body = await req.json().catch(() => ({}));
    const { partie_id, moves = [], duration_ms } = body;

    if (!partie_id) {
      return new Response(
        JSON.stringify({ error: 'partie_id obligatoire' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 1. Récupérer la partie enregistrée
    const { data: partie, error: fetchError } = await supabase
      .from('parties')
      .select('*')
      .eq('id', partie_id)
      .single();

    if (fetchError || !partie) {
      return new Response(
        JSON.stringify({ error: 'Partie introuvable' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 2. Protection contre l'attaque par rejeu (Replay Attack)
    if (partie.statut !== 'en_cours') {
      return new Response(
        JSON.stringify({
          error: `Cette partie a déjà été traitée (statut: ${partie.statut}).`,
          statut: partie.statut
        }),
        { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 3. Calcul de la durée serveur réelle
    const now = new Date();
    const serverDebutAt = new Date(partie.debut_at).getTime();
    const serverDurationMs = now.getTime() - serverDebutAt;

    // Durée retenue : la durée effective observée par le serveur
    const effectiveDurationMs = Math.max(duration_ms || 0, serverDurationMs);

    // 4. Rejeu complet et validation anti-triche
    const validation = replayAndValidate(
      partie.graine,
      partie.niveau,
      moves,
      effectiveDurationMs
    );

    let updatedStatut: 'validee' | 'rejetee' = 'rejetee';
    let finalScore = 0;
    let rejectionReason: string | null = null;

    if (validation.valid) {
      updatedStatut = 'validee';
      finalScore = validation.score;
    } else {
      updatedStatut = 'rejetee';
      rejectionReason = validation.reason || 'Validation échouée';
    }

    // 5. Mise à jour atomique de la table parties
    const { error: updateError } = await supabase
      .from('parties')
      .update({
        statut: updatedStatut,
        score: finalScore,
        duree_ms: effectiveDurationMs,
        fin_at: now.toISOString(),
        coups: moves,
        motif_rejet: rejectionReason
      })
      .eq('id', partie_id);

    if (updateError) {
      throw new Error(`Erreur enregistrement score: ${updateError.message}`);
    }

    // 6. Si validé, récupérer le rang du participant
    let userRank = null;
    if (updatedStatut === 'validee') {
      const { data: rankData } = await supabase
        .rpc('get_participant_rank', { p_participant_id: partie.participant_id });
      if (rankData && rankData.length > 0) {
        userRank = rankData[0].rang;
      }
    }

    return new Response(
      JSON.stringify({
        partie_id,
        statut: updatedStatut,
        score: finalScore,
        duree_ms: effectiveDurationMs,
        rang: userRank,
        motif_rejet: rejectionReason
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Erreur interne du serveur';
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
