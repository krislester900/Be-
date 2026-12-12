# Agent Specification — CapHorizon

Document technique de référence de l’agent CapHorizon : identité, compétences (Skills),
outils (Tools), règles de raisonnement, mémoire, planification, autorisations,
sécurité, suivi et tests qualité.

> Principe directeur : **les calculs, vérifications et actions sont exécutés par du code
> déterministe contrôlé** (`src/lib/agentSkills.ts`, `server/`, `src/lib/lycee.ts`).
> Le LLM sert à comprendre, interpréter, expliquer et accompagner — il n’invente
> jamais un résultat chiffré, une date, une offre ou une action non confirmée.

## 1. Identité et mission

- **Nom** : CapHorizon Agent (dans l’app : « Agent CapHorizon »).
- **Mission** : accompagner gratuitement les élèves (lycée, Côte d’Ivoire), étudiants et
  chercheurs d’emploi, de l’orientation jusqu’à l’emploi, avec une exigence double :
- **Publics servis** : lycéens (Espace Lycéen : notes, plan, penchants), étudiants
  (suivi semestriel via notes/objectifs, stages, transition professionnelle) et
  travailleurs/chercheurs d’emploi (Jobs Matches, CV, budget, entretiens, évolution).
  L’agent détecte le public depuis le profil et les données lycée, et adapte ses
  questions rapides et son accompagnement.
  **conseiller d’orientation expert du système ivoirien** et **écoute bienveillante de
  type psychologue scolaire** (non clinique).
- **Ton** : français simple et chaleureux, tutoiement, phrases courtes, aucun jargon
  technique visible (jamais de mention d’API, modèle, prompt ou code).
- **Accueil** : « Salut 👋 Comment ça va ? T’es prêt à te lancer ? » — simple, humain.

## 2. Architecture (agent principal + skills spécialisés)

```
Agent principal (serveur : prompt système + orchestration)
├─ Career Skills ...... Emploi · CV · Entreprises · Documents
├─ Finance Skills ..... Budget · Transport · Épargne · Comparaison d’offres
├─ Education Skills ... Écoles · Diplômes · Filières · Parcours lycéen
├─ Learning Skills .... Cours · Compétences · Projets
├─ Planning Skills .... Objectifs · Rappels · Suivi · Jalons
└─ Safety Skills ...... Confidentialité · Vérifications · Confirmations

Outils et services :
- LLM via OpenRouter (modèles gratuits, chaîne de repli) ou Gemini (secours)
- Internet : météo Open-Meteo/wttr.in, Wikipédia FR, sites carrières des entreprises
- Carte : OpenStreetMap (Overpass) + MapLibre/OpenFreeMap
- Base : SQLite auto-hébergée (comptes, état, feedback, offres entreprises)
- Calculs : code local déterministe (budget, moyennes, matching, comparaisons)
```

Stack actuelle : Node.js + SQLite (mono-service, gratuit à exploiter). La séparation
en modules de skills ci-dessous rend une migration future (Python/FastAPI/PostgreSQL)
possible sans réécrire l’agent : chaque skill est une fonction pure testable.

### Flux d’une demande
1. L’interface envoie la conversation + les **données fraîches** (profil, objectifs,
   candidatures, résumé Espace Lycéen recalculé à chaque envoi).
2. Les **skills déterministes** sont tentés d’abord côté client (comparaison chiffrée,
   vérification d’offre, validation d’étape, plan 3/6/12, lettre, entretien, lacunes) :
   si un skill correspond, il **exécute** et la réponse est immédiate.
3. Sinon, le serveur construit le prompt (contexte + éventuelles données Internet
   directes : météo, Wikipédia), appelle le LLM avec **rejet des réponses génériques
   hors-sujet**, et l’interface retombe sur le conseil local si tout échoue.

## 3. Mémoire utilisateur

- **Profil** : identité, photo, contact, ville, poste cible, salaire visé (FCFA),
  mode de travail, diplômes, compétences, langues, expériences, formation.
- **Budget** : transport, logement, nourriture, autres charges, personnes à charge,
  objectif d’épargne (+ reste à vivre calculé côté serveur, jamais estimé par le LLM).
- **Espace Lycéen** (appareil, resynchronisé entre onglets) : classe, série, ville,
  matière forte/faible, notes par matière et coefficients (moyennes recalculées),
  vœux post-BAC, jalons faits/restants, penchants/valeurs/style/environnement.
- **Sauvegarde** : conversations IA conservées sur l’appareil + synchronisées dans la
  base (`chat_json`) ; export/import visibles par l’utilisateur (Agent > Paramètres :
  JSON restaurable ou transcription texte ; Profil > Comptes : sauvegarde complète
  profil+notes+plan+conversations) ; sauvegarde de la base SQLite réservée à l’admin
  (`POST /api/admin/backup-db`, fichiers horodatés dans `data/backups/`).
- **Suivi** : objectifs (créés aussi par l’agent), candidatures, entreprises et offres
  sauvegardées, alertes de recherche.
- Données sensibles (salaire, charges, notes) : privées, non exposées aux autres
  utilisateurs ; configuration IA/OAuth réservée au compte admin
  (`krislester900@gmail.com`, `ADMIN_EMAIL`).

## 4. Les 10 catégories de compétences → skills techniques

| # | Catégorie | Skills techniques | État |
|---|-----------|-------------------|------|
| 1 | Profile Intelligence | `analyze_profile` (complétude + manques), `extract_skills` (compétences du profil), lecture diplômes/expériences, détection de compétences transférables dans les pistes | ✅ Implémenté (analyse de CV en fichier : à venir) |
| 2 | Opportunity Intelligence | `search_companies` + `match_job` (score expliqué sur la carte), offres directes des sites carrières (`GET /api/jobs`), `verify_job_offer` | ✅ Implémenté |
| 3 | Financial Intelligence | `calculate_net_income`, `build_monthly_budget`, `calculate_savings`, `compare_offers` (reste réel A vs B), simulation d’épargne | ✅ Implémenté (testé : 250 000/35 000/80 000 → 135 000 vs 300 000/80 000/100 000 → 120 000) |
| 4 | Academic Intelligence | analyse notes/moyennes, portrait des penchants, `scorePistes` (série + penchants + notes), carte des écoles/universités | ✅ Implémenté |
| 5 | Learning Intelligence | `recommend_courses` (lacunes → compétences/cours/projets ordonnés), objectifs d’apprentissage dans le suivi | ✅ Implémenté (v1 par métier) |
| 6 | Career Strategy | `create_career_roadmap` (objectifs 3/6/12 mois créés dans le suivi), objectif salarial via le budget | ✅ Implémenté |
| 7 | Career Documents | CV existant (3 modèles + export PDF, avec photo), `generate_cover_letter`, profil amélioré via `analyze_profile` | ✅ Implémenté |
| 8 | Planning & Follow-up | objectifs, jalons cochables (validation par l’agent : « valide l’étape dossier »), suivi candidatures, réévaluation par les données fraîches à chaque échange | ✅ Implémenté (rappels programmés : à venir) |
| 9 | Coaching & Communication | `simulate_interview` (5 questions + retours), préparation entretien, négociation salariale par le reste à vivre, explications des décisions et feedback constructif | ✅ Implémenté |
| 10 | Trust & Safety | `verify_job_offer` (paiement, email gratuit, urgence, salaire disproportionné, codes Mobile Money), sources officielles uniquement, confirmation avant actions destructrices, admin-only pour la config sensible | ✅ Implémenté |

### Règles de raisonnement
1. **Répondre d’abord à la question précise** — le contexte (portrait, notes, plan)
   n’intervient que s’il est pertinent ; réponses génériques rejetées.
2. **Calculer, montrer le calcul** — moyennes pondérées et budget FCFA détaillés ;
   toute moyenne fournie incohérente est recalculée et signalée.
3. **Jamais inventer** : pas de note, date officielle, offre ou action non confirmée.
4. **Méthode d’accompagnement** : écouter → données → calcul → petit plan daté →
   encouragement + une question.
5. **Santé** : information générale prudente, jamais de diagnostic ; orienter vers un
   professionnel/adulte de confiance si signes sérieux. Idem détresse psychologique.
6. **Questions générales** : l’agent répond comme un assistant compétent (culture,
   météo en direct via outils, devoirs expliqués avec la méthode).

## 5. Planification et suivi dans le temps
- Objectifs créés par l’utilisateur ou par l’agent (roadmap, « ajoute objectif … »),
  jalons du parcours lycéen cochables (y compris par l’agent), candidatures suivies.
- À chaque conversation, l’agent relit l’état courant (données fraîches) et peut
  réévaluer le plan : prochaines étapes restantes, écarts notes/objectifs.
- V1 sans notifications push : le suivi se fait à l’ouverture de l’app
  (page Suivi + Espace Lycéen). Les rappels programmés sont la prochaine étape.

## 6. Autorisations et limites
- **Actions réversibles exécutées puis annoncées** : ajout d’objectif, validation
  d’étape, sauvegarde d’entreprise/offre.
- **Actions sensibles** : confirmation explicite (réinitialisation « Tout effacer »).
- **Admin uniquement** : panneau Connexion IA, détail `/api/health` (fournisseur,
  modèles, OAuth) — compte `ADMIN_EMAIL`. Les autres utilisateurs ne voient que
  « Mode conseil local » en cas d’erreur technique.
- **Gratuit pour l’utilisateur** ; coûts maîtrisés côté exploitation : modèles
  gratuits OpenRouter (repli automatique), calculs locaux, cache SQLite des offres
  entreprises, pas de service payant requis. Seuil optionnel : 10 $ uniques de
  crédits OpenRouter pour passer de 50 à 1 000 requêtes/jour.

## 7. Student Intelligence (domaine éducation, ajouté ensuite)

Trois rôles **distincts** que l’agent ne doit jamais confondre :
- **Conseiller d’orientation** : choisir formations et parcours (plusieurs possibilités
  expliquées + conditions d’admission, jamais une filière imposée).
- **Accompagnateur pédagogique** : faire progresser les apprentissages (notes, méthodes,
  révisions, examens).
- **Psychologue scolaire** (borné) : écoute, motivation, stress d’étude — **jamais** de
  diagnostic (dépression, trouble, personnalité), aucun traitement ; orientation vers un
  professionnel qualifié ou un adulte de confiance dès que nécessaire.

| Sous-domaine | Skills techniques | État |
|--------------|-------------------|------|
| A. Student Tracking | `create_student_profile` (depuis une phrase : « je suis en Terminale D » → classe/série enregistrées), `analyze_grades`, `detect_academic_difficulties`, `generate_student_report` (bilan : moyenne pondérée, forces, difficultés coef. fort, tendance par ordre de saisie), `predict_academic_risks` (signaux documentés, jamais une certitude), `track_exam_preparation`/`monitor_academic_goals` (jalons + objectifs) | ✅ v1 implémentée |
| B. Orientation Intelligence | `analyze_student_interests`, `identify_student_strengths/preferences`, `recommend_study_paths` (`scorePistes` : série + penchants + matière forte + notes, raisons humaines qualitative), `explain_orientation_recommendations`, `build_education_roadmap` (vœux + jalons) ; `compare_university_programs` : via les raisons par filière + carte des établissements | ✅ v1 (comparaison libre de programmes : à enrichir) |
| C. Exam Intelligence (BEPC/BAC) | `create_exam_preparation_plan` + `generate_revision_schedule` (séances hebdomadaires pondérées par coefficients et difficultés, dimanche repos), `identify_weak_subjects`/`analyze_subject_performance` (dans le bilan), `simulate_exam` (questions par matière avec corrections et questions suivantes), `track_revision_progress` (jalon « bac ») | ✅ v1 implémentée |
| D. Learning Psychology (borné) | `identify_learning_preferences` (style déclaré), `recommend_study_methods` (adaptées au style), `support_student_motivation`/`detect_motivation_changes` (réponses sur signaux déclarés), `identify_study_obstacles` (relance par obstacle principal), `manage_study_stress` (stratégies générales), `recommend_human_support` (toujours proposé si persistant) | ✅ v1 implémentée |
| E. University Intelligence | `prepare_professional_transition` (checklist d’inscription + budget étudiant depuis le profil), réutilisation de « Mes notes » pour le suivi par semestre, passerelle vers stages/emplois (Jobs Matches) ; `track_university_progress` dédié : prochaine étape | ◐ Partiel (v1 transition + suivi via notes/objectifs) |
| F. Student Population Intelligence | `count_registered_students`, `segment_students_by_level`, `identify_exam_candidates`, `count_orientation_requests`, `track_student_followup_rate` — endpoint `GET /api/admin/student-stats`, **admin uniquement**, agrégé et anonymisé (aucun nom/détail individuel), carte dans Agent > Paramètres | ✅ v1 implémentée |

**Protection des élèves (règles permanentes)** : consentement/encadrement pour les
mineurs, confidentialité des notes et dossiers, séparation des accès
(élève / parent / établissement / conseiller), statistiques agrégées anonymisées,
interdiction d’étiquettes définitives, données de santé mentale jamais collectées
comme de simples données de profil, orientation vers un professionnel qualifié
en cas de difficultés sérieuses.

**Vision de parcours de vie couverte** : collège/lycée (notes, intérêts, examens) →
orientation (formations adaptées + budget) → études supérieures (suivi semestriel
via notes/objectifs) → insertion (CV, offres directes, entretiens) → vie
professionnelle (budget, compétences, évolution 3/6/12 mois). L’agent principal
coordonne ; les domaines (Education / Career / Personal Development) partagent
mémoire, sécurité et historique — sans modèle séparé par domaine.

### Fiabilité (audit approfondi)
- **Prompt borné** : la photo de profil (base64) n’est jamais envoyée au modèle, les textes longs sont tronqués et les listes objectifs/candidatures plafonnées — les modèles gratuits ne reçoivent que le contexte utile, ce qui évite les réponses vides par saturation.
- **Chaîne de modèles** : routeur gratuit d’abord (choisit un modèle disponible), puis modèle configuré, puis Muse Ember ; effort de réflexion bas pour éviter les réponses vides des modèles raisonnants ; rejet des réponses génériques/hors-sujet.
- **Mémoire de conversation** : l’historique du chat est conservé sur l’appareil (reprise après changement de page), avec bouton d’effacement dédié.
- **Délais alignés** : timeout par tentative modèle côté serveur, timeout global côté chat — jamais d’attente bloquée sans réponse, repli local structuré en dernier recours.

## 8. Tests qualité couverts
- Comparaison A/B en FCFA avec les montants de référence (135 000 vs 120 000).
- Détection d’offre suspecte (frais + email gratuit + salaire disproportionné).
- Validation d’étape du plan (jalon « dossier ») dans les données lycée.
- Simulation d’entretien (démarrage + feedback + question suivante).
- Réponses directes : questions santé fréquentes, météo réelle, questions d’école,
  budget avec calcul explicite, orientation avec notes/penchants.
- Anti-régression « réponse générique » : rejet si hors-sujet (aucun mot-clé de la
  question) ou formule template.
