// Edge Function: start-game
// Crée une partie sécurisée, génère la graine serveur et enregistre l'heure de début

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { corsHeaders } from '../_shared/cors.ts';

serve(async (req: Request) => {
  // Gestion CORS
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
    const { participant_id, level = 1 } = body;

    if (!participant_id) {
      return new Response(
        JSON.stringify({ error: 'participant_id obligatoire' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 1. Vérification de l'état du concours
    const { data: config, error: configError } = await supabase
      .from('concours_config')
      .select('*')
      .eq('id', 1)
      .single();

    if (configError || !config) {
      throw new Error('Configuration du concours introuvable.');
    }

    const now = new Date();
    const dateDebut = new Date(config.date_debut);
    const dateFin = new Date(config.date_fin);

    if (config.statut !== 'actif' || now < dateDebut || now > dateFin) {
      return new Response(
        JSON.stringify({
          error: 'Le concours est actuellement clos ou hors période de validité.',
          code: 'CONTEST_CLOSED'
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 2. Vérification de la limite de tentatives quotidiennes
    const { data: attemptsCount, error: attemptsError } = await supabase
      .rpc('get_daily_attempt_count', { p_participant_id: participant_id });

    if (!attemptsError && typeof attemptsCount === 'number') {
      const maxAttempts = config.tentatives_max_par_jour || 5;
      if (attemptsCount >= maxAttempts) {
        return new Response(
          JSON.stringify({
            error: `Limite quotidienne de ${maxAttempts} parties atteinte pour aujourd'hui.`,
            code: 'DAILY_LIMIT_REACHED'
          }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // 3. Génération cryptographique de la graine côté serveur
    const seed = `raya_${crypto.randomUUID()}_lvl${level}`;

    // 4. Enregistrement de la nouvelle partie avec statut 'en_cours'
    const { data: partie, error: insertError } = await supabase
      .from('parties')
      .insert({
        participant_id,
        graine: seed,
        niveau: level,
        debut_at: new Date().toISOString(),
        statut: 'en_cours',
        score: 0,
        duree_ms: 0,
        coups: []
      })
      .select('id, graine, niveau, debut_at')
      .single();

    if (insertError || !partie) {
      throw new Error(`Erreur création partie: ${insertError?.message}`);
    }

    return new Response(
      JSON.stringify({
        partie_id: partie.id,
        graine: partie.graine,
        niveau: partie.niveau,
        debut_at: partie.debut_at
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
