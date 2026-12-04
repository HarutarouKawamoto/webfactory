---
name: draft-brief
description: Grill a person about a one-line site idea and write briefs/<id>.yaml that passes the brief schema. Use in a dev session (FACTORY_STAGE unset) when someone says "ブリーフ作りたい", "〇〇のサイト作りたい", "draft a brief", or gives a site idea without a brief. Never part of the automated line.
---

# Draft a brief (the step before the factory)

The brief is the factory's only hand-written input and the line between human intent and automated
work. This skill helps a person write one; it does **not** decide for them. The output is a file the
person reads and commits. Once committed, `npm run factory -- new <id>` takes over unattended.

- Contract: `factory/src/schema/brief.ts` (do not change it to fit a brief — change the brief).
- Examples of the house style: `briefs/*.yaml`. Read two of the same archetype before drafting.
- Only write `briefs/<id>.yaml`. Never touch `sites/`, never run `factory new`.

## 1. Read before asking

From the person's one line, guess the archetype and read `.claude/skills/archetype-<name>/SKILL.md`
and the existing briefs of that archetype. Ask only what you cannot infer.

| archetype    | when                                                          |
| ------------ | ------------------------------------------------------------- |
| `landing`    | one page that wants one action (sign up, register); A/B is OK |
| `micro-tool` | one calculation / conversion / quiz, no backend               |
| `catalog`    | many items from one data set, filter + detail page per item   |
| `prototype`  | a clickable flow over dummy data to test an idea              |

## 2. Grill: one round, at most 6 questions

Ask in Japanese, numbered, each with 2–3 concrete options so the person can answer in one word.
Skip questions the one-liner already answers. Cover, in this order:

1. **Archetype and success** — what single outcome means it worked? (申込が増える／計算が一瞬で済む／探せる／流れを確かめる)
2. **Audience and scene** — who opens it, where, in what mood? (例：週末にタップルームへ行く人 vs 法人ギフト担当)
3. **Must-haves** — what the visitor must be able to see or do. Propose 4–6 candidates from the
   archetype skill and let them pick, cut, or add.
4. **The unhappy path** — 0 results? bad input? sold out / already lent? (every brief needs at least one)
5. **Tone and look** — the feel in words _plus_ a visual hint: colour/material/era/reference mood.
   (例：職人気質で無骨、黒板と真鍮 vs ポップで親しみやすい、パステルとイラスト). This is what keeps the
   implementer away from generic defaults, so do not accept just "おしゃれ".
6. **Content facts** — numbers that must be exact (prices, dates, counts) and what must be fictional.

If an answer is vague, ask one follow-up on that point only. Then draft.

## 3. Draft the YAML

Keep it 12–20 lines like the existing briefs. First line: a `#` comment naming the archetype and
"Fictional …". Field rules:

- `id`: lowercase, hyphens, 2–41 chars; the file name is `briefs/<id>.yaml`. Check it is not taken.
- `goal`: one sentence, outcome first. For `variants: 2`, name what A and B each lead with.
- `tone`: feel + visual hint in one line (例：`落ち着いた手仕事の温かさ。生成りの紙と焦げ茶、余白多め`).
- `content`: exact facts and counts; say which names are fictional.
- `notes`: only what the spec AI cannot infer (e.g. `計算ロジックは純粋関数にして、単体テストの対象にする`
  for micro-tools, extra visual direction that did not fit in `tone`).
- `variants`: only on `landing`, 2 or 3.

### Writing `must` (the part the factory checks hardest)

Each item is copied **verbatim** into the spec's `covers`, and the spec lint reads its wording. So:

- **One observable behaviour per item.** Split "〜でき、〜がわかる" unless the second half is the
  proof of the first (`種類で絞り込め、表示中の件数がわかる` is fine; two features are not).
- **Observable words only.** Not "見やすい／わかりやすい／魅力的" — say what appears or happens.
- **Numbers, not "いくつか".** `5件以上`, `2か所以上`, `3桁区切り`.
- **Use the lint's trigger words on purpose:** `最初の画面` means the spec must check it is in the
  viewport; `開閉` means it must prove open _and_ close. Use them only when you mean that.
- **At least one unhappy-path item** (`0件のときは…`, `〜のときは計算せず、理由を表示する`).
- **A/B landings** need `A案とB案で見出しと最初の画面の訴求が異なる`.
- **Prototypes** need `すべての画面に「ダミーデータによる試作」であることを表示する`.
- Nothing a static site cannot do (real payment, login, sending mail) — fake it in a prototype or drop it.
- No real company names or marks anywhere (constitution rule).

## 4. Check and hand over

1. Write `briefs/<id>.yaml`.
2. Run `npm run factory -- validate <id>`. Success for a new brief is the line `✅ briefs/<id>.yaml`
   followed by `spec.json … not written yet` — that second error is expected. Any error about the
   brief itself: fix and re-run.
3. Show the person the file and, under it, a short list: each `must` you **proposed** (rather than
   heard from them) marked `(提案)`. Ask them to keep or cut each one — the brief is their intent,
   and a must they did not choose becomes a locked test they did not approve.
4. Stop there. Committing the brief and running `npm run factory -- new <id>` are the person's call.
