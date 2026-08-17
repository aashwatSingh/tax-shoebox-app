export function Wordmark({
  size = 28,
  monochrome = false,
}: {
  size?: number;
  monochrome?: boolean;
}) {
  const stamp = monochrome ? 'currentColor' : '#8B2E1F';
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        fontFamily: 'EB Garamond, Georgia, serif',
        fontSize: size,
        fontWeight: 600,
        letterSpacing: '-0.015em',
        color: 'currentColor',
        lineHeight: 1,
      }}
    >
      {/* Mark — a tiny shoebox with a stamp */}
      <svg
        width={size * 1.15}
        height={size * 0.95}
        viewBox="0 0 32 28"
        fill="none"
        aria-hidden="true"
      >
        {/* Box body */}
        <rect
          x="2.5"
          y="9"
          width="22"
          height="16"
          rx="1.5"
          stroke="currentColor"
          strokeWidth="2"
          fill="none"
        />
        {/* Lid */}
        <rect
          x="0.5"
          y="6"
          width="26"
          height="4"
          rx="1"
          fill="currentColor"
          transform="rotate(-3 13.5 8)"
        />
        {/* Stamp accent */}
        <rect x="22" y="13" width="8" height="6" fill={stamp} transform="rotate(-12 26 16)" />
      </svg>
      <span>Tax Shoebox</span>
    </span>
  );
}
