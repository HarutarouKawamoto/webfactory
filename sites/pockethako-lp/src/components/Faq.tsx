import type { FaqItem } from '../data/content';

interface Props {
  items: FaqItem[];
  idPrefix: string;
}

/**
 * よくある質問の静的マークアップ（サーバーで HTML にするだけ。client:* は付けない）。
 * 質問は button（aria-expanded）、答えは hidden で閉じる。開閉は FaqSection.astro の
 * モジュールスクリプトが受け持つ — ハイドレーション待ちで押しても開かない、という空振りがない。
 */
export default function Faq({ items, idPrefix }: Props) {
  return (
    <ul class="divide-y divide-line border-y border-line" data-faq>
      {items.map((item, i) => {
        const answerId = `${idPrefix}-a${i + 1}`;
        return (
          <li key={item.q}>
            <h3 class="m-0">
              <button
                type="button"
                class="group flex w-full items-center justify-between gap-4 py-5 text-left text-base font-bold sm:text-lg"
                aria-expanded="false"
                aria-controls={answerId}
              >
                <span>{item.q}</span>
                <svg
                  viewBox="0 0 24 24"
                  width="24"
                  height="24"
                  aria-hidden="true"
                  focusable="false"
                  class="shrink-0 transition-transform duration-200 group-aria-expanded:rotate-45"
                >
                  <circle cx="12" cy="12" r="11" fill="var(--color-leaf-soft)" />
                  <path d="M12 7v10M7 12h10" stroke="var(--color-leaf)" stroke-width="2.2" stroke-linecap="round" />
                </svg>
              </button>
            </h3>
            <p id={answerId} hidden class="pr-10 pb-5 text-muted">
              {item.a}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
