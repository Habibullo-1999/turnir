import React, { useEffect, useId, useMemo, useRef, useState } from 'react';

// Выпадающий список в стиле дизайн-системы вместо нативного <select>.
// options: [{ value, label, disabled }] или группы [{ group, options: [...] }].
// Клавиатура: ↑/↓, Home/End, Enter/Space — выбрать, Esc — закрыть, буквы — поиск.
function flatten(options) {
  return options.flatMap(item => item.options ? item.options.map(option => ({ ...option, group: item.group })) : [item]);
}

export default function Select({ value, onChange, options, placeholder = 'Выберите', ariaLabel, className = '', disabled = false }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const rootRef = useRef(null);
  const listRef = useRef(null);
  const buttonRef = useRef(null);
  const typed = useRef({ text: '', at: 0 });
  const listId = useId();
  const flat = useMemo(() => flatten(options), [options]);
  const selectedIndex = flat.findIndex(option => String(option.value) === String(value));
  const selected = flat[selectedIndex];

  useEffect(() => {
    if (!open) return undefined;
    function onPointer(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open]);

  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  function openList() {
    if (disabled) return;
    setActive(selectedIndex >= 0 ? selectedIndex : nextEnabled(-1, 1));
    setOpen(true);
  }

  function close(focusButton = true) {
    setOpen(false);
    if (focusButton) buttonRef.current?.focus();
  }

  function choose(index) {
    const option = flat[index];
    if (!option || option.disabled) return;
    onChange(option.value);
    close();
  }

  function nextEnabled(from, step) {
    for (let i = from + step; i >= 0 && i < flat.length; i += step) {
      if (!flat[i].disabled) return i;
    }
    return from;
  }

  function onKeyDown(event) {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        openList();
      }
      return;
    }
    switch (event.key) {
      case 'ArrowDown': event.preventDefault(); setActive(i => nextEnabled(i, 1)); break;
      case 'ArrowUp': event.preventDefault(); setActive(i => nextEnabled(i, -1)); break;
      case 'Home': event.preventDefault(); setActive(nextEnabled(-1, 1)); break;
      case 'End': event.preventDefault(); setActive(nextEnabled(flat.length, -1)); break;
      case 'Enter':
      case ' ': event.preventDefault(); choose(active); break;
      case 'Escape': event.preventDefault(); close(); break;
      case 'Tab': close(false); break;
      default:
        if (event.key.length === 1) {
          const now = Date.now();
          typed.current = { text: (now - typed.current.at > 700 ? '' : typed.current.text) + event.key.toLowerCase(), at: now };
          const found = flat.findIndex(option => !option.disabled && String(option.label).toLowerCase().startsWith(typed.current.text));
          if (found >= 0) setActive(found);
        }
    }
  }

  let lastGroup;
  return (
    <div className={'ds-select' + (open ? ' open' : '') + (className ? ` ${className}` : '')} ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="ds-select-trigger"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
      >
        <span className={'ds-select-value' + (selected ? '' : ' placeholder')}>{selected ? selected.label : placeholder}</span>
        <svg className="ds-select-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <ul className="ds-select-list" role="listbox" id={listId} ref={listRef} aria-label={ariaLabel}>
          {flat.map((option, index) => {
            const header = option.group && option.group !== lastGroup ? option.group : null;
            lastGroup = option.group;
            const isSelected = index === selectedIndex;
            return (
              <React.Fragment key={`${option.group || ''}:${option.value}`}>
                {header && <li className="ds-select-group" role="presentation">{header}</li>}
                <li
                  id={`${listId}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={option.disabled || undefined}
                  className={'ds-select-option' + (index === active ? ' active' : '') + (isSelected ? ' selected' : '') + (option.disabled ? ' disabled' : '')}
                  onPointerEnter={() => !option.disabled && setActive(index)}
                  onClick={() => choose(index)}
                >
                  <span>{option.label}</span>
                  {isSelected && <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                </li>
              </React.Fragment>
            );
          })}
        </ul>
      )}
    </div>
  );
}
