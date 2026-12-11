import { useMemo, useState } from 'react';
import type { Profile, Goal, Application } from '../lib/types';
import { uid } from '../lib/storage';

type Msg = { id: string; role: 'user' | 'agent'; text: string };

function fmtFCFA(n: number) { return `${Math.round(n).toLocaleString('fr-FR')} FCFA`; }

function buildReply(input: string, profile: Profile, goals: Goal[], applications: Application[]): string {
  const q = input.toLowerCase();
  const name = profile.firstName || 'toi';
  const salary = profile.targetSalary || 0;
  const transport = profile.transportMonthly || 0;
  const charges = (profile.housingMonthly||0) + (profile.foodMonthly||0) + (profile.otherMonthly||0);
  const afterTransport = salary - transport;
  const afterCharges = afterTransport - charges;
  const afterSavings = afterCharges - (profile.savingsGoal||0);

  if (q.match(/budget|salaire|épargne|epargne|charge|transport|reste/)) {
    const viable = afterSavings >= 0;
    return [
      `Voici ton estimation (avec les infos de ton profil) :`,
      `• Salaire visé : ${fmtFCFA(salary)}/mois`,
      `• Transport : -${fmtFCFA(transport)} → reste ${fmtFCFA(afterTransport)}`,
      `• Charges (logement/nourriture/autres) : -${fmtFCFA(charges)} → reste après charges ${fmtFCFA(afterCharges)}`,
      `• Objectif épargne : -${fmtFCFA(profile.savingsGoal||0)} → reste pour vivre ${fmtFCFA(afterSavings)}`,
      '',
      viable
        ? `✅ C’est tenable : tu peux épargner ${fmtFCFA(profile.savingsGoal||0)}/mois.`
        : `⚠️ C’est juste : il manque ${fmtFCFA(Math.abs(afterSavings))}/mois pour tenir ton objectif.`,
      !viable ? `Pistes concrètes : viser ${fmtFCFA(salary + Math.abs(afterSavings))} net, réduire le transport (poste plus proche/télétravail), ou revoir l’objectif d’épargne.` : `Piste : si tu veux augmenter ta marge, vise un salaire au-dessus de ${fmtFCFA(salary + 100)} ou réduis le transport.`,
      '',
      `Tu veux que j’ajoute un objectif “Budget” dans ton suivi ? (écris : "ajoute objectif budget")`
    ].join('\n');
  }

  if (q.match(/orient|filière|filiere|école|ecole|universit|métier|metier|bac|étude|etude/)) {
    const interests = profile.interests || 'tes centres d’intérêt';
    const qualities = profile.qualities || 'tes qualités';
    return [
      `Pour ton orientation (${profile.diploma || 'ton niveau'}), je me base sur toi, pas seulement sur les notes :`,
      `• Ce que tu aimes : ${interests}`,
      `• Tes atouts : ${qualities}`,
      `• Direction visée : ${profile.targetRole || 'à préciser'}`,
      '',
      `Pistes qui te correspondent souvent :`,
      `1) BUT/Informatique ou développement web — si tu aimes créer et résoudre des problèmes (débouchés concrets, alternance possible).`,
      `2) Licence + master (info/numérique) — si tu veux une base solide et garder des portes ouvertes.`,
      `3) MMI / design numérique — si tu aimes mêler création, web et communication.`,
      '',
      `Prochaine étape : va sur “Orientation & Écoles” pour voir les pistes notées et les écoles autour de ${profile.city || 'ta ville'}.`,
      `Tu peux aussi me dire : "j'aime …" et "je suis fort en …" pour que j’affine.`
    ].join('\n');
  }

  if (q.match(/cv|curriculum|lettre|candidature|postuler/)) {
    const missing: string[] = [];
    if (!profile.email) missing.push('email');
    if (!profile.phone) missing.push('téléphone');
    if (!profile.about) missing.push('résumé/accroche');
    if ((profile.skills||[]).length < 3) missing.push('au moins 3 compétences');
    if ((profile.experiences||[]).length === 0) missing.push('une expérience (stage/projet/job)');
    return [
      `Conseils CV pour ${name} :`,
      `• Titre clair : “${profile.targetRole || 'Poste recherché'}” (adapte-le à chaque offre).`,
      `• Accroche : 2-3 lignes sur ta valeur et ton objectif.`,
      `• Compétences : mets en avant celles demandées dans l’offre (ex. ${profile.skills.slice(0,4).join(', ') || 'React, HTML/CSS, JS'}).`,
      `• Expériences : action + résultat (“J’ai intégré…” / “J’ai corrigé…”).`,
      '',
      missing.length ? `À compléter dans ton profil/CV : ${missing.join(', ')}.` : `Ton profil est déjà bien rempli — tu peux exporter ton CV en PDF depuis l’onglet “CV & Formations”.`,
      `Prochaine étape : ouvre “CV & Formations” pour générer ton PDF.`
    ].join('\n');
  }

  if (q.match(/ajoute objectif budget/)) {
    return `__ADD_GOAL__::Mettre en place mon budget (transport + charges + épargne) autour d’un salaire de ${fmtFCFA(salary)}::budget`;
  }
  if (q.match(/ajoute objectif/)) {
    return `__ADD_GOAL__::${input.replace(/ajoute objectif/i,'').trim() || 'Nouvel objectif'}::emploi`;
  }

  if (q.match(/prochaine|quoi faire|plan|étape|commencer/)) {
    const next = goals.find(g => g.status !== 'done');
    return [
      `Plan simple pour avancer, ${name} :`,
      `1) Complète ton profil (ville, objectif, salaire visé, compétences).`,
      `2) Génère ton CV et exporte-le en PDF.`,
      `3) Regarde les offres proches dans “Emploi & Budget” et vérifie ton salaire réel.`,
      `4) Ajoute 2-3 candidatures au suivi et fais un point chaque semaine.`,
      next ? `\nObjectif en cours : “${next.title}” (échéance ${next.due || '—'}).` : `\nTu n’as pas d’objectif en cours — ajoute-en un dans “Mon suivi”.`,
      `\nTu veux un conseil budget, orientation, ou CV ?`
    ].join('\n');
  }

  if (q.match(/emploi|offre|travail|job|poste|alternance/)) {
    return [
      `Pour ta recherche (${profile.targetRole || 'ton poste cible'} à ${profile.city || 'ta ville'}) :`,
      `• Cible des offres qui matchent tes compétences : ${profile.skills.slice(0,5).join(', ') || 'à renseigner dans ton profil'}.`,
      `• Vérifie le salaire réel (transport + charges + épargne) avant d’accepter.`,
      `• Priorité aux offres proches ou hybrides si le transport pèse sur ton budget.`,
      '',
      `Va dans “Emploi & Budget” : tu verras la carte des offres, le score de matching et le calcul du reste à vivre.`,
      `Tu as ${applications.length} candidature(s) dans ton suivi.`
    ].join('\n');
  }

  return [
    `Je suis ton conseiller CapHorizon, ${name}. Je peux t’aider concrètement sur :`,
    `• le budget d’une offre (salaire réel, transport, épargne),`,
    `• l’orientation (filières/métiers/écoles selon ton profil),`,
    `• ton CV et tes candidatures,`,
    `• un plan d’action étape par étape.`,
    '',
    `Pose-moi une question, par exemple : “Est-ce que mon salaire visé me suffit avec mon transport et mes charges ?”`
  ].join('\n');
}

export default function AgentPage({ profile, goals, applications, onAddGoal }: { profile: Profile; goals: Goal[]; applications: Application[]; onAddGoal: (g: Goal) => void }) {
  const [messages, setMessages] = useState<Msg[]>([
    { id: 'm1', role: 'agent', text: `Salut ${profile.firstName || ''} 👋 Je suis l’agent CapHorizon. Je peux t’aider à évaluer un salaire, trouver une orientation qui te ressemble, améliorer ton CV ou planifier tes prochaines étapes. Qu’est-ce que tu veux faire ?` }
  ]);
  const [input, setInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [loading, setLoading] = useState(false);

  const quick = [
    'Estime mon salaire réel',
    'Quelle orientation pour moi ?',
    'Comment améliorer mon CV ?',
    'Quel est mon plan d’action ?',
  ];

  async function send(text: string) {
    const value = text.trim();
    if (!value || loading) return;
    const user: Msg = { id: uid('m'), role: 'user', text: value };
    const nextMessages = [...messages, user];
    setMessages(nextMessages);
    setInput('');

    // local commands first
    const local = buildReply(value, profile, goals, applications);
    if (local.startsWith('__ADD_GOAL__::')) {
      const [, title, category] = local.split('::');
      onAddGoal({ id: uid('goal'), title, category: (category as Goal['category']) || 'emploi', status: 'todo', due: '' });
      setMessages(m => [...m, { id: uid('m'), role: 'agent', text: `C’est fait ✅ J’ai ajouté l’objectif “${title}” dans ton suivi.` }]);
      return;
    }

    setLoading(true);
    try {
      const r = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.map(m => ({ role: m.role, text: m.text })),
          profile, goals, applications,
        }),
      });
      const data = await r.json();
      if (data?.reply) {
        setMessages(m => [...m, { id: uid('m'), role: 'agent', text: data.reply }]);
      } else {
        // fallback local si pas de clé / erreur
        const reason = data?.error === 'NO_API_KEY'
          ? "Mode conseil local (aucune clé IA configurée côté serveur)."
          : (data?.message ? `Mode conseil local (${data.message})` : "Mode conseil local.");
        const fallback = buildReply(value, profile, goals, applications);
        setMessages(m => [...m, { id: uid('m'), role: 'agent', text: `${fallback}\n\n—\n_${reason}_` }]);
      }
    } catch (e) {
      const fallback = buildReply(value, profile, goals, applications);
      setMessages(m => [...m, { id: uid('m'), role: 'agent', text: `${fallback}\n\n—\n_Mode conseil local (serveur IA injoignable)._` }]);
    } finally {
      setLoading(false);
    }
  }


  const context = useMemo(() => ([
    { k: 'Objectif', v: profile.targetRole || '—' },
    { k: 'Ville', v: profile.city || '—' },
    { k: 'Salaire visé', v: profile.targetSalary ? `${profile.targetSalary.toLocaleString('fr-FR')} FCFA/mois` : '—' },
    { k: 'Compétences', v: profile.skills.slice(0,4).join(', ') || '—' },
  ]), [profile]);

  return (
    <div className="page-grid">
      <div className="section-head">
        <div>
          <h2 className="section-title">Agent IA — Conseiller</h2>
          <p className="section-sub">Un conseiller qui s’appuie sur ton profil pour te guider (budget, orientation, CV, plan d’action).</p>
        </div>
        <button className="nb-btn" onClick={()=>setShowKey(v=>!v)}><span className="material-symbols-outlined" style={{fontSize:18}}>settings</span>Connexion IA</button>
      </div>

      {showKey && (
        <section className="nb-card" style={{padding:20, background:'#FFFDF0'}}>
          <h3 style={{margin:'0 0 6px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:18, fontWeight:700}}>Connexion IA de l’agent</h3>
          <p style={{margin:'0 0 12px', color:'#434657', fontSize:14}}>
            L’agent utilise une IA hébergée via le serveur : par défaut <strong>OpenRouter</strong> (modèles gratuits performants), sinon Gemini. La clé reste côté serveur (<code>OPENROUTER_API_KEY</code> dans le fichier <code>.env</code>) et n’est jamais exposée dans le navigateur. Sans clé, l’agent bascule en mode conseil local (règles intégrées).
          </p>
          <div className="nb-card-sm" style={{padding:12, boxShadow:'none', background:'#fff'}}>
            <div style={{fontSize:13, color:'#333'}}><strong>Pour activer l’IA :</strong> crée une clé gratuite sur <strong>openrouter.ai</strong>, puis mets <code>OPENROUTER_API_KEY=sk-or-...</code> dans le fichier <code>.env</code> du serveur et redémarre-le. Modèle par défaut : <code>nvidia/nemotron-3-ultra-550b-a55b:free</code> (modifiable via <code>OPENROUTER_MODEL</code>). Alternative : <code>GEMINI_API_KEY</code> (Google AI Studio).</div>
          </div>
        </section>
      )}

      <div className="two-col">
        <section className="nb-card agent-chat" style={{padding:0, overflow:'hidden', display:'flex', flexDirection:'column', minHeight:520}}>
          <div style={{padding:'14px 16px', borderBottom:'2px solid #111', background:'#fff', display:'flex', alignItems:'center', gap:10}}>
            <div style={{width:36, height:36, borderRadius:8, background:'#0047FF', color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', border:'2px solid #111'}}>
              <span className="material-symbols-outlined" style={{fontSize:20}}>smart_toy</span>
            </div>
            <div>
              <div style={{fontWeight:800}}>CapHorizon Agent</div>
              <div style={{fontSize:12, color:'#434657'}}>Conseiller profil · budget · orientation</div>
            </div>
          </div>

          <div style={{padding:16, flex:1, overflow:'auto', display:'flex', flexDirection:'column', gap:12, background:'#FAF9F5'}}>
            {messages.map(m => (
              <div key={m.id} style={{display:'flex', justifyContent: m.role==='user' ? 'flex-end' : 'flex-start'}}>
                <div style={{
                  maxWidth: '85%', padding:'12px 14px', border:'2px solid #111', borderRadius:12,
                  background: m.role==='user' ? '#DDE1FF' : '#FFFFFF',
                  boxShadow:'3px 3px 0 #111', whiteSpace:'pre-wrap', fontSize:14, lineHeight:'21px'
                }}>
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{display:'flex', justifyContent:'flex-start'}}>
                <div className="thinking-bubble" aria-label="L’agent réfléchit">
                  <div className="thinking-avatar">
                    <span className="material-symbols-outlined" style={{fontSize:16}}>smart_toy</span>
                  </div>
                  <div>
                    <div className="thinking-label">CapHorizon réfléchit…</div>
                    <div className="thinking-dots">
                      <span></span><span></span><span></span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div style={{padding:12, borderTop:'2px solid #111', background:'#fff'}}>
            <div className="agent-quick" style={{display:'flex', gap:8, flexWrap:'wrap', marginBottom:10}}>
              {quick.map(q => <button key={q} className="nb-chip" style={{cursor:'pointer'}} onClick={()=>send(q)}>{q}</button>)}
            </div>
            <form onSubmit={(e)=>{e.preventDefault(); send(input);}} style={{display:'flex', gap:8}}>
              <input className="nb-input" value={input} onChange={e=>setInput(e.target.value)} placeholder="Pose ta question (budget, orientation, CV...)" />
              <button type="submit" className="nb-btn primary" disabled={loading} aria-busy={loading}><span className="material-symbols-outlined" style={{fontSize:18}}>{loading ? 'hourglass_top' : 'send'}</span></button>
            </form>
          </div>
        </section>

        <div className="page-grid" style={{gap:16}}>
          <section className="nb-card" style={{padding:20}}>
            <h3 style={{margin:'0 0 12px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:18, fontWeight:700}}>Contexte utilisé</h3>
            <div style={{display:'flex', flexDirection:'column', gap:10}}>
              {context.map(c => (
                <div key={c.k} style={{display:'flex', justifyContent:'space-between', gap:12, fontSize:14, borderBottom:'1px solid #E8E6DF', paddingBottom:8}}>
                  <span style={{color:'#434657'}}>{c.k}</span><strong style={{textAlign:'right'}}>{c.v}</strong>
                </div>
              ))}
            </div>
            <p style={{fontSize:12, color:'#434657', margin:'12px 0 0'}}>L’agent s’appuie sur ces infos. Mets ton profil à jour pour des conseils plus précis.</p>
          </section>

          <section className="nb-card" style={{padding:20}}>
            <h3 style={{margin:'0 0 12px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:18, fontWeight:700}}>Ce que l’agent peut faire (MVP)</h3>
            <ul style={{margin:0, paddingLeft:18, fontSize:14, lineHeight:'22px', color:'#333'}}>
              <li>Calculer ton <strong>salaire réel</strong> (transport, charges, épargne).</li>
              <li>Te proposer des <strong>pistes d’orientation</strong> selon tes goûts/aptitudes.</li>
              <li>Te donner des conseils <strong>CV</strong> et prochaines étapes.</li>
              <li>Ajouter un <strong>objectif</strong> dans ton suivi (ex. “ajoute objectif budget”).</li>
            </ul>
          </section>

          <section className="nb-card" style={{padding:20, background:'#F3FFFA'}}>
            <h3 style={{margin:'0 0 8px', fontFamily:'"Wix Madefor Display",sans-serif', fontSize:18, fontWeight:700}}>À venir (version IA connectée)</h3>
            <p style={{margin:0, fontSize:14, color:'#333', lineHeight:'21px'}}>Connexion à un modèle IA via le backend (clé protégée), analyse du CV, réponses plus naturelles, et actions automatiques (recherche d’offres, création de plan, génération de CV). L’app restera gratuite pour les utilisateurs.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
