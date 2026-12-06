import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);

  try {
    const { partie_id } = await req.json();
    if (typeof partie_id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(partie_id)) {
      return json({ error: 'Partie invalide.' }, 400);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceKey) return json({ error: 'Service indisponible.' }, 500);

    const supabase = createClient(supabaseUrl, serviceKey);
    const { data: partie, error: partieError } = await supabase
      .from('parties')
      .select('id, participant_id, statut, fin_at')
      .eq('id', partie_id)
      .maybeSingle();

    if (partieError || !partie || partie.statut !== 'validee' || !partie.fin_at) {
      return json({ error: 'Partie validée introuvable.' }, 400);
    }
    if (Date.now() - new Date(partie.fin_at).getTime() > 30 * 60 * 1000) {
      return json({ error: 'Le délai pour réclamer ce bonus est dépassé.' }, 400);
    }

    const { error: insertError } = await supabase
      .from('youtube_bonus_claims')
      .insert({ participant_id: partie.participant_id, partie_id: partie.id });

    if (insertError?.code === '23505') return json({ awarded: false, already_claimed: true });
    if (insertError) {
      console.error('Erreur attribution bonus YouTube:', insertError.message);
      return json({ error: 'Impossible d’enregistrer le bonus.' }, 500);
    }

    return json({ awarded: true, points: 150 });
  } catch (error) {
    console.error('Erreur bonus YouTube:', error);
    return json({ error: 'Requête invalide.' }, 400);
  }
});
