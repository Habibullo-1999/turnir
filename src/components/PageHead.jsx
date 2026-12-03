import React from 'react';
import { iconClass } from '../utils/sportTheme.js';

// Крупный заголовок страницы в стиле главной: значок, надзаголовок, название,
// подпись и необязательные действия справа.
export default function PageHead({ icon, eyebrow, title, sub, status, actions, accent }) {
  return (
    <section className="page-head" style={accent ? { '--accent': accent } : undefined}>
      {icon && <span className={iconClass('page-head-icon', icon)} aria-hidden="true">{icon}</span>}
      <div className="page-head-body">
        {(eyebrow || status) && (
          <div className="page-head-eyebrow">
            {eyebrow}{eyebrow && status ? ' ' : ''}{status}
          </div>
        )}
        <h2 className="page-head-title">{title}</h2>
        {sub && <div className="page-head-sub">{sub}</div>}
      </div>
      {actions && <div className="page-head-actions">{actions}</div>}
    </section>
  );
}
