type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hideLabel?: boolean;
  disabled?: boolean;
};

export function Toggle({ checked, onChange, label, hideLabel, disabled }: Props) {
  return (
    <label className="ts-toggle" style={{ opacity: disabled ? 0.5 : 1 }}>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={hideLabel ? label : undefined}
      />
      <span className="ts-toggle-track" aria-hidden="true">
        <span className="ts-toggle-thumb" />
      </span>
      {!hideLabel && <span>{label}</span>}
    </label>
  );
}
