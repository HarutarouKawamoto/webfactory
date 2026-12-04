import { test, expect } from '../../../../factory/testing/fixtures';

const QUESTIONS = [
  '雨の日も開催しますか？',
  '小さな子ども連れでも楽しめますか？',
  'ワークショップは予約が必要ですか？',
  '犬を連れて行けますか？',
  '登録しないと入場できませんか？',
];

test('extra: B案のよくある質問5件は初期状態で aria-expanded="false"、キーボードの Enter で開き Space で閉じる', async ({
  page,
}) => {
  await page.goto('/b/');
  for (const name of QUESTIONS) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveAttribute('aria-expanded', 'false');
  }
  const dog = page.getByRole('button', { name: '犬を連れて行けますか？', exact: true });
  const answer = page.getByText('はい。リードをつければ芝生広場に一緒に入れます。', { exact: true });
  await expect(answer).toBeHidden();
  await dog.focus();
  await page.keyboard.press('Enter');
  await expect(dog).toHaveAttribute('aria-expanded', 'true');
  await expect(answer).toBeVisible();
  await page.keyboard.press('Space');
  await expect(dog).toHaveAttribute('aria-expanded', 'false');
  await expect(answer).toBeHidden();
});

const SHOPS = [
  ['こむぎ舎', '名物：朝焼きクロワッサン'],
  ['森のめぐみ農園', '名物：朝どれいちご'],
  ['ひなた焙煎所', '名物：浅煎りのハンドドリップ珈琲'],
  ['つくし茶屋', '名物：よもぎ団子'],
  ['青葉チーズ工房', '名物：できたてモッツァレラ'],
  ['すずね養蜂園', '名物：れんげはちみつの量り売り'],
  ['三日月おむすび', '名物：塩むすびと豚汁のセット'],
  ['ことり果樹園', '名物：甘夏のしぼりたてジュース'],
] as const;

for (const path of ['/a/', '/b/']) {
  test(`extra: ${path} のイベント名表記と開催概要4項目はページ内に1か所だけで、4項目は region「開催概要」の中にある`, async ({
    page,
  }) => {
    await page.goto(path);
    await expect(page.getByText('ひだまり朝市 2027 春', { exact: true })).toHaveCount(1);
    const summary = page.getByRole('region', { name: '開催概要', exact: true });
    for (const item of ['2027年4月18日（日）', '8:00〜12:00', 'ひだまり公園 芝生広場', '入場無料']) {
      await expect(page.getByText(item, { exact: true })).toHaveCount(1);
      await expect(summary.getByText(item, { exact: true })).toHaveText(item);
    }
  });

  test(`extra: ${path} の8店はそれぞれ自分の article の中に、店名だけの見出しと「名物：〜」の要素を表示する`, async ({
    page,
  }) => {
    await page.goto(path);
    for (const [name, specialty] of SHOPS) {
      const shop = page.getByRole('article', { name, exact: true });
      await expect(shop.getByRole('heading', { name, exact: true })).toHaveText(name);
      await expect(shop.getByRole('heading', { name, exact: true })).toBeVisible();
      await expect(shop.getByText(specialty, { exact: true })).toBeVisible();
    }
  });
}

test('extra: トップ（/）もA案と同じ開催概要・8店・プログラム表・アクセスを表示する', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('ひだまり朝市 2027 春', { exact: true })).toHaveCount(1);
  const summary = page.getByRole('region', { name: '開催概要', exact: true });
  await expect(summary.getByText('2027年4月18日（日）', { exact: true })).toBeVisible();
  await expect(summary.getByText('8:00〜12:00', { exact: true })).toBeVisible();
  await expect(summary.getByText('ひだまり公園 芝生広場', { exact: true })).toBeVisible();
  await expect(page.getByRole('article', { name: 'ことり果樹園', exact: true })).toContainText(
    '名物：甘夏のしぼりたてジュース',
  );
  await expect(page.getByRole('table', { name: '当日のプログラム', exact: true })).toHaveText(
    '時間 プログラム 8:00 開場・朝市スタート 8:30 みんなでラジオ体操 9:00 親子でつくる草木染めハンカチ 10:00 野菜の重さ当てクイズ 10:30 ひだまり楽団の青空ミニコンサート 11:30 じゃんけん大会 12:00 閉場',
  );
  await expect(page.getByRole('region', { name: 'アクセス', exact: true })).toContainText(
    '駐車場：あり（公園北側・40台・無料）',
  );
});

test('extra: A案は店の紹介がプログラム表より上、B案はプログラム表が店の紹介より上にある', async ({ page }) => {
  const top = (el: Element) => el.getBoundingClientRect().top;

  await page.goto('/a/');
  const aShop = await page.getByRole('article', { name: 'こむぎ舎', exact: true }).evaluate(top);
  const aTable = await page.getByRole('table', { name: '当日のプログラム', exact: true }).evaluate(top);
  expect(aShop).toBeLessThan(aTable);

  await page.goto('/b/');
  const bShop = await page.getByRole('article', { name: 'こむぎ舎', exact: true }).evaluate(top);
  const bTable = await page.getByRole('table', { name: '当日のプログラム', exact: true }).evaluate(top);
  expect(bTable).toBeLessThan(bShop);
});

test('extra: 登録ページの「トップへ戻る」でトップ（/）に戻り、A案の見出しが出る', async ({ page }) => {
  await page.goto('/b/');
  await page.getByRole('link', { name: '当日行く予定を登録する', exact: true }).click();
  await expect(page.getByText('登録の受付は2027年3月1日に始まります。', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'トップへ戻る', exact: true }).click();
  await expect(page).toHaveURL(new RegExp('^[a-z]+://[^/]+/(?:[?#].*)?$'));
  await expect(
    page.getByRole('heading', { name: 'パンに野菜に珈琲に。つくり手の店が芝生にならぶ朝。', exact: true }),
  ).toBeVisible();
});
