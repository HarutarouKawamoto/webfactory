import { useState } from 'preact/hooks';
import type { FaqItem } from '../data/content';

interface Props {
  items: FaqItem[];
}

export default function Faq({ items }: Props) {
  const [open, setOpen] = useState<boolean[]>(() => items.map(() => false));

  const toggle = (index: number) => {
    setOpen((prev) => prev.map((v, i) => (i === index ? !v : v)));
  };

  return (
    <ul class="divide-y divide-line border-y border-line">
      {items.map((item, i) => {
        const isOpen = open[i] ?? false;
        const answerId = `faq-answer-${i + 1}`;
        return (
          <li key={item.q}>
            <h3 class="font-round text-base font-bold md:text-lg">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={answerId}
                onClick={() => toggle(i)}
                class="flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-ink hover:text-sun-deep"
              >
                <span>{item.q}</span>
                <svg
                  viewBox="0 0 24 24"
                  width="24"
                  height="24"
                  aria-hidden="true"
                  focusable="false"
                  class={`shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-45' : ''}`}
                >
                  <circle cx="12" cy="12" r="11" fill="var(--color-butter)" />
                  <path d="M12 7v10M7 12h10" stroke="var(--color-sun)" stroke-width="2.2" stroke-linecap="round" />
                </svg>
              </button>
            </h3>
            <p id={answerId} hidden={!isOpen} class="pb-5 pl-1 text-muted">
              {item.a}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
