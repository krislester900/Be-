import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import ProfilePage from './pages/ProfilePage';
import CVBuilder from './pages/CVBuilder';
import Emploi from './pages/Emploi';
import Orientation from './pages/Orientation';
import AgentPage from './pages/AgentPage';
import Suivi from './pages/Suivi';
import { useAppState } from './hooks/useAppState';

export default function App() {
  const [state, setState] = useAppState();

  return (
    <Routes>
      <Route element={<Layout profile={state.profile} />}>
        <Route path="/" element={<Dashboard state={state} />} />
        <Route path="/profil" element={<ProfilePage profile={state.profile} onChange={(profile) => setState(s => ({...s, profile}))} />} />
        <Route path="/cv" element={<CVBuilder profile={state.profile} cvStyle={state.cvStyle} onProfileChange={(profile)=>setState(s=>({...s, profile}))} onStyleChange={(cvStyle)=>setState(s=>({...s, cvStyle}))} />} />
        <Route path="/emploi" element={<Emploi profile={state.profile} applications={state.applications} onApplicationsChange={(applications)=>setState(s=>({...s, applications}))} />} />
        <Route path="/orientation" element={<Orientation profile={state.profile} />} />
        <Route path="/agent" element={<AgentPage profile={state.profile} goals={state.goals} applications={state.applications} onAddGoal={(goal)=>setState(s=>({...s, goals:[goal, ...s.goals]}))} />} />
        <Route path="/suivi" element={<Suivi goals={state.goals} applications={state.applications} onGoalsChange={(goals)=>setState(s=>({...s, goals}))} onApplicationsChange={(applications)=>setState(s=>({...s, applications}))} />} />
      </Route>
    </Routes>
  );
}
