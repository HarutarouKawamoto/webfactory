import { test, expect } from '../../../../factory/testing/fixtures';

test('extra: 所要時間が短い順で、カードのDOM順が所要時間の昇順（先頭4件と末尾）になる', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: '並び順', exact: true }).selectOption('所要時間が短い順');
  await expect(page.getByRole('status', { name: '並べ替えの結果', exact: true })).toHaveText(
    '所要時間が短い順で表示中（先頭：汐音山）',
  );
  const cards = page.getByRole('article');
  await expect(cards).toHaveCount(15);
  // 55分, 70分, 75分, 85分 … 最後は 360分
  await expect(cards.nth(0)).toHaveAccessibleName('汐音山');
  await expect(cards.nth(1)).toHaveAccessibleName('ゆすげ池の森');
  await expect(cards.nth(2)).toHaveAccessibleName('花見台めぐり');
  await expect(cards.nth(3)).toHaveAccessibleName('椿ヶ丘ぐるり');
  await expect(cards.nth(14)).toHaveAccessibleName('笹目峠越え');
});

test('extra: 登りが少ない順のあとにエリアで絞ると、並び順を保ったまま先頭が入れ替わる', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: '並び順', exact: true }).selectOption('登りが少ない順');
  await page.getByRole('combobox', { name: 'エリア', exact: true }).selectOption('霧原高原');
  await expect(page.getByRole('status', { name: '表示中の件数', exact: true })).toHaveText('5件');
  await expect(page.getByRole('status', { name: '並べ替えの結果', exact: true })).toHaveText(
    '登りが少ない順で表示中（先頭：ゆすげ池の森）',
  );
  const cards = page.getByRole('article');
  await expect(cards).toHaveCount(5);
  // 95m, 140m, 430m, 520m, 860m
  await expect(cards.nth(0)).toHaveAccessibleName('ゆすげ池の森');
  await expect(cards.nth(1)).toHaveAccessibleName('花見台めぐり');
  await expect(cards.nth(2)).toHaveAccessibleName('朝霧尾根');
  await expect(cards.nth(3)).toHaveAccessibleName('風見平');
  await expect(cards.nth(4)).toHaveAccessibleName('天鳴岳');
});

test('extra: 0件のとき並べ替えの結果は「<並び順>で表示中（該当なし）」になる', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'エリア', exact: true }).selectOption('笹目渓谷');
  await page.getByRole('combobox', { name: '難しさ', exact: true }).selectOption('ふつう');
  await expect(page.getByRole('status', { name: '並べ替えの結果', exact: true })).toHaveText(
    'おすすめ順で表示中（該当なし）',
  );
  await page.getByRole('combobox', { name: '並び順', exact: true }).selectOption('所要時間が短い順');
  await expect(page.getByRole('status', { name: '並べ替えの結果', exact: true })).toHaveText(
    '所要時間が短い順で表示中（該当なし）',
  );
  await expect(page.getByRole('article')).toHaveCount(0);
});

test('extra: 「条件をリセット」後は難しさも「すべて」に戻り、エリアだけで絞ると件数がエリア単独の値になる', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'エリア', exact: true }).selectOption('笹目渓谷');
  await page.getByRole('combobox', { name: '難しさ', exact: true }).selectOption('ふつう');
  await page.getByRole('button', { name: '条件をリセット', exact: true }).click();
  await expect(page.getByRole('status', { name: '表示中の件数', exact: true })).toHaveText('15件');
  await expect(page.getByRole('button', { name: '条件をリセット', exact: true })).toBeHidden();
  await page.getByRole('combobox', { name: 'エリア', exact: true }).selectOption('千鳥浜丘陵');
  await expect(page.getByRole('status', { name: '表示中の件数', exact: true })).toHaveText('6件');
  await expect(page.getByRole('status', { name: '並べ替えの結果', exact: true })).toHaveText(
    'おすすめ順で表示中（先頭：汐音山）',
  );
});

test('extra: キーボードだけで詳細リンクを開け、ひよどり尾根の詳細が「3時間」・立ち寄り4件・0.0kmの記録点で出る', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'ひよどり尾根の詳細を見る', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp('^[a-z]+://[^/]+\\/courses\\/chidori-hiyodori-one\\/(?:[?#].*)?$'));
  await expect(page).toHaveTitle('ひよどり尾根 | やまこえ 低山トレイル図鑑');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ひよどり尾根');
  const facts = page.getByRole('region', { name: 'コースの基本情報', exact: true });
  await expect(facts).toContainText('千鳥浜丘陵');
  await expect(facts).toContainText('ふつう');
  await expect(facts).toContainText('6.2km');
  await expect(facts).toContainText('480m');
  await expect(facts.getByText('3時間', { exact: true })).toBeVisible();
  const stops = page.getByRole('list', { name: '立ち寄りポイント', exact: true }).getByRole('listitem');
  await expect(stops).toHaveText(['1. ひよどり登山口', '2. 岩清水', '3. ひよどり尾根の頂', '4. 千鳥浜駅']);
  const table = page.getByRole('table', { name: '標高の記録', exact: true });
  await expect(table.getByRole('columnheader', { name: '地点までの距離', exact: true })).toBeVisible();
  await expect(table.getByRole('columnheader', { name: '標高', exact: true })).toBeVisible();
  await expect(table.getByRole('cell', { name: '0.0km', exact: true })).toBeVisible();
  await expect(table.getByRole('cell', { name: '80m', exact: true })).toBeVisible();
  await expect(page.getByRole('row', { name: 'km' })).toHaveCount(10);
});

test('extra: 詳細から一覧へ戻ったあと別のコースの詳細へ進める（一覧⇄詳細の往復）', async ({ page }) => {
  await page.goto('/courses/sasame-toge-goe/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('笹目峠越え');
  await expect(
    page.getByRole('region', { name: 'コースの基本情報', exact: true }).getByText('6時間', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('region', { name: 'コースの基本情報', exact: true })).toContainText('12.3km');
  await page.getByRole('link', { name: 'コース一覧へ戻る', exact: true }).click();
  await expect(page.getByRole('status', { name: '表示中の件数', exact: true })).toHaveText('15件');
  await page.getByRole('link', { name: 'せせらぎ遊歩道の詳細を見る', exact: true }).click();
  await expect(page).toHaveURL(new RegExp('^[a-z]+://[^/]+\\/courses\\/sasame-seseragi\\/(?:[?#].*)?$'));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('せせらぎ遊歩道');
  await expect(page.getByRole('region', { name: 'コースの基本情報', exact: true })).toContainText('5.0km');
  await expect(
    page.getByRole('region', { name: 'コースの基本情報', exact: true }).getByText('1時間40分', { exact: true }),
  ).toBeVisible();
});

// 「x,y」の組を空白区切りで n 組だけ持つ points 属性（spec の elevation セクション）
const num = String.raw`[-+]?(?:\d+(?:\.\d*)?|\.\d+)`;
const pair = `${num},${num}`;
const pointsWith = (n: number) => new RegExp(`^\\s*${pair}(?:\\s+${pair}){${n - 1}}\\s*$`);

test('extra: 標高グラフは記録点の数だけ点を持つ polyline 1本で、見える線として描かれる（汐音山9点・角折岳12点）', async ({
  page,
}) => {
  await page.goto('/courses/chidori-shione-yama/');
  const graph = page.getByRole('img', { name: '標高の変化', exact: true });
  await expect(graph).toBeVisible();
  const line = graph.locator('polyline');
  await expect(line).toHaveCount(1);
  await expect(line).toHaveAttribute('points', pointsWith(9));
  await expect(line).toHaveCSS('fill', 'none');
  await expect(line).not.toHaveCSS('stroke', 'none');
  await expect(line).toHaveCSS('stroke-width', /^(?:[2-9]|\d{2,})(?:\.\d+)?px$/);

  await page.goto('/courses/sasame-tsunaori-dake/');
  const line12 = page.getByRole('img', { name: '標高の変化', exact: true }).locator('polyline');
  await expect(line12).toHaveCount(1);
  await expect(line12).toHaveAttribute('points', pointsWith(12));
  await expect(line12).toHaveCSS('fill', 'none');
});
