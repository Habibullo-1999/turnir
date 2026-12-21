import React, { useEffect, useRef, useState } from 'react';
import { getSportConfig } from '../../utils/sportConfig.js';
import { nameHue, sideColor } from '../../utils/clubColors.js';
import { parseScoreInput } from '../../utils/scoreInput.js';

// Shared by Bracket and GroupStage so every tournament format gets the exact
// same manual-edit behaviour: enter score -> confirm -> shown as played ->
// "✏️ Изменить счёт" always available while the tournament is active.
export default function MatchCard({
  variant, // 'bracket' | 'group'
  match,
  playerMeta,
  sport,
  editable,
  onConfirm,
  onNeedPenalty,
  onEdit,
  allowEntry = true, // false — несыгранный матч показывается без полей ввода
  showClubs, // переопределяет cfg.hasClub (например, клубы пар в 2×2)
}) {
  const [s1, setS1] = useState('');
  const [s2, setS2] = useState('');
  const [error, setError] = useState(null);
  const scoreInputs = useRef([]);
  const cfg = getSportConfig(sport);
  const clubsVisible = showClubs ?? cfg.hasClub;

  const isBracket = variant === 'bracket';
  const isDone = isBracket ? Boolean(match.winner) : Boolean(match.played);
  const isByeMatch = isBracket && (match.t1 === 'BYE' || match.t2 === 'BYE');
  const hasBothTeams = Boolean(match.t1 && match.t2);
  const isActive = hasBothTeams && !isDone && (!isBracket || (match.t1 !== 'BYE' && match.t2 !== 'BYE'));
  const hasScore = s1 !== '' || s2 !== '';

  useEffect(() => {
    if (!isDone) { setS1(''); setS2(''); setError(null); }
  }, [isDone]);

  // Счёт только что подтвердили — короткий «щелчок» табло. При загрузке
  // страницы уже сыгранные матчи не анимируются.
  const wasDone = useRef(isDone);
  const [justDone, setJustDone] = useState(false);
  useEffect(() => {
    if (isDone && !wasDone.current) {
      setJustDone(true);
      const id = setTimeout(() => setJustDone(false), 600);
      wasDone.current = isDone;
      return () => clearTimeout(id);
    }
    wasDone.current = isDone;
    return undefined;
  }, [isDone]);

  function handleConfirm() {
    const p1 = parseScoreInput(s1);
    const p2 = parseScoreInput(s2);
    if (scoreInputs.current.some(input => input?.validity.badInput) || ![p1, p2].every(Number.isInteger)) { setError('Введите целый счёт от 0 до 99.'); return; }
    if (p1 === p2) {
      if (isBracket && cfg.hasPenalty) {
        setError(null);
        onNeedPenalty(p1, p2);
        return;
      }
      if (!cfg.hasDraws) {
        setError('Ничья невозможна — введите разные значения.');
        return;
      }
    }
    setError(null);
    try { onConfirm(p1, p2); } catch (err) { setError(err.message); }
  }

  function onEnter(e) {
    if (e.key === 'Enter') handleConfirm();
  }

  if (isBracket) {
    return (
      <div className={'bracket-card' + (isDone ? ' done' : '') + (justDone ? ' just-done' : '') + (isActive && editable ? ' open' : '') + (isByeMatch ? ' bye' : '')}>
        {isActive && <div className="bc-status"><span className="mc-status-dot" aria-hidden="true" />Предстоит</div>}
        {[1, 2].map(teamNum => {
          const name = teamNum === 1 ? match.t1 : match.t2;
          const score = teamNum === 1 ? match.score1 : match.score2;
          const pen = teamNum === 1 ? match.pen1 : match.pen2;
          const isLucky = teamNum === 1 ? match.t1Lucky : match.t2Lucky;
          const isBye = name === 'BYE';
          const isWinner = isDone && match.winner === name && !isBye;
          const isLoser = isDone && !isWinner && name && !isBye;
          const meta = playerMeta && playerMeta[name];
          return (
            <div
              key={teamNum}
              className={'bc-row' + (isWinner ? ' win' : '') + (isLoser ? ' lose' : '') + (isBye ? ' bye' : '') + (!name ? ' tbd' : '') + (isLucky && !isDone ? ' lucky' : '')}
            >
              {name && !isBye ? <Crest name={name} meta={meta} showClub={cfg.hasClub} small /> : <span className="mc-crest small empty" aria-hidden="true" />}
              <div className="bc-info">
                <span className="bc-name" title={name || undefined}>{isBye ? 'Свободный проход' : name || 'Ожидается'}</span>
                {!isBye && cfg.hasClub && meta?.club && <span className="bc-club">{meta.club}</span>}
              </div>
              {isLucky && !isDone && <span className="lucky-badge" title="Lucky Loser">🍀 LL</span>}
              {isDone ? (
                !isByeMatch && score != null && (
                  <span className="bc-score">
                    {score}{pen != null && <small className="bc-pen" title="Пенальти">({pen})</small>}
                  </span>
                )
              ) : (
                !isBye && hasBothTeams && editable && (
                  <input
                    ref={input => { scoreInputs.current[teamNum - 1] = input; }}
                    type="number"
                    inputMode="numeric"
                    aria-label={`Счёт: ${name}`}
                    min="0"
                    max="99"
                    className="bc-input"
                    placeholder="0"
                    value={teamNum === 1 ? s1 : s2}
                    onChange={e => (teamNum === 1 ? setS1(e.target.value) : setS2(e.target.value))}
                    onKeyDown={onEnter}
                  />
                )
              )}
            </div>
          );
        })}
        {isActive && editable && (
          <>
            {error && <div className="match-error" role="alert">{error}</div>}
            <button type="button" className={'bc-confirm' + (hasScore ? ' ready' : '')} onClick={handleConfirm}>
              <ConfirmLabel ready={hasScore} s1={s1 || '0'} s2={s2 || '0'} allowDraw={cfg.hasDraws} />
            </button>
          </>
        )}
        {isDone && editable && !isByeMatch && (
          <button type="button" className="bc-edit" aria-label={`Изменить счёт матча ${match.t1} — ${match.t2}`} onClick={onEdit}>✏️ Изменить</button>
        )}
      </div>
    );
  }

  // group variant — «табло»: эмблемы по краям, счёт и кнопка по центру,
  // фон подсвечен цветами клубов.
  const w1 = isDone && match.score1 > match.score2;
  const w2 = isDone && match.score2 > match.score1;
  const draw = isDone && !w1 && !w2;
  const canEnter = !isDone && editable && allowEntry;
  const meta1 = playerMeta?.[match.t1];
  const meta2 = playerMeta?.[match.t2];

  const side = (name, meta, isWinner, isLoser) => (
    <div className={'lm-side' + (isWinner ? ' win' : '') + (isLoser ? ' lose' : '')}>
      <Crest name={name} meta={meta} showClub={clubsVisible} large />
      <span className="lm-name" title={name}>{name}</span>
    </div>
  );

  const scoreInput = (index, value, setValue, name) => (
    <input
      ref={input => { scoreInputs.current[index] = input; }}
      type="number" inputMode="numeric" min="0" max="99" className="lm-digit lm-input" placeholder="0"
      aria-label={`Счёт: ${name}`} value={value} onChange={e => { setValue(e.target.value); if (error) setError(null); }} onKeyDown={onEnter}
    />
  );

  return (
    <div
      className={'lm-card' + (isDone ? ' done' : canEnter ? ' open' : ' pending') + (draw ? ' draw' : '') + (justDone ? ' just-done' : '')}
      data-pairs={[match.t1, match.t2].some(n => String(n).includes(' / '))}
      style={{ '--c1': sideColor(match.t1, meta1, clubsVisible), '--c2': sideColor(match.t2, meta2, clubsVisible) }}
    >
      <div className="lm-board">
        {side(match.t1, meta1, w1, w2)}
        <div className="lm-center">
          <div className={'lm-score' + (canEnter ? ' entry' : '')}>
            {isDone ? (
              <span className={'lm-digit' + (w1 ? ' win' : draw ? ' even' : '')} aria-label={`Счёт ${match.score1}:${match.score2}`}>{match.score1}</span>
            ) : canEnter ? scoreInput(0, s1, setS1, match.t1) : <span className="lm-digit empty">–</span>}

            {isDone ? (
              editable ? (
                <button type="button" className="lm-btn edit" onClick={onEdit} aria-label={`Изменить счёт матча ${match.t1} — ${match.t2}`} title="Изменить счёт">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" /></svg>
                </button>
              ) : <span className="lm-colon">:</span>
            ) : canEnter ? (
              <button type="button" className={'lm-btn confirm' + (hasScore ? ' ready' : '')} onClick={handleConfirm} aria-label={`Подтвердить счёт ${s1 || '0'}:${s2 || '0'}`} title="Подтвердить счёт">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
            ) : <span className="lm-colon">:</span>}

            {isDone ? (
              <span className={'lm-digit' + (w2 ? ' win' : draw ? ' even' : '')}>{match.score2}</span>
            ) : canEnter ? scoreInput(1, s2, setS2, match.t2) : <span className="lm-digit empty">–</span>}
          </div>
          <div className="lm-vs">{draw ? 'НИЧЬЯ' : 'VS'}</div>
        </div>
        {side(match.t2, meta2, w2, w1)}
      </div>
      {error && <div className="lm-error" role="alert">{error}</div>}
    </div>
  );
}

// Эмблема клуба, флаг или — если клуба нет — инициалы на цветном круге.
export function Crest({ name, meta, showClub, small = false, large = false, tiny = false }) {
  const size = small ? ' small' : large ? ' large' : tiny ? ' tiny' : '';
  if (showClub && meta?.club) {
    return (
      <span className={'mc-crest' + size} aria-hidden="true">
        {meta.icon ? <img src={`${import.meta.env.BASE_URL}${meta.icon}`} alt="" /> : <span className="mc-flag">{meta.flag}</span>}
      </span>
    );
  }
  const text = String(name || '?');
  const hash = nameHue(text);
  const initials = text.split(/[\s&/+]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  return (
    <span className={'mc-crest mc-initials' + size} style={{ '--hue': hash }} aria-hidden="true">{initials || '?'}</span>
  );
}

// Две надписи в одной ячейке: смена текста кнопки идёт
// через размытие, без скачка ширины.
function ConfirmLabel({ ready, s1, s2, allowDraw }) {
  return (
    <>
      <span className="confirm-label" data-hidden={ready} aria-hidden={ready}>{allowDraw ? 'Подтвердить 0 : 0 ✓' : 'Введите счёт'}</span>
      <span className="confirm-label" data-hidden={!ready} aria-hidden={!ready}>Подтвердить {s1} : {s2} ✓</span>
    </>
  );
}
