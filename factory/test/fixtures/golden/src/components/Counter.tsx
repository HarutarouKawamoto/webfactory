import { useState } from 'preact/hooks';
import { countText } from '../lib/count';

export default function Counter() {
  const [text, setText] = useState('');
  const { chars, noSpaces, lines } = countText(text);
  return (
    <div class="space-y-6">
      <div>
        <label for="text" class="block font-medium text-slate-800">
          文章
        </label>
        <textarea
          id="text"
          rows={8}
          class="mt-2 w-full rounded-lg border border-slate-400 p-3 text-slate-900"
          value={text}
          onInput={(e) => setText((e.target as HTMLTextAreaElement).value)}
        />
      </div>
      <dl class="grid grid-cols-3 gap-4 text-center">
        <Stat label="文字数" value={chars} />
        <Stat label="空白を除いた文字数" value={noSpaces} />
        <Stat label="行数" value={lines} />
      </dl>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div class="rounded-lg bg-slate-100 p-4">
      <dt class="text-sm text-slate-700">{label}</dt>
      <dd class="text-3xl font-bold text-slate-900">
        <output aria-label={label}>{value}</output>
      </dd>
    </div>
  );
}
