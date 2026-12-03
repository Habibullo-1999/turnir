import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useTournament } from '../context/TournamentContext.jsx';
import { listActive } from '../services/tournaments.js';

function navClass({ isActive }) {
  return 'nav-btn' + (isActive ? ' active' : '');
}

export default function Header({ onHome }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { tournament, openTournament } = useTournament();
  const [openingLatest, setOpeningLatest] = useState(false);

  // Уже открыт турнир — просто возвращаемся к нему. Иначе: один активный —
  // открываем его, несколько — показываем список, чтобы не попасть не туда.
  async function openTournamentTab() {
    if (tournament) {
      navigate('/tournament');
      return;
    }
    setOpeningLatest(true);
    try {
      const tournaments = await listActive();
      if (tournaments.length !== 1) {
        navigate('/tournaments');
        return;
      }
      await openTournament(tournaments[0].id);
      navigate('/tournament');
    } finally {
      setOpeningLatest(false);
    }
  }

  const onTournament = location.pathname === '/tournament' || location.pathname === '/tournaments';

  return (
    <header>
      <div className="header-top">
        <button type="button" className="header-title" onClick={onHome} aria-label="Турниры — на главную">
          <h1>
            <span className="header-logo" aria-hidden="true">🏆</span>
            <span className="header-title-text">Турниры</span>
          </h1>
        </button>
        <nav className="header-nav" aria-label="Основная навигация">
          <NavLink end to="/" className={navClass}>
            <span className="nav-icon" aria-hidden="true">🏠</span>Главная
          </NavLink>
          <button
            type="button"
            className={'nav-btn' + (onTournament ? ' active' : '')}
            aria-current={onTournament ? 'page' : undefined}
            onClick={openTournamentTab}
            disabled={openingLatest}
          >
            <span className="nav-icon" aria-hidden="true">⚡</span>{openingLatest ? 'Загрузка…' : 'Турнир'}
          </button>
          <NavLink to="/history" className={navClass}>
            <span className="nav-icon" aria-hidden="true">📊</span>История
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
