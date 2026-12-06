-- Les pseudos sociaux sont facultatifs dans le formulaire d'inscription.
-- Cette ancienne contrainte bloquait les inscriptions sans pseudo.
ALTER TABLE public.participants
DROP CONSTRAINT IF EXISTS chk_au_moins_un_reseau;
