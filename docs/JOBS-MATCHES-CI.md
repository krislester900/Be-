# Jobs Matches Côte d’Ivoire — le service CapHorizon (v1)

Inspiration : la page « Jobs Matches » de Welcome to the Jungle — moins d’offres,
mais triées selon le profil, les préférences et l’entreprise recherchée.
CapHorizon adapte ce principe **aux Ivoiriens**, puis étendra à d’autres pays.

## Ce que promet le service (version CI)

1. **Ton résumé de match** : poste cible, ville/commune, contrat, mode de travail,
   secteur, salaire visé en FCFA + complétude du profil (un profil complet =
   des matches plus justes).
2. **Préférences modifiables** : contrat (CDI, CDD, Stage, Alternance, Freelance,
   Intérim), mode (sur site / hybride / télétravail), secteur ivoirien
   (banque-finance, télécoms-tech, BTP, énergie, agro-industrie, mines,
   logistique-portuaire, commerce, santé, éducation, industrie, ONG-services),
   ville souhaitée.
3. **Matches classés, pas masqués** : les entreprises réelles autour de toi
   (OpenStreetMap, Abidjan et grandes villes) sont triées par un score
   transparent (poste/secteur 40 + proximité 25 + zone 15 + joignable 10 +
   type de lieu 10), avec l’**explication** « Pourquoi ce match ? ».
4. **Fiche entreprise** : adresse, téléphone, site (infos publiques OSM),
   itinéraire Google Maps, ajout au suivi, sauvegarde, partage WhatsApp.
5. **Offres réelles ivoiriennes** : boutons vers Emploi.ci, LinkedIn Jobs (CI)
   et Google avec tes critères déjà remplis. Aucune offre n’est inventée.
6. **Alertes de recherche CI** sauvegardées sur l’appareil, relançables en 1 clic.
7. **Salaire réel en FCFA** : transport (SOTRA, woro-woro, taxi), logement,
   nourriture, épargne → reste à vivre.

## Règles de données

- Aucune fausse offre, aucun faux salaire : zone par défaut Abidjan, devise FCFA.
- Le score ne garantit ni une offre ouverte ni une réponse ; il aide à prioriser.
- Les préférences (contrat/secteur/mode) classent les fiches et construisent
  les liens d’offres externes ; elles ne filtrent pas les entreprises OSM.

## Étendre plus tard à un autre pays

Tout le spécifique CI est dans `src/lib/ci.ts` (villes, secteurs, contrats,
devise, liens) et dans `sourceForCountry` côté serveur (`server.mjs`).
Ajouter un pays = créer un « pack pays » équivalent (ex. `sn.ts`) et un
sélecteur de pays en tête de page, sans toucher au moteur de matching.
