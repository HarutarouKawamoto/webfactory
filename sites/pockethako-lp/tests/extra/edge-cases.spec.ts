import { test, expect } from '../../../../factory/testing/fixtures';

const FAQ_QUESTIONS = [
  '本当に無料で使えますか？',
  '無料体験のあと、自動で課金されますか？',
  '銀行口座の登録は必要ですか？',
  'パートナーと一緒に使えますか？',
  '機種を変えてもデータは引き継げますか？',
];

const FEATURE_NAMES = /^(レシート撮影で自動記録|月末ふりかえりレポート|ふたりで共有)$/;

test('extra: A案のFAQは5件とも初期状態で aria-expanded="false"、キーボードの Enter で開き Space で閉じる', async ({
  page,
}) => {
  await page.goto('/a/');
  for (const question of FAQ_QUESTIONS) {
    await expect(page.getByRole('button', { name: question, exact: true })).toHaveAttribute('aria-expanded', 'false');
  }
  const button = page.getByRole('button', { name: '銀行口座の登録は必要ですか？', exact: true });
  const answer = page.getByText('いいえ。口座を登録しなくても、レシート撮影と手入力で記録できます。', { exact: true });
  await expect(answer).toBeHidden();

  await button.focus();
  await page.keyboard.press('Enter');
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(answer).toBeVisible();

  await page.keyboard.press('Space');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(answer).toBeHidden();
});

test('extra: B案のFAQも5件とも初期状態で aria-expanded="false"、押すと "true" になる', async ({ page }) => {
  await page.goto('/b/');
  for (const question of FAQ_QUESTIONS) {
    await expect(page.getByRole('button', { name: question, exact: true })).toHaveAttribute('aria-expanded', 'false');
  }
  const button = page.getByRole('button', { name: '銀行口座の登録は必要ですか？', exact: true });
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(
    page.getByText('いいえ。口座を登録しなくても、レシート撮影と手入力で記録できます。', { exact: true }),
  ).toBeVisible();
});

test('extra: A案は機能「レシート撮影で自動記録」を先頭に、B案は「月末ふりかえりレポート」を先頭に置く', async ({
  page,
}) => {
  await page.goto('/a/');
  await expect(page.getByRole('article', { name: FEATURE_NAMES })).toHaveCount(3);
  await expect(page.getByRole('article', { name: FEATURE_NAMES }).first()).toHaveAccessibleName(
    'レシート撮影で自動記録',
  );

  await page.goto('/b/');
  await expect(page.getByRole('article', { name: FEATURE_NAMES })).toHaveCount(3);
  await expect(page.getByRole('article', { name: FEATURE_NAMES }).first()).toHaveAccessibleName(
    '月末ふりかえりレポート',
  );
});

test('extra: B案の利用者の声は大西 健太さんが先頭', async ({ page }) => {
  await page.goto('/b/');
  const voices = page.getByRole('article', { name: /さん$/ });
  await expect(voices).toHaveCount(3);
  await expect(voices.first()).toHaveAccessibleName('大西 健太さん');
});

test('extra: アプリ名表記「家計簿アプリ ポケットハコ」はA案・B案・トップでそれぞれ1か所だけ', async ({ page }) => {
  for (const path of ['/', '/a/', '/b/']) {
    await page.goto(path);
    await expect(page.getByText('家計簿アプリ ポケットハコ', { exact: true })).toHaveCount(1);
  }
});

test('extra: 料金プラン表の各行の先頭列は行見出し、プラン名は列見出しになっている', async ({ page }) => {
  await page.goto('/a/');
  const table = page.getByRole('table', { name: '料金プラン', exact: true });
  for (const header of ['項目', '無料プラン', 'プレミアム']) {
    await expect(table.getByRole('columnheader', { name: header, exact: true })).toBeVisible();
  }
  for (const row of ['月額', 'レシート撮影での記録', '月末ふりかえりレポート', 'パートナーとの共有']) {
    await expect(table.getByRole('rowheader', { name: row, exact: true })).toBeVisible();
  }
  await expect(table.getByRole('cell', { name: '480円', exact: true })).toHaveText('480円');
});

test('extra: トップ（/）の「無料体験をはじめる」から /trial/ に移り、「トップへ戻る」で / に戻る', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: '無料体験をはじめる', exact: true }).click();
  await expect(page).toHaveURL(/^[a-z]+:\/\/[^/]+\/trial\/(?:[?#].*)?$/);
  await expect(page.getByRole('heading', { name: '無料体験のお申し込み', exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'トップへ戻る', exact: true }).click();
  await expect(page).toHaveURL(/^[a-z]+:\/\/[^/]+\/(?:[?#].*)?$/);
  await expect(
    page.getByRole('heading', { name: 'レシートを撮るだけで、家計簿はおしまい。', exact: true }),
  ).toBeVisible();
});
