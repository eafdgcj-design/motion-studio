import React from 'react';

export const Badge: React.FC<{tone: 'ready' | 'demo' | 'soon' | 'off'; children: React.ReactNode}> = ({tone, children}) => (
  <span className={`badge ${tone}`}>{children}</span>
);

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  small?: boolean;
};

export const Button: React.FC<ButtonProps> = ({variant = 'secondary', small = false, className = '', ...rest}) => (
  <button className={`btn ${variant} ${small ? 'small' : ''} ${className}`} {...rest} />
);

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}> = ({children, className = '', style}) => (
  <div className={`card ${className}`} style={style}>
    {children}
  </div>
);

export const Field: React.FC<{label: string; hint?: string; children: React.ReactNode; className?: string}> = ({
  label,
  hint,
  children,
  className = '',
}) => (
  <div className={`field ${className}`}>
    <label>{label}</label>
    {children}
    {hint ? <span className="small">{hint}</span> : null}
  </div>
);

export const SectionTitle: React.FC<{title: string; subtitle?: string; badge?: React.ReactNode}> = ({
  title,
  subtitle,
  badge,
}) => (
  <div className="row between" style={{marginBottom: 14}}>
    <div>
      <div className="row" style={{gap: 10}}>
        <h2>{title}</h2>
        {badge}
      </div>
      {subtitle ? <p className="small" style={{marginTop: 6}}>{subtitle}</p> : null}
    </div>
  </div>
);
