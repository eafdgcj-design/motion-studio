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

export const GenerationProgress: React.FC<{label: string; expected: string; onCancel?: () => void}> = ({label, expected, onCancel}) => {
  const [elapsed, setElapsed] = React.useState(0);
  React.useEffect(() => {
    const started = Date.now();
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 500);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="generation-progress" role="status" aria-live="polite">
      <div className="row between" style={{gap: 10, flexWrap: 'wrap'}}>
        <strong style={{fontSize: 14}}>{label}</strong>
        <span className="small">{expected} · عدّى {elapsed} ثانية</span>
      </div>
      <div className="progress-track" aria-hidden="true"><div className="progress-fill indeterminate" /></div>
      {onCancel ? <Button variant="ghost" small onClick={onCancel}>إلغاء</Button> : null}
    </div>
  );
};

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
