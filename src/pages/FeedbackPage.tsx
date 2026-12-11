import { useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';

export default function FeedbackPage() {
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState(user?.email || '');
  const [rating, setRating] = useState<number>(0);
  const [status, setStatus] = useState<'idle'|'sending'|'ok'|'err'>('idle');
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    setStatus('sending'); setErr('');
    try {
      await api.feedback({ message: message.trim(), email: email.trim() || undefined, page: window.location.pathname, rating: rating || undefined });
      setStatus('ok');
      setMessage('');
      setRating(0);
    } catch (e: any) {
      setStatus('err');
      setErr(e?.message || 'Erreur lors de l’envoi.');
    }
  }

  return (
    <div className="page-grid" style={{maxWidth:760}}>
      <div className="section-head">
        <div>
          <h2 className="section-title">Feedback</h2>
          <p className="section-sub">Dis-nous ce qui marche, ce qui bloque, ou ce que tu veux voir dans CapHorizon. Ton retour aide à améliorer l’app.</p>
        </div>
      </div>

      <section className="nb-card" style={{padding:24}}>
        {status === 'ok' ? (
          <div className="nb-card-sm" style={{padding:18, boxShadow:'none', background:'#F2FFF8'}}>
            <div style={{fontWeight:800, marginBottom:6}}>✅ Merci pour ton retour !</div>
            <p style={{margin:0, color:'#333'}}>Ton message a bien été enregistré. Tu peux en envoyer un autre si tu veux.</p>
            <button className="nb-btn" style={{marginTop:12}} onClick={()=>setStatus('idle')}>Envoyer un autre feedback</button>
          </div>
        ) : (
          <form onSubmit={submit} style={{display:'flex', flexDirection:'column', gap:14}}>
            <div className="field">
              <label className="nb-label">Ton message</label>
              <textarea className="nb-input" style={{minHeight:140, resize:'vertical'}} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Ex. La carte ne trouve pas ma ville / J’aimerais voir les offres d’emploi pour..." required />
            </div>
            <div className="field-row">
              <div className="field">
                <label className="nb-label">Email (optionnel, pour te répondre)</label>
                <input className="nb-input" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="toi@email.com" />
              </div>
              <div className="field">
                <label className="nb-label">Note (optionnel)</label>
                <div style={{display:'flex', gap:8, paddingTop:6}}>
                  {[1,2,3,4,5].map(n => (
                    <button key={n} type="button" onClick={()=>setRating(n)} aria-label={`${n} sur 5`} style={{width:38,height:38,borderRadius:8,border:'2px solid #111',background: rating>=n ? '#FFD600':'#fff', cursor:'pointer', fontWeight:800, boxShadow: rating===n ? '2px 2px 0 #111':'none'}}>{n}</button>
                  ))}
                </div>
              </div>
            </div>
            {status === 'err' && <div style={{color:'#BA1A1A', fontSize:14, fontWeight:600}}>{err}</div>}
            <div>
              <button className="nb-btn primary" type="submit" disabled={status==='sending'}>{status==='sending' ? 'Envoi...' : 'Envoyer mon feedback'}</button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
