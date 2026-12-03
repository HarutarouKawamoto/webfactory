import { test, expect } from '../../../../factory/testing/fixtures';

const COUNTRIES = [
  'エチオピア',
  'ケニア',
  'コロンビア',
  'グアテマラ',
  'ブラジル',
  'コスタリカ',
  'パナマ',
  'インドネシア',
  'ルワンダ',
  'ペルー',
];

const BEANS: ReadonlyArray<readonly [string, string]> = [
  ['花風', 'ethiopia-hanakaze-yirgacheffe'],
  ['月明かり', 'ethiopia-tsukiakari-guji'],
  ['木漏れ日', 'ethiopia-komorebi-sidama'],
  ['譲り葉', 'ethiopia-yuzuriha-limu'],
  ['暁', 'ethiopia-akatsuki-harrar'],
  ['白妙', 'kenya-shirotae-nyeri'],
  ['清流', 'kenya-seiryu-kirinyaga'],
  ['茜雲', 'kenya-akanegumo-embu'],
  ['息吹', 'colombia-ibuki-huila'],
  ['陽だまり', 'colombia-hidamari-narino'],
  ['黄金', 'colombia-kogane-cauca'],
  ['夜更け', 'colombia-yofuke-tolima'],
  ['さざなみ', 'guatemala-sazanami-antigua'],
  ['蛍火', 'guatemala-hotarubi-huehuetenango'],
  ['鉄紺', 'guatemala-tekkon-atitlan'],
  ['朝凪', 'brazil-asanagi-cerrado'],
  ['土笛', 'brazil-tsuchibue-sul-de-minas'],
  ['夕暮れ', 'brazil-yugure-mogiana'],
  ['胡桃', 'brazil-kurumi-bahia'],
  ['三つ葉', 'costarica-mitsuba-tarrazu'],
  ['天音', 'costarica-amane-west-valley'],
  ['風音', 'panama-kazane-boquete'],
  ['朝露', 'panama-asatsuyu-volcan'],
  ['深森', 'indonesia-shinshin-mandheling'],
  ['岩屋', 'indonesia-iwaya-toraja'],
  ['霧の峰', 'indonesia-kirinomine-gayo'],
  ['渚の灯', 'rwanda-nagisanohi-nyamasheke'],
  ['すみれ野', 'rwanda-sumireno-huye'],
  ['峠道', 'peru-tougemichi-cajamarca'],
  ['そよぎ', 'peru-soyogi-amazonas'],
];

test.describe('sorahane-coffee extra', () => {
  test('extra: 初期状態は両方「すべて」で、選択肢は仕様どおり、0件メッセージとリセットボタンは出ない', async ({
    page,
  }) => {
    await page.goto('/');
    const roast = page.getByRole('combobox', { name: '焙煎度', exact: true });
    const country = page.getByRole('combobox', { name: '産地の国', exact: true });

    await expect(roast.getByRole('option', { selected: true })).toHaveText('すべて');
    await expect(country.getByRole('option', { selected: true })).toHaveText('すべて');

    await expect(roast.getByRole('option')).toHaveText(['すべて', '浅煎り', '中煎り', '深煎り']);
    await expect(country.getByRole('option')).toHaveCount(COUNTRIES.length + 1);
    await expect(country.getByRole('option', { name: 'すべて', exact: true })).toHaveCount(1);
    for (const name of COUNTRIES) {
      await expect(country.getByRole('option', { name, exact: true })).toHaveCount(1);
    }

    await expect(page.getByText('条件に合う豆は見つかりませんでした', { exact: true })).toBeHidden();
    await expect(page.getByRole('button', { name: '条件をリセット', exact: true })).toBeHidden();
  });

  test('extra: 0件から焙煎度だけ「すべて」に戻すと国の条件は残り、ケニアの3件になって0件表示が消える', async ({
    page,
  }) => {
    await page.goto('/');
    const roast = page.getByRole('combobox', { name: '焙煎度', exact: true });
    const country = page.getByRole('combobox', { name: '産地の国', exact: true });
    await country.selectOption('ケニア');
    await roast.selectOption('深煎り');
    await expect(page.getByRole('status', { name: '該当件数', exact: true })).toHaveText('0件');

    await roast.selectOption('すべて');

    await expect(page.getByRole('status', { name: '該当件数', exact: true })).toHaveText('3件');
    await expect(page.getByRole('link', { name: 'の詳細を見る' })).toHaveCount(3);
    await expect(page.getByRole('heading', { name: '白妙', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: '清流', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: '茜雲', exact: true })).toBeVisible();
    await expect(country.getByRole('option', { selected: true })).toHaveText('ケニア');
    await expect(page.getByText('条件に合う豆は見つかりませんでした', { exact: true })).toBeHidden();
    await expect(page.getByRole('button', { name: '条件をリセット', exact: true })).toBeHidden();
  });

  test('extra: 「条件をリセット」をキーボード（Enter）で押すと両方の条件が「すべて」に戻る', async ({ page }) => {
    await page.goto('/');
    const roast = page.getByRole('combobox', { name: '焙煎度', exact: true });
    const country = page.getByRole('combobox', { name: '産地の国', exact: true });
    await country.selectOption('ケニア');
    await roast.selectOption('深煎り');

    const reset = page.getByRole('button', { name: '条件をリセット', exact: true });
    await reset.focus();
    await expect(reset).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(page.getByRole('status', { name: '該当件数', exact: true })).toHaveText('30件');
    await expect(roast.getByRole('option', { selected: true })).toHaveText('すべて');
    await expect(country.getByRole('option', { selected: true })).toHaveText('すべて');
    await expect(page.getByRole('button', { name: '条件をリセット', exact: true })).toBeHidden();
  });

  test('extra: 30商品すべての「<商品名>の詳細を見る」リンクが /beans/<slug>/ を指す', async ({ page }) => {
    await page.goto('/');
    for (const [name, slug] of BEANS) {
      await expect(page.getByRole('link', { name: `${name}の詳細を見る`, exact: true })).toHaveAttribute(
        'href',
        new RegExp(`/beans/${slug}/$`),
      );
    }
  });

  test('extra: 詳細ページの dt 表記と、千未満・高額の価格表記（朝凪 950円／風音 2,400円）', async ({ page }) => {
    await page.goto('/beans/brazil-asanagi-cerrado/');
    await expect(page.getByRole('heading', { level: 1, name: '朝凪', exact: true })).toBeVisible();
    for (const label of ['産地', '農園', '品種', '精製方法', '焙煎度', '味の特徴', '価格（100gあたり）']) {
      await expect(page.getByText(label, { exact: true })).toBeVisible();
    }
    await expect(page.getByText('ブラジル・セラード', { exact: true })).toBeVisible();
    await expect(page.getByText('ファゼンダ・ボア・ビスタ・アルタ', { exact: true })).toBeVisible();
    await expect(page.getByText('黄ブルボン', { exact: true })).toBeVisible();
    await expect(page.getByText('950円', { exact: true })).toBeVisible();

    await page.goto('/beans/panama-kazane-boquete/');
    await expect(page.getByRole('heading', { level: 1, name: '風音', exact: true })).toBeVisible();
    await expect(page.getByText('フィンカ・ビエント・アルト', { exact: true })).toBeVisible();
    await expect(page.getByText('ジャスミン・ピーチ・ベルガモット', { exact: true })).toBeVisible();
    await expect(page.getByText('2,400円', { exact: true })).toBeVisible();
  });

  test('extra: 白妙の詳細ページで、各 dt ラベルの直後の dd がその項目の値になっている', async ({ page }) => {
    await page.goto('/beans/kenya-shirotae-nyeri/');
    const facts: ReadonlyArray<readonly [string, string]> = [
      ['産地', 'ケニア・ニエリ'],
      ['農園', 'ムクル丘農園'],
      ['品種', 'SL28・SL34'],
      ['精製方法', 'ウォッシュト'],
      ['焙煎度', '浅煎り'],
      ['味の特徴', 'カシス・グレープフルーツ・黒糖'],
      ['価格（100gあたり）', '1,350円'],
    ];
    for (const [label, value] of facts) {
      const term = page.locator('dt').getByText(label, { exact: true });
      await expect(term).toHaveCount(1);
      await expect(page.locator('dt', { has: term }).locator('xpath=following-sibling::dd[1]')).toHaveText(value);
    }
  });

  test('extra: 30商品すべての詳細ページが存在し、h1 が商品名になっている', async ({ page }) => {
    test.setTimeout(90_000);
    for (const [name, slug] of BEANS) {
      await expect(await page.request.get(`/beans/${slug}/`)).toBeOK();
      await page.goto(`/beans/${slug}/`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    }
  });

  test('extra: 絞り込んだ状態から詳細へ進み「豆の一覧へ戻る」で戻ると、絞り込みのない30件の一覧になる', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('combobox', { name: '産地の国', exact: true }).selectOption('ブラジル');
    await expect(page.getByRole('status', { name: '該当件数', exact: true })).toHaveText('4件');
    await page.getByRole('link', { name: '胡桃の詳細を見る', exact: true }).click();
    await expect(page).toHaveURL(/\/beans\/brazil-kurumi-bahia\/$/);
    await page.getByRole('link', { name: '豆の一覧へ戻る', exact: true }).click();

    await expect(page.getByRole('heading', { name: '豆の一覧', exact: true })).toBeVisible();
    await expect(page.getByRole('status', { name: '該当件数', exact: true })).toHaveText('30件');
    await expect(page.getByRole('link', { name: 'の詳細を見る' })).toHaveCount(30);
  });
});

test.describe('sorahane-coffee extra (JavaScript 無効)', () => {
  test.use({ javaScriptEnabled: false });

  test('extra: JS なしでも一覧に30件すべてのカードと詳細リンクが表示される', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '豆の一覧', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'の詳細を見る' })).toHaveCount(30);
    for (const [name] of BEANS) {
      await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();
    }
  });
});
