interface Props {
  category: string;
  class?: string;
}

/** Decorative pictogram per equipment category. Drawn with currentColor. */
export default function CategoryIcon({ category, class: cls = '' }: Props) {
  return (
    <svg
      viewBox="0 0 32 32"
      width="28"
      height="28"
      class={cls}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      {category === 'ノートPC' && (
        <>
          <rect x="7" y="8" width="18" height="12" rx="1.5" />
          <path d="M4 24h24l-2-4H6z" />
        </>
      )}
      {category === 'カメラ' && (
        <>
          <path d="M5 11h5l2-3h8l2 3h5v13H5z" />
          <circle cx="16" cy="17" r="4.5" />
        </>
      )}
      {category === 'プロジェクター' && (
        <>
          <rect x="4" y="11" width="24" height="11" rx="2" />
          <circle cx="21" cy="16.5" r="3" />
          <path d="M7 22v3M25 22v3M8 15h6" />
        </>
      )}
      {category === 'タブレット' && (
        <>
          <rect x="8" y="4" width="16" height="24" rx="2" />
          <path d="M14 24h4" />
        </>
      )}
    </svg>
  );
}
