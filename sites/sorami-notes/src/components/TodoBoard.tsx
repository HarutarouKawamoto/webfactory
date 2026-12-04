import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Todo } from '../data/meetings';

interface Props {
  todos: Todo[];
  assignees: string[];
  meetingTitles: Record<string, string>;
}

const ALL = 'すべて';
const fmt = new Intl.NumberFormat('ja-JP');

export default function TodoBoard({ todos, assignees, meetingTitles }: Props) {
  const [done, setDone] = useState<Record<string, boolean>>(() => Object.fromEntries(todos.map((t) => [t.id, t.done])));
  const [filter, setFilter] = useState(ALL);
  // サーバー描画のHTMLでは操作を無効にしておき、ハイドレーション後に有効化する
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  const remaining = todos.filter((t) => !done[t.id]).length;
  const visible = useMemo(() => (filter === ALL ? todos : todos.filter((t) => t.assignee === filter)), [todos, filter]);

  return (
    <div>
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <label for="assignee-filter" class="block text-sm font-medium">
            担当者
          </label>
          <select
            id="assignee-filter"
            class="mt-1 rounded border border-slate-500 bg-white px-3 py-2"
            value={filter}
            disabled={!ready}
            onChange={(e) => setFilter((e.currentTarget as HTMLSelectElement).value)}
          >
            <option value={ALL}>{ALL}</option>
            {assignees.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
        <p class="text-sm">
          <span id="remaining-label" class="font-medium">
            未完了のToDo
          </span>
          <span aria-hidden="true">：</span>
          <output role="status" aria-label="未完了のToDo" class="ml-1 text-xl font-bold text-indigo-800">
            {`${fmt.format(remaining)}件`}
          </output>
          <span class="ml-1 text-slate-700">（全{fmt.format(todos.length)}件中）</span>
        </p>
      </div>

      {visible.length === 0 ? (
        <p class="mt-6 rounded border border-slate-200 bg-white p-4 text-slate-700">この担当者のToDoはありません</p>
      ) : (
        <ul class="mt-6 space-y-2">
          {visible.map((t) => {
            const inputId = `todo-${t.id}`;
            const isDone = !!done[t.id];
            return (
              <li key={t.id} class="flex items-start gap-3 rounded border border-slate-200 bg-white p-3">
                <input
                  id={inputId}
                  type="checkbox"
                  class="mt-1 h-5 w-5 accent-indigo-700"
                  checked={isDone}
                  disabled={!ready}
                  onChange={(e) => {
                    const checked = (e.currentTarget as HTMLInputElement).checked;
                    setDone((prev) => ({ ...prev, [t.id]: checked }));
                  }}
                />
                <div>
                  <label for={inputId} class={isDone ? 'text-slate-600 line-through' : 'font-medium'}>
                    {t.title}
                  </label>
                  <p class="text-sm text-slate-700">
                    担当：{t.assignee}
                    <span aria-hidden="true"> ／ </span>
                    会議：{meetingTitles[t.meetingId]}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
