import { useEffect, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import ProfilePage from './pages/ProfilePage';
import CVBuilder from './pages/CVBuilder';
import Emploi from './pages/Emploi';
import Orientation from './pages/Orientation';
import AgentPage from './pages/AgentPage';
import Suivi from './pages/Suivi';
import AuthPage from './pages/AuthPage';
import FeedbackPage from './pages/FeedbackPage';
import LyceePage from './pages/LyceePage';
import LyceeNotesPage from './pages/LyceeNotesPage';
import LyceePlansPage from './pages/LyceePlansPage';
import LyceeProfilPage from './pages/LyceeProfilPage';
import EtablissementsPage from './pages/EtablissementsPage';
import UniversitesPage from './pages/UniversitesPage';
import LyceesSearchPage from './pages/LyceesSearchPage';
import { useAppState } from './hooks/useAppState';
import { useAuth } from './lib/auth';
import { CORP_SITE_URL } from './lib/links';
import LoadingPage from './components/LoadingPage';

// La présentation du groupe est un site autonome, servi depuis /corp/.
function CorpRedirect() {
  useEffect(() => { window.location.replace(CORP_SITE_URL); }, []);
  return null;
}

export default function App() {
  const { user } = useAuth();
  const [state, setState] = useAppState(user);
  const [booted, setBooted] = useState(false);
  useEffect(() => {
    // Filet de sécurité : si la séquence Stitch ne se termine pas, on entre quand même.
    const t = setTimeout(() => setBooted(true), 6000);
    return () => clearTimeout(t);
  }, []);
  if (!booted) return <LoadingPage onFinish={() => setBooted(true)} />;

  return (
    <Routes>
      <Route element={<Layout profile={state.profile} />}>
        <Route path="/" element={<Dashboard state={state} />} />
        <Route path="/profil" element={<ProfilePage profile={state.profile} onChange={(profile) => setState(s => ({...s, profile}))} fullState={state} onStateChange={(s2) => setState(s2)} />} />
        <Route path="/cv" element={<CVBuilder profile={state.profile} cvStyle={state.cvStyle} onProfileChange={(profile)=>setState(s=>({...s, profile}))} onStyleChange={(cvStyle)=>setState(s=>({...s, cvStyle}))} />} />
        <Route path="/emploi" element={<Emploi profile={state.profile} applications={state.applications} onApplicationsChange={(applications)=>setState(s=>({...s, applications}))} />} />
        <Route path="/orientation" element={<Orientation profile={state.profile} />} />
        <Route path="/lycee" element={<LyceePage profile={state.profile} onProfileChange={(profile) => setState(s => ({...s, profile}))} />} />
        <Route path="/lycee/notes" element={<LyceeNotesPage profile={state.profile} onProfileChange={(profile) => setState(s => ({...s, profile}))} />} />
        <Route path="/lycee/plans" element={<LyceePlansPage profile={state.profile} onProfileChange={(profile) => setState(s => ({...s, profile}))} onAddGoal={(goal) => setState(s => ({...s, goals:[goal, ...s.goals]}))} />} />
        <Route path="/lycee/profil" element={<LyceeProfilPage profile={state.profile} onProfileChange={(profile) => setState(s => ({...s, profile}))} onAddGoal={(goal) => setState(s => ({...s, goals:[goal, ...s.goals]}))} />} />
                <Route path="/etablissements" element={<EtablissementsPage profile={state.profile} />} />
        <Route path="/universites" element={<UniversitesPage profile={state.profile} />} />
        <Route path="/lycees" element={<LyceesSearchPage profile={state.profile} />} />
        <Route path="/a-propos" element={<CorpRedirect />} />
        <Route path="/agent" element={<AgentPage profile={state.profile} goals={state.goals} applications={state.applications} onAddGoal={(goal)=>setState(s=>({...s, goals:[goal, ...s.goals]}))} chatConversations={{ conversations: state.conversations, activeId: state.activeConversationId }} onConversationsChange={(conversations, activeConversationId) => setState(s => ({...s, conversations, activeConversationId}))} />} />
        <Route path="/suivi" element={<Suivi goals={state.goals} applications={state.applications} onGoalsChange={(goals)=>setState(s=>({...s, goals}))} onApplicationsChange={(applications)=>setState(s=>({...s, applications}))} />} />
        <Route path="/connexion" element={<AuthPage profile={state.profile} />} />
        <Route path="/feedback" element={<FeedbackPage />} />
      </Route>
    </Routes>
  );
}
