export function ReceiptIllustration({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 280 380"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Stylized business receipt"
    >
      <defs>
        {/* Subtle paper grain inside the receipt */}
        <pattern id="rcptGrain" width="3" height="3" patternUnits="userSpaceOnUse">
          <rect width="3" height="3" fill="#FBF7EE" />
          <circle cx="1" cy="1" r="0.3" fill="#0E1414" opacity="0.04" />
        </pattern>

        {/* Drop shadow */}
        <filter id="rcptShadow" x="-20%" y="-10%" width="140%" height="120%">
          <feDropShadow dx="0" dy="8" stdDeviation="12" floodOpacity="0.08" />
        </filter>
      </defs>

      {/* Receipt body (slightly tilted) */}
      <g transform="translate(20 10) rotate(-3 130 180)" filter="url(#rcptShadow)">
        {/* Background paper */}
        <rect
          x="0"
          y="0"
          width="240"
          height="350"
          fill="url(#rcptGrain)"
          stroke="#D9D2C2"
          strokeWidth="1"
          rx="2"
        />

        {/* Vendor heading */}
        <text
          x="120"
          y="38"
          textAnchor="middle"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="14"
          fontWeight="700"
          fill="#0E1414"
          letterSpacing="2"
        >
          BLUE BOTTLE
        </text>
        <text
          x="120"
          y="56"
          textAnchor="middle"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="9"
          fill="#7A7F7A"
          letterSpacing="1.5"
        >
          MISSION ST · SF
        </text>
        <text
          x="120"
          y="72"
          textAnchor="middle"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="9"
          fill="#7A7F7A"
          letterSpacing="1"
        >
          11 / 14 / 26   09:42 AM
        </text>

        {/* Horizontal rule */}
        <line x1="20" y1="92" x2="220" y2="92" stroke="#0E1414" strokeWidth="1" />

        {/* Line items */}
        <g fontFamily="IBM Plex Mono, monospace" fontSize="11" fill="#0E1414">
          <text x="20" y="118">Cortado</text>
          <text x="220" y="118" textAnchor="end">5.25</text>

          <text x="20" y="142">Croissant</text>
          <text x="220" y="142" textAnchor="end">4.50</text>

          <text x="20" y="166">Cold brew (M)</text>
          <text x="220" y="166" textAnchor="end">5.75</text>

          <text x="20" y="190">Tip</text>
          <text x="220" y="190" textAnchor="end">3.10</text>
        </g>

        {/* Sub-rule + total */}
        <line
          x1="20"
          y1="210"
          x2="220"
          y2="210"
          stroke="#D9D2C2"
          strokeWidth="1"
          strokeDasharray="2 3"
        />

        <text
          x="20"
          y="234"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="11"
          fill="#7A7F7A"
        >
          SUBTOTAL
        </text>
        <text
          x="220"
          y="234"
          textAnchor="end"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="11"
          fill="#0E1414"
        >
          15.50
        </text>

        <text
          x="20"
          y="252"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="11"
          fill="#7A7F7A"
        >
          TAX
        </text>
        <text
          x="220"
          y="252"
          textAnchor="end"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="11"
          fill="#0E1414"
        >
          1.40
        </text>

        <line x1="20" y1="266" x2="220" y2="266" stroke="#0E1414" strokeWidth="1.5" />

        <text
          x="20"
          y="290"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="13"
          fontWeight="700"
          fill="#0E1414"
          letterSpacing="1"
        >
          TOTAL
        </text>
        <text
          x="220"
          y="290"
          textAnchor="end"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="14"
          fontWeight="700"
          fill="#0E1414"
        >
          $16.90
        </text>

        {/* Thank-you footer */}
        <text
          x="120"
          y="320"
          textAnchor="middle"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="8"
          fill="#7A7F7A"
          letterSpacing="2"
        >
          THANK YOU
        </text>

        {/* Tear-off bottom edge — zigzag */}
        <path
          d="M 0 350 L 8 343 L 16 350 L 24 343 L 32 350 L 40 343 L 48 350 L 56 343 L 64 350 L 72 343 L 80 350 L 88 343 L 96 350 L 104 343 L 112 350 L 120 343 L 128 350 L 136 343 L 144 350 L 152 343 L 160 350 L 168 343 L 176 350 L 184 343 L 192 350 L 200 343 L 208 350 L 216 343 L 224 350 L 232 343 L 240 350 L 240 360 L 0 360 Z"
          fill="#F5F1E8"
        />
      </g>

      {/* Stamp overlay - "FILED" diagonal */}
      <g transform="translate(176 232) rotate(-12)">
        <rect
          x="0"
          y="0"
          width="78"
          height="40"
          fill="none"
          stroke="#8B2E1F"
          strokeWidth="2"
          opacity="0.85"
        />
        <text
          x="39"
          y="18"
          textAnchor="middle"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="10"
          fontWeight="700"
          fill="#8B2E1F"
          letterSpacing="2"
          opacity="0.85"
        >
          FILED
        </text>
        <text
          x="39"
          y="32"
          textAnchor="middle"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="7"
          fill="#8B2E1F"
          letterSpacing="1"
          opacity="0.85"
        >
          LINE 24b
        </text>
      </g>
    </svg>
  );
}
