import React, { useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useTournament } from '../context/TournamentContext.jsx';
import { listUnfinished } from '../services/tournaments.js';

function activeKeyFor(pathname) {
  if (pathname === '/tournament' || pathname === '/tournaments') return 'tournament';
  if (pathname === '/history' || pathname.startsWith('/history/')) return 'history';
  return null;
}

export default function Header({ onHome }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { tournament, openTournament } = useTournament();
  const [openingLatest, setOpeningLatest] = useState(false);
  const navRef = useRef(null);
  const itemRefs = useRef({});
  const [clip, setClip] = useState(null);
  const [ready, setReady] = useState(false);
  const activeKey = activeKeyFor(location.pathname);

  // Уже открыт турнир — просто возвращаемся к нему. Иначе: один незавершённый —
  // открываем его, несколько — показываем список, чтобы не попасть не туда.
  async function openTournamentTab() {
    if (tournament) {
      navigate('/tournament');
      return;
    }
    setOpeningLatest(true);
    try {
      const tournaments = await listUnfinished();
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

  const items = [
    { key: 'tournament', icon: <CubeIcon />, label: openingLatest ? 'Загрузка…' : 'Турнир', onClick: openTournamentTab },
    { key: 'history', icon: <PodiumIcon />, label: 'История', to: '/history' },
  ];

  // Вырезаем в «активной» копии меню окно ровно под выбранным пунктом.
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return undefined;
    function measure() {
      const el = activeKey && itemRefs.current[activeKey];
      if (!el) { setClip(null); return; }
      const left = el.offsetLeft;
      const right = nav.clientWidth - (el.offsetLeft + el.offsetWidth);
      setClip(`5px ${right}px 5px ${left}px`);
    }
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(nav);
    // Первый замер — без анимации, чтобы индикатор не «выезжал» при загрузке.
    const id = requestAnimationFrame(() => setReady(true));
    return () => { ro.disconnect(); cancelAnimationFrame(id); };
  }, [activeKey, openingLatest]);

  const content = item => (
    <><span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.label}</>
  );

  return (
    <header>
      <div className="header-top">
        <button type="button" className="header-title" onClick={onHome} aria-label="Tournexx — на главную">
          <h1>
            <LogoMark />
            <span className="header-title-text">Tournexx</span>
          </h1>
        </button>
        <nav className="header-nav" aria-label="Основная навигация" ref={navRef}>
          {items.map(item => {
            const isActive = activeKey === item.key;
            const common = {
              ref: el => { itemRefs.current[item.key] = el; },
              className: 'nav-btn' + (isActive ? ' active' : ''),
              'aria-current': isActive ? 'page' : undefined,
            };
            return item.to ? (
              <NavLink key={item.key} to={item.to} end {...common} className={common.className}>{content(item)}</NavLink>
            ) : (
              <button key={item.key} type="button" {...common} onClick={item.onClick} disabled={openingLatest}>{content(item)}</button>
            );
          })}
          <div
            className="nav-overlay"
            aria-hidden="true"
            data-ready={ready}
            data-empty={!clip}
            style={clip ? { '--clip': clip } : undefined}
          >
            {items.map(item => <span key={item.key} className="nav-btn">{content(item)}</span>)}
          </div>
        </nav>
      </div>
    </header>
  );
}

// Знак Tournexx: два «крыла» — серебристое слева и лаймовое справа.
function LogoMark() {
  return (
    <svg className="header-logo" viewBox="0 0 40 32" aria-hidden="true">
      <defs>
        <linearGradient id="lg-silver" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#9aa4ab" />
        </linearGradient>
        <linearGradient id="lg-lime" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e4ff6b" />
          <stop offset="1" stopColor="#a8c923" />
        </linearGradient>
      </defs>
      <path d="M19 30C10 27 3 19 2 4c8 2 15 8 17.5 16z" fill="url(#lg-silver)" />
      <path d="M21 30c9-3 16-11 17-26-8 2-15 8-17.5 16z" fill="url(#lg-lime)" />
    </svg>
  );
}

function CubeIcon() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
      <path d="M10 1.8l7.2 4.1v8.2L10 18.2l-7.2-4.1V5.9z" fill="currentColor" opacity=".35" />
      <path d="M10 1.8l7.2 4.1L10 10 2.8 5.9z" fill="currentColor" />
      <path d="M10 10v8.2l7.2-4.1V5.9z" fill="currentColor" opacity=".7" />
    </svg>
  );
}

function PodiumIcon() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="currentColor">
      <rect x="7.5" y="5" width="5" height="13" rx="1" />
      <rect x="1.5" y="9" width="5" height="9" rx="1" opacity=".65" />
      <rect x="13.5" y="11.5" width="5" height="6.5" rx="1" opacity=".65" />
    </svg>
  );
}
