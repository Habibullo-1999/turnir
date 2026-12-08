import React from 'react';
import { HashRouter, Link, Navigate, Outlet, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { TournamentProvider, useTournament } from './context/TournamentContext.jsx';
import Header from './components/Header.jsx';
import LoadingOverlay from './components/LoadingOverlay.jsx';
import HomeScreen from './components/home/HomeScreen.jsx';
import TournamentSetupForm from './components/home/TournamentSetupForm.jsx';
import ActiveTournamentsList from './components/home/ActiveTournamentsList.jsx';
import PlayerStaminaPage from './components/football/PlayerStaminaPage.jsx';
import TournamentPage from './components/tournament/TournamentPage.jsx';
import HistoryList from './components/history/HistoryList.jsx';
import PlayerPage from './components/history/PlayerPage.jsx';
import ViewOnlyPage from './components/viewonly/ViewOnlyPage.jsx';
import PageHead from './components/PageHead.jsx';
import { FOOTBALL_REAL, SPORT_CONFIG } from './utils/sportConfig.js';
import { getSportTheme } from './utils/sportTheme.js';

function AppLayout() {
  const navigate = useNavigate();
  const { closeTournament } = useTournament();

  function goHome() {
    closeTournament();
    navigate('/');
  }

  return (
    <>
      <Header onHome={goHome} />
      <main className="container"><Outlet /></main>
    </>
  );
}

function HomePage() {
  const navigate = useNavigate();
  return (
    <HomeScreen
      onSelectSport={sport => navigate(`/create/${sport}`)}
      onOpenTournament={() => navigate('/tournament')}
    />
  );
}

function CreateTournamentPage() {
  const { sport } = useParams();
  const navigate = useNavigate();

  if (!SPORT_CONFIG[sport]) return <Navigate to="/" replace />;
  const cfg = SPORT_CONFIG[sport];
  const theme = getSportTheme(sport);
  const isMatch = cfg.engine === 'team-match-log';

  return (
    <>
      <button type="button" className="back-link" onClick={() => navigate('/')}>← Все виды спорта</button>
      <PageHead
        accent={theme.accent}
        icon={cfg.icon}
        eyebrow={isMatch ? 'Новый матч' : 'Новый турнир'}
        title={cfg.label}
        sub={theme.hint}
        actions={sport === FOOTBALL_REAL && <Link className="btn btn-secondary btn-sm" to="stamina">💪 Выносливость игроков</Link>}
      />
      <TournamentSetupForm sport={sport} onCreated={() => navigate('/tournament')} />
      <ActiveTournamentsList sport={sport} onOpen={() => navigate('/tournament')} />
    </>
  );
}

function TournamentsPage() {
  const navigate = useNavigate();
  return (
    <>
      <PageHead icon="⚡" eyebrow="Что сейчас идёт" title="Активные турниры" sub="Выберите турнир, чтобы продолжить вносить результаты." />
      <ActiveTournamentsList onOpen={() => navigate('/tournament')} emptyText="Сейчас нет активных турниров. Создайте новый на главной." />
    </>
  );
}

function TournamentRoute() {
  const navigate = useNavigate();
  const { tournament, opening, openError } = useTournament();

  if (opening) return <LoadingOverlay text="Загрузка турнира..." />;
  if (openError) {
    return (
      <div className="card vo-empty">
        <div className="vo-empty-icon" aria-hidden="true">⚠️</div>
        <div className="vo-empty-title">Не удалось открыть турнир</div>
        <div className="vo-empty-text">{openError}</div>
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/')}>На главную</button>
      </div>
    );
  }
  if (!tournament) return <Navigate to="/" replace />;

  return <TournamentPage onHome={() => navigate('/')} />;
}

function ViewOnlyRoute() {
  const { id } = useParams();
  return <ViewOnlyPage id={id} />;
}

function LegacyViewRedirect() {
  const viewId = new URLSearchParams(window.location.search).get('view');
  return viewId ? <Navigate to={`/view/${encodeURIComponent(viewId)}`} replace /> : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/view/:id" element={<ViewOnlyRoute />} />
        <Route element={<TournamentProvider><AppLayout /></TournamentProvider>}>
          <Route path="/" element={<HomePage />} />
          <Route path="/create/:sport" element={<CreateTournamentPage />} />
          <Route path={`/create/${FOOTBALL_REAL}/stamina`} element={<PlayerStaminaPage />} />
          <Route path="/tournament" element={<TournamentRoute />} />
          <Route path="/tournaments" element={<TournamentsPage />} />
          <Route path="/history" element={<HistoryList />} />
          <Route path="/history/player/:name" element={<PlayerPage />} />
        </Route>
        <Route path="*" element={<LegacyViewRedirect />} />
      </Routes>
    </HashRouter>
  );
}
