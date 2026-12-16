import React from 'react';

/** شعار موشنا: زر تشغيل ووراه خطوط حركة، ليموني على غامق. */
export const LogoMark: React.FC<{size?: number}> = ({size = 38}) => (
  <svg className="logo-mark" width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="موشنا">
    <rect width="64" height="64" rx="16" fill="#c5ef43" />
    <path d="M14 22h14M11 32h17M14 42h14" stroke="#141a03" strokeWidth="5" strokeLinecap="round" opacity="0.45" />
    <path d="M34 19l16 13-16 13z" fill="#141a03" />
  </svg>
);

export const Badge: React.FC<{
  tone: 'ready' | 'demo' | 'soon' | 'off' | 'coral';
  children: React.ReactNode;
}> = ({tone, children}) => <span className={`badge ${tone}`}>{children}</span>;

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  small?: boolean;
  block?: boolean;
  loading?: boolean;
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  small = false,
  block = false,
  loading = false,
  className = '',
  children,
  disabled,
  ...rest
}) => (
  <button
    className={`btn ${variant} ${small ? 'small' : ''} ${block ? 'block' : ''} ${className}`}
    disabled={disabled || loading}
    aria-busy={loading || undefined}
    {...rest}
  >
    {loading ? <span className="spinner" aria-hidden="true" /> : null}
    {children}
  </button>
);

/** شريحة اختيار واحدة من مجموعة (مقاس/مدة/جودة). */
export const Chip: React.FC<{
  selected: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}> = ({selected, onClick, disabled, children}) => (
  <button type="button" className={`chip ${selected ? 'selected' : ''}`} aria-pressed={selected} disabled={disabled} onClick={onClick}>
    {children}
  </button>
);

/** مفتاح تشغيل بعنوان ووصف اختياري. */
export const Switch: React.FC<{
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}> = ({label, hint, checked, disabled, onChange}) => (
  <label className="switch-row">
    <span>
      <span style={{fontWeight: 800, display: 'block'}}>{label}</span>
      {hint ? <span className="small">{hint}</span> : null}
    </span>
    <span className="switch">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span className="track" aria-hidden="true" />
    </span>
  </label>
);

/** منزلق مستوى 0..1 بنسبة مئوية. */
export const VolumeSlider: React.FC<{
  label: string;
  value: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}> = ({label, value, disabled, onChange}) => (
  <label className="slider-row">
    <span className="slider-label">{label}</span>
    <input
      aria-label={label}
      type="range"
      min={0}
      max={100}
      value={Math.round(value * 100)}
      disabled={disabled}
      onChange={(event) => onChange(Number(event.target.value) / 100)}
    />
    <span className="slider-value mono">{Math.round(value * 100)}%</span>
  </label>
);

export const GenerationProgress: React.FC<{label: string; expected: string; onCancel?: () => void}> = ({
  label,
  expected,
  onCancel,
}) => {
  const [elapsed, setElapsed] = React.useState(0);
  React.useEffect(() => {
    const started = Date.now();
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 500);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="generation-progress" role="status" aria-live="polite">
      <div className="row between wrap">
        <strong style={{fontSize: 14.5}}>{label}</strong>
        <span className="small">
          {expected} · عدّى {elapsed} ثانية
        </span>
      </div>
      <div className="progress-track" aria-hidden="true">
        <div className="progress-fill indeterminate" />
      </div>
      <div className="skeleton" style={{height: 54}} aria-hidden="true" />
      {onCancel ? (
        <div>
          <Button variant="ghost" small onClick={onCancel}>
            إلغاء
          </Button>
        </div>
      ) : null}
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
    <span className="field-label">{label}</span>
    {children}
    {hint ? <span className="small">{hint}</span> : null}
  </div>
);

export const SectionTitle: React.FC<{title: string; subtitle?: string; badge?: React.ReactNode}> = ({
  title,
  subtitle,
  badge,
}) => (
  <div style={{marginBottom: 16}}>
    <div className="row wrap" style={{gap: 10}}>
      <h2>{title}</h2>
      {badge}
    </div>
    {subtitle ? (
      <p className="small" style={{marginTop: 6, fontSize: 14}}>
        {subtitle}
      </p>
    ) : null}
  </div>
);
