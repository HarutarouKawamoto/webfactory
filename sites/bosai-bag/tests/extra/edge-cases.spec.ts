import { test, expect } from '../../../../factory/testing/fixtures';

test.describe('bosai-bag extra', () => {
  test('extra: 初期値（大人1人・3日分・ペット0）のまま開くと水9L・食料9食・8品目が表示される', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('spinbutton', { name: '大人の人数', exact: true })).toHaveValue('1');
    await expect(page.getByRole('radio', { name: '3日分', exact: true })).toBeChecked();
    await expect(page.getByRole('status', { name: '必要な水', exact: true })).toHaveText('9L');
    await expect(page.getByRole('status', { name: '必要な食料', exact: true })).toHaveText('9食');
    await expect(page.getByRole('status', { name: '残りの品目数', exact: true })).toHaveText('8品目');
    await expect(page.getByRole('status', { name: 'ペット用の水', exact: true })).toHaveCount(0);
    await expect(page.getByRole('alert', { name: '入力エラー', exact: true })).toBeHidden();
  });

  test('extra: 大人99人・7日分 → 水と食料が3桁区切りで2,079L・2,079食と表示される', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('spinbutton', { name: '大人の人数', exact: true }).fill('99');
    await page.getByRole('spinbutton', { name: '子どもの人数', exact: true }).fill('0');
    await page.getByRole('spinbutton', { name: '乳幼児の人数', exact: true }).fill('0');
    await page.getByRole('radio', { name: '7日分', exact: true }).check();
    await expect(page.getByRole('status', { name: '必要な水', exact: true })).toHaveText('2,079L');
    await expect(page.getByRole('status', { name: '必要な食料', exact: true })).toHaveText('2,079食');
  });

  test('extra: 大人に1.5（整数でない）を入れると「人数は0以上の整数で」と出て必要量は表示されない', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('spinbutton', { name: '大人の人数', exact: true }).fill('1.5');
    await page.getByRole('spinbutton', { name: '子どもの人数', exact: true }).fill('0');
    await page.getByRole('spinbutton', { name: '乳幼児の人数', exact: true }).fill('0');
    await expect(page.getByRole('alert', { name: '入力エラー', exact: true })).toHaveText(
      '人数は0以上の整数で入力してください',
    );
    await expect(page.getByRole('status', { name: '必要な水', exact: true })).toBeHidden();
    await expect(page.getByRole('status', { name: '必要な食料', exact: true })).toBeHidden();
  });

  test('extra: 人数とペットの両方が不正なときは優先順どおり人数のエラーを1つだけ表示する', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('spinbutton', { name: '大人の人数', exact: true }).fill('-1');
    await page.getByRole('spinbutton', { name: 'ペットの数', exact: true }).fill('-1');
    await expect(page.getByRole('alert', { name: '入力エラー', exact: true })).toHaveText(
      '人数は0以上の整数で入力してください',
    );
    await page.getByRole('spinbutton', { name: '大人の人数', exact: true }).fill('0');
    await page.getByRole('spinbutton', { name: '子どもの人数', exact: true }).fill('0');
    await page.getByRole('spinbutton', { name: '乳幼児の人数', exact: true }).fill('0');
    await expect(page.getByRole('alert', { name: '入力エラー', exact: true })).toHaveText(
      '人数の合計が0人です。1人以上を入力してください',
    );
  });

  test('extra: 子どもの人数を空欄にすると0として扱われ、大人2人・3日分で水18L', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('spinbutton', { name: '大人の人数', exact: true }).fill('2');
    await page.getByRole('spinbutton', { name: '乳幼児の人数', exact: true }).fill('0');
    await page.getByRole('radio', { name: '3日分', exact: true }).check();
    await page.getByRole('spinbutton', { name: '子どもの人数', exact: true }).fill('');
    await expect(page.getByRole('alert', { name: '入力エラー', exact: true })).toBeHidden();
    await expect(page.getByRole('status', { name: '必要な水', exact: true })).toHaveText('18L');
    await expect(page.getByRole('status', { name: '必要な食料', exact: true })).toHaveText('18食');
  });

  test('extra: キーボードでチェックした品目は人数エラーを挟んでも保たれ、ペット0匹に戻すとペット用品目は数えない', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('spinbutton', { name: '大人の人数', exact: true }).fill('2');
    await page.getByRole('spinbutton', { name: 'ペットの数', exact: true }).fill('1');
    await page.getByRole('checkbox', { name: '飲料水を用意した', exact: true }).focus();
    await page.keyboard.press('Space');
    await page.getByRole('checkbox', { name: 'ペット用の水を用意した', exact: true }).check();
    await expect(page.getByRole('status', { name: '残りの品目数', exact: true })).toHaveText('8品目');

    await page.getByRole('spinbutton', { name: '大人の人数', exact: true }).fill('0');
    await expect(page.getByRole('alert', { name: '入力エラー', exact: true })).toHaveText(
      '人数の合計が0人です。1人以上を入力してください',
    );
    await page.getByRole('spinbutton', { name: '大人の人数', exact: true }).fill('2');
    await expect(page.getByRole('checkbox', { name: '飲料水を用意した', exact: true })).toBeChecked();

    await page.getByRole('spinbutton', { name: 'ペットの数', exact: true }).fill('0');
    await expect(page.getByRole('status', { name: '残りの品目数', exact: true })).toHaveText('7品目');
  });
});
