interface Props {
  dark?: boolean
}

/** A fanned deck with one card pulled up: the pick. */
export function RiffleIcon({ dark }: Props) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <rect width="120" height="120" fill={dark ? '#17142B' : '#DCD8F5'} />
      <g transform="translate(60 124)">
        <rect x="-21" y="-82" width="42" height="80" rx="7" fill="#E9652B" transform="rotate(-38)" />
        <rect x="-21" y="-82" width="42" height="80" rx="7" fill="#0A7A73" transform="rotate(38)" />
        <rect x="-21" y="-88" width="42" height="80" rx="7" fill="#2450D6" transform="rotate(-19)" />
        <rect x="-21" y="-88" width="42" height="80" rx="7" fill="#8C2C6E" transform="rotate(19)" />
        <rect x="-23" y="-106" width="46" height="96" rx="8" fill="#F5B921" />
        <rect x="-14" y="-95" width="14" height="5" rx="2.5" fill="#211800" />
      </g>
    </svg>
  )
}

/** One colour flooding over another, forming an R's bowl and leg. */
export function FloodIcon({ dark }: Props) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <rect width="120" height="120" fill={dark ? '#0E0F12' : '#F5B921'} />
      <path
        d="M34 0H72a35 35 0 0 1 14 67L112 120H76L54 72V120H34Z"
        fill={dark ? '#F5B921' : '#16130A'}
      />
      <circle cx="68" cy="36" r="13" fill={dark ? '#0E0F12' : '#F5B921'} />
    </svg>
  )
}

/** A shelf label with the winning tick where the price would be. */
export function ShelfIcon({ dark }: Props) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <rect width="120" height="120" fill={dark ? '#0F1518' : '#12333D'} />
      <rect y="24" width="120" height="9" fill={dark ? '#2B3A41' : '#2F6472'} />
      <rect x="16" y="29" width="88" height="66" rx="6" fill="#FFE11A" />
      <path
        d="M36 62 53 78 84 46"
        fill="none"
        stroke="#111"
        strokeWidth="13"
        strokeLinecap="square"
      />
    </svg>
  )
}
