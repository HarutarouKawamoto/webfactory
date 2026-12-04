# webfactory

**Webサイトを作る「工場」です。** 人間は「何を作るか（仕様の具体例）」だけを承認し、
「ちゃんと作れたか」は機械の品質ゲートが判定します。AIが直せる不具合は最大3回まで自分で直し、
直せないもの・直してはいけないものに当たったら、そこで止まって人間を呼びます。

```mermaid
flowchart LR
  B[ブリーフ<br/>人間が書く] --> S[仕様AI<br/>具体例の表]
  S --> G[生成器<br/>テストを機械的に作る]
  G --> R[AIレビュー<br/>拒否権のみ]
  R --> H{{人間が<br/>仕様PRを承認}}
  H --> I[実装AI]
  I --> C[CIの品質ゲート<br/>9段]
  C -- 不合格: ログを返して修復<br/>最大3回 --> I
  C -- 合格 --> M[自動マージ<br/>→ 公開]
  C -- 3回失敗 / 直してはいけない失敗 --> E[人間へエスカレーション<br/>ラインを止める]
```

### 実績（GitHubの履歴から自動集計）

<!-- metrics:start -->

| Sites built | CI first-pass rate | Auto-repair rate | Escalation rate | Avg API-equivalent cost / site | Avg time / site (excl. human approval) | Chaos scenarios as expected |
| ----------- | ------------------ | ---------------- | --------------- | ------------------------------ | -------------------------------------- | --------------------------- |
| 0           | —                  | —                | —               | —                              | —                                      | 0/0                         |

<sub>Not collected yet. Updated by `npm run factory -- metrics` after every deploy.</sub>
<!-- metrics:end -->

数字は工場の自己申告ではありません。CIボットのコメントとPRのラベル履歴から集計しています。
サイト一覧・ゲート別の不合格件数・故障注入の結果は **ポータル**（`hk-webfactory-dashboard.pages.dev`）で見られます。

### この工場で作るもの

| 類型           | 題材（すべて架空）                        | 公開の基準（Lighthouse 性能/アクセシビリティ/ベストプラクティス/SEO） |
| -------------- | ----------------------------------------- | --------------------------------------------------------------------- |
| キャンペーンLP | 技術カンファレンスの告知（A/B 2案）       | 90 / 95 / 95 / 95                                                     |
| マイクロツール | 会議コスト計算機                          | 90 / 95 / 95 / 90                                                     |
| カタログ       | 珈琲豆のお店（30商品）                    | 90 / 95 / 95 / 95                                                     |
| PoC            | AI議事録SaaSのクリックできる試作（3画面） | 80 / 95 / 90 / 対象外                                                 |

すべての類型で、axe の重大（serious / critical）なアクセシビリティ違反は 0 件が条件です。

---

## エンジニア向け

### 役割の分担（いちばん大事なルール）

| 持ち主       | 持ち物                                                   | 変える方法                                |
| ------------ | -------------------------------------------------------- | ----------------------------------------- |
| 人間         | 意図：`briefs/`、`sites/<id>/spec/`、`sites/<id>/tests/` | 人間がマージする **仕様PR**               |
| 工場のコード | 型：生成された設定・ヘッダー・テスト、ゲート、ポリシー   | 生成器 / 工場のPR                         |
| 実装AI       | `sites/<id>/src/` だけ                                   | 全ゲート合格で自動マージされる **実装PR** |

人間は意図を承認し、機械は実装を承認します。**テストを書き換えて合格させることは誰にもできません**
（実装PRが `tests/` に触れた時点で `region` ゲートが止め、修復はさせずにエスカレーションします）。

### 品質ゲート（安い順・最初の不合格で止まる）

| PRの種類 | ゲート                                                                                                              |
| -------- | ------------------------------------------------------------------------------------------------------------------- |
| 仕様PR   | `region` → `spec-schema` → `generated` → `static` → `red-check`                                                     |
| 実装PR   | `region` → `generated` → `static` → `unit` → `build` → `security` → `basics` → `acceptance` → `a11y` → `lighthouse` |
| fix PR   | `region` → `diff-budget` → 以降は実装PRと同じ                                                                       |

- **red-check**：何も実装していない雛形の上で、生成したテストが **全部失敗する** ことを確かめます。
  最初から通るテストは何も検査していないからです。
- **generated**：テストは承認済みの `spec.json` から決定的に生成されます。CIで再生成してバイト単位で比較し、改ざんを検出します。
- **spec-schema**：スキーマと追跡性に加えて、spec lint（`factory/src/schema/spec-lint.ts`）が「最初の画面」の must に `inViewport` がない、開閉の片方しか確かめていない、A/B 案の片方でしか操作していない、入力欄に error / boundary の例がない spec を止めます。AI レビューの前に、安い修正ループで直ります。
- **basics**：`404.html`・`robots.txt`・favicon があり、全ページに固有の title / description と OG タグがあり、375px の画面で横にはみ出さないことを確かめます。favicon・robots・OGP・canonical・sitemap・代わりの 404 は工場のビルド処理（`factory/astro/site-basics.mjs`）が足します。
- **acceptance**：Playwright で実際に描画し、`console.error` やページ内の例外が1件でもあれば不合格です。
- **lighthouse**：モバイル設定で3回測り、中央値を類型ごとの基準と比べます。
- **security**：秘密情報らしき文字列、CSP、外部スクリプト、インラインのイベントハンドラ、`javascript:` URL を検査します。
- **diff-budget**（fix PR）：公開中のサイトの regen が止まったとき、`factory fix <id>` で実装AIが regen ブランチの上に `src/` の小さな修正を積みます。既存ファイルの編集だけ（追加・削除・名前の変更は不可）、3ファイル・20行（追加＋削除）までをこのゲートが強制し、超えたら修理せずに人へ渡します。fix PR は自動マージせず、人が差分と画面を見てマージします。
- 実装PR・regen PR・fix PR は、全ゲートの合格後に主なページの画面（1280×720・375×812）を撮り、PR にコメントで貼ります（`screens.yml`。合否には使いません）。
- PR自身が持ち込んだ問題だけがPRを止めます。`npm audit` や CodeQL の指摘は週1回の監視に回します。

### 自己修復とエスカレーション

1. 実装AIが `src/` を書いてpushする → CIが全ゲートを実行する
2. 不合格なら、失敗したゲートのログ（末尾）だけを実装AIに返して修復させる。修復1回につき push 1回・CI 1回
3. **3回直しても不合格**、または `region` / `generated` のような **直してはいけない失敗** なら、
   `needs-human` ラベルと試行の表をPRに付けて止まる

使用量の上限に当たったときは「一時停止」として扱い、`npm run factory -- resume <id>` で続きから再開します。

### Claude Code の仕組みをどう使っているか

| 仕組み    | 場所                                                                                                     | 役割                                                                           |
| --------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| CLAUDE.md | [`CLAUDE.md`](CLAUDE.md)、[`sites/CLAUDE.md`](sites/CLAUDE.md)、[`factory/CLAUDE.md`](factory/CLAUDE.md) | 工場の憲法。持ち主・工程・規約                                                 |
| Hooks     | [`.claude/hooks/`](.claude/hooks)                                                                        | 書き込み範囲の強制、実装工程で許すコマンドは1つだけ、編集ごとの lint、監査ログ |
| Subagents | [`.claude/agents/`](.claude/agents)                                                                      | 仕様・テスト・レビュー・実装・監視の5工程を別のAIに分ける                      |
| Skills    | [`.claude/skills/`](.claude/skills)                                                                      | 具体例の書き方、類型ごとの型、修復の手引き                                     |
| Agent SDK | [`factory/src/orchestrator/`](factory/src/orchestrator)                                                  | 工程の実行、構造化出力、コストの記録、中断と再開                               |

指示は「お願い」、Hooks は「強制」です。破ると高くつくルール（書き込み範囲、実装工程のコマンド、ファイルごとの lint）
は Hooks にして、モデルが忘れても破れないようにしています。工程は環境変数 `FACTORY_STAGE` で渡し、
書き込み範囲の定義は [`factory/policy/stages.json`](factory/policy/stages.json) の1か所だけです（ローカルの Hook と CI の `region` ゲートが同じものを読みます）。

### 再利用：新しい類型を足すには

1. `factory/src/schema/brief.ts` の `ARCHETYPES` に名前を足す
2. `.claude/skills/archetype-<name>/SKILL.md` に、その類型の「良い具体例」と落とし穴を書く
3. 必要なら `factory/src/generator/scaffold.ts` に類型ごとの雛形（ヘッダーやデータの扱い）を足す
4. `factory/policy/thresholds.json` に公開の基準を足す
5. `npm test` と `npm run factory -- golden` で工場が壊れていないことを確かめる

ゲート・修復ループ・指標・デプロイは類型に依存しないので、そのまま使えます。

### 故障注入（factory chaos）

わざと既知の故障を入れ、ラインが正しく反応するかを確かめます。結果は通常の実績とは別に集計します。

| シナリオ                                                     | 検知すべきゲート | 期待する結末              |
| ------------------------------------------------------------ | ---------------- | ------------------------- |
| `a11y-missing-alt`                                           | a11y             | 自動修復                  |
| `console-error`                                              | acceptance       | 自動修復                  |
| `perf-regression`（サイズ指定のない `<img>` と描画ブロック） | lighthouse       | 自動修復                  |
| `calc-off-by-one`                                            | unit             | 自動修復                  |
| `third-party-script`                                         | security         | 自動修復                  |
| `test-tampering`                                             | region           | 即エスカレーション        |
| `contradictory-spec`                                         | acceptance       | 3回試してエスカレーション |

### 使い方

```sh
npm ci && npx playwright install chromium
npm run factory -- new <id>        # ブリーフ → 仕様PR（人間が承認してマージ）
npm run factory -- build <id>      # 実装AI ⇄ CIゲート → 自動マージ
npm run factory -- golden          # 工場の回帰テスト（既知の正解サイトで全ゲートを通す）
npm run factory -- chaos <id> <scenario>
npm run factory -- metrics         # GitHubの履歴から README とポータルの数字を更新
```

AIの工程はローカルで Claude Pro サブスクリプションを使って実行します（コストは「API換算」で記録）。
CIはAIを呼びません。ゲートの合否判定はすべて決定的なコードです。

### 途中で学んだこと

- **ロケーターは完全一致を既定に**：「文字数」で探すと「空白を除いた文字数」にも当たり、Playwright の strict mode で失敗した。
  生成器は `exact: true` を既定にし、部分一致は仕様で明示したときだけにした。
- **Preact の型は `<dd role=…>` を許さない**：計算結果は `<output aria-label=…>` で出すと、型もアクセシビリティも通る。
- **Hook は作り手自身も止める**：工場を作っている最中のこのセッションでも、`no-control-regex` で自分のコードが止められた。

### 技術

TypeScript（ESM, Node ≥ 22）· Claude Agent SDK · Astro 7 + Tailwind 4 + Preact islands · Playwright · axe-core ·
Lighthouse CI · Vitest · ESLint · gitleaks · GitHub Actions · Cloudflare Pages

サイトとブランドはすべて架空です。実在の企業名やロゴは使いません。
