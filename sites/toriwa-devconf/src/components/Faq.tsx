import { useEffect, useState } from 'preact/hooks';
import type { FaqItem } from '../data/event';

interface Props {
  items: FaqItem[];
}

export default function Faq({ items }: Props) {
  // Buttons stay disabled until hydration so an early click is never silently lost.
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState<boolean[]>(() => items.map(() => false));

  useEffect(() => {
    setReady(true);
  }, []);

  const toggle = (index: number) => {
    setOpen((prev) => prev.map((v, i) => (i === index ? !v : v)));
  };

  return (
    <ul class="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
      {items.map((item, i) => {
        const isOpen = open[i] ?? false;
        const answerId = `faq-answer-${i}`;
        return (
          <li key={item.q}>
            <h3 class="m-0">
              <button
                type="button"
                id={`faq-question-${i}`}
                aria-expanded={isOpen ? 'true' : 'false'}
                aria-controls={answerId}
                disabled={!ready}
                onClick={() => toggle(i)}
                class="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-base font-semibold text-slate-900 hover:bg-slate-50 focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-indigo-700"
              >
                {item.q}
                <span aria-hidden="true" class="shrink-0 text-xl leading-none text-indigo-700">
                  {isOpen ? '−' : '+'}
                </span>
              </button>
            </h3>
            <div id={answerId} hidden={!isOpen} class="px-5 pb-5">
              <p class="text-slate-700">{item.a}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
