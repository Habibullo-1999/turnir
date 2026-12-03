import React, { useEffect, useState } from 'react';
import { getSportConfig } from '../../utils/sportConfig.js';

function parseScoreInput(raw) {
  if (raw === '' || raw === undefined) return NaN;
  return parseInt(raw, 10);
}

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
}) {
  const [s1, setS1] = useState('');
  const [s2, setS2] = useState('');
  const [error, setError] = useState(null);
  const cfg = getSportConfig(sport);

  const isBracket = variant === 'bracket';
  const isDone = isBracket ? Boolean(match.winner) : Boolean(match.played);
  const isByeMatch = isBracket && (match.t1 === 'BYE' || match.t2 === 'BYE');
  const hasBothTeams = Boolean(match.t1 && match.t2);
  const isActive = hasBothTeams && !isDone && (!isBracket || (match.t1 !== 'BYE' && match.t2 !== 'BYE'));

  useEffect(() => {
    if (!isDone) { setS1(''); setS2(''); setError(null); }
  }, [isDone]);

  function handleConfirm() {
    const p1 = parseScoreInput(s1);
    const p2 = parseScoreInput(s2);
    if (s1 === '' || s2 === '') { setError('Введите счёт обоих участников.'); return; }
    if (Number.isNaN(p1) || Number.isNaN(p2)) { setError('Введите корректный счёт.'); return; }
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
    onConfirm(p1, p2);
  }

  function onEnter(e) {
    if (e.key === 'Enter') handleConfirm();
  }

  if (isBracket) {
    const bothFilled = s1 !== '' && s2 !== '';
    return (
      <div className={'bracket-card' + (isDone ? ' done' : '') + (isActive && editable ? ' open' : '') + (isByeMatch ? ' bye' : '')}>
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
                    type="number"
                    inputMode="numeric"
                    aria-label={`Счёт: ${name}`}
                    min="0"
                    max="99"
                    className="bc-input"
                    placeholder="–"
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
            <button type="button" className={'bc-confirm' + (bothFilled ? ' ready' : '')} onClick={handleConfirm}>
              {bothFilled ? `Подтвердить ${s1} : ${s2} ✓` : 'Введите счёт'}
            </button>
          </>
        )}
        {isDone && editable && !isByeMatch && (
          <button type="button" className="bc-edit" aria-label={`Изменить счёт матча ${match.t1} — ${match.t2}`} onClick={onEdit}>✏️ Изменить</button>
        )}
      </div>
    );
  }

  // group variant — «табло»: эмблемы и имена по краям, крупный счёт по центру.
  const w1 = isDone && match.score1 > match.score2;
  const w2 = isDone && match.score2 > match.score1;
  const draw = isDone && !w1 && !w2;
  const bothFilled = s1 !== '' && s2 !== '';
  const resultText = w1 ? `Победа · ${match.t1}` : w2 ? `Победа · ${match.t2}` : 'Ничья';

  const side = (name, isWinner, isLoser) => (
    <div className={'mc-side' + (isWinner ? ' win' : '') + (isLoser ? ' lose' : '')}>
      <Crest name={name} meta={playerMeta && playerMeta[name]} showClub={cfg.hasClub} />
      <span className="mc-name" title={name}>{name}</span>
      {cfg.hasClub && playerMeta?.[name]?.club && <span className="mc-club">{playerMeta[name].club}</span>}
    </div>
  );

  return (
    <div className={'match-card' + (isDone ? ' done' : editable ? ' open' : ' pending') + (draw ? ' draw' : '')}>
      <div className="mc-board">
        {side(match.t1, w1, w2)}
        <div className="mc-center">
          {isDone ? (
            <div className="mc-score" aria-label={`Счёт ${match.score1}:${match.score2}`}>
              <span className={w1 ? 'win' : ''}>{match.score1}</span>
              <span className="mc-colon">:</span>
              <span className={w2 ? 'win' : ''}>{match.score2}</span>
            </div>
          ) : editable ? (
            <div className="mc-inputs">
              <input type="number" inputMode="numeric" min="0" max="99" className="mc-input" placeholder="–" aria-label={`Счёт: ${match.t1}`} value={s1} onChange={e => setS1(e.target.value)} onKeyDown={onEnter} />
              <span className="mc-colon">:</span>
              <input type="number" inputMode="numeric" min="0" max="99" className="mc-input" placeholder="–" aria-label={`Счёт: ${match.t2}`} value={s2} onChange={e => setS2(e.target.value)} onKeyDown={onEnter} />
            </div>
          ) : (
            <div className="mc-vs">VS</div>
          )}
        </div>
        {side(match.t2, w2, w1)}
      </div>

      {isDone && (
        <div className="mc-foot">
          <span className="mc-result">{draw ? '🤝 ' : '🏆 '}{resultText}</span>
          {editable && (
            <button type="button" className="mc-edit" aria-label={`Изменить счёт матча ${match.t1} — ${match.t2}`} onClick={onEdit}>
              ✏️ Изменить
            </button>
          )}
        </div>
      )}

      {!isDone && editable && (
        <>
          {error && <div className="match-error" role="alert">{error}</div>}
          <button type="button" className={'mc-confirm' + (bothFilled ? ' ready' : '')} onClick={handleConfirm}>
            {bothFilled ? `Подтвердить ${s1} : ${s2} ✓` : 'Введите счёт'}
          </button>
        </>
      )}
    </div>
  );
}

// Эмблема клуба, флаг или — если клуба нет — инициалы на цветном круге.
function Crest({ name, meta, showClub, small = false }) {
  const size = small ? ' small' : '';
  if (showClub && meta?.club) {
    return (
      <span className={'mc-crest' + size} aria-hidden="true">
        {meta.icon ? <img src={`${import.meta.env.BASE_URL}${meta.icon}`} alt="" /> : <span className="mc-flag">{meta.flag}</span>}
      </span>
    );
  }
  const text = String(name || '?');
  let hash = 0;
  for (const ch of text) hash = (hash * 31 + ch.codePointAt(0)) % 360;
  const initials = text.split(/[\s&/+]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  return (
    <span className={'mc-crest mc-initials' + size} style={{ '--hue': hash }} aria-hidden="true">{initials || '?'}</span>
  );
}
