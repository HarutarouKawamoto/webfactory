interface Props {
  level: number;
  size?: 'sm' | 'md';
}

/** 難しさ3段階を、高さの違う3本の山形で示すメーター（装飾。値はテキストで隣に出す）。 */
export default function DifficultyMeter({ level, size = 'sm' }: Props) {
  const w = size === 'md' ? 54 : 42;
  const h = size === 'md' ? 24 : 18;
  return (
    <svg viewBox="0 0 42 18" width={w} height={h} aria-hidden="true" focusable="false" class="shrink-0">
      {[0, 1, 2].map((i) => {
        const top = 12 - i * 5;
        const x = i * 14;
        const on = i < level;
        return (
          <path
            key={i}
            d={`M${x + 1} 17 L${x + 6.5} ${top} L${x + 12} 17 Z`}
            fill={on ? 'var(--color-marker)' : 'none'}
            stroke={on ? 'var(--color-marker)' : 'var(--color-muted)'}
            stroke-width="1.4"
            stroke-linejoin="round"
          />
        );
      })}
    </svg>
  );
}
