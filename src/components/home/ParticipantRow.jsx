import React from 'react';
import ClubAutocomplete from './ClubAutocomplete.jsx';

export default function ParticipantRow({ name, club, onNameChange, onClubChange, onRemove, showClub = true, duplicate = false }) {
  return (
    <div className={'participant-row' + (duplicate ? ' duplicate' : '')}>
      <input
        type="text"
        className="p-name"
        placeholder="Имя участника"
        aria-label="Имя участника"
        aria-invalid={duplicate || undefined}
        autoComplete="off"
        enterKeyHint="next"
        value={name}
        onChange={e => onNameChange(e.target.value)}
      />
      {showClub && <ClubAutocomplete club={club} onSelect={onClubChange} />}
      <button type="button" className="p-remove" aria-label={name ? `Убрать ${name}` : 'Убрать строку'} onClick={onRemove}>✕</button>
    </div>
  );
}
