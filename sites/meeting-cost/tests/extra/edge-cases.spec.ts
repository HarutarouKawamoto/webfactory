import { test, expect } from '../../../../factory/testing/fixtures';

test.describe('meeting-cost extra', () => {
  test('extra: 会議時間に-10を入れると「会議時間は0分以上」のエラーが出て、金額は表示されない', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('spinbutton', { name: '参加人数', exact: true }).fill('5');
    await page.getByRole('spinbutton', { name: '平均時給（円）', exact: true }).fill('3000');
    await page.getByRole('spinbutton', { name: '会議時間（分）', exact: true }).fill('-10');
    await expect(page.getByRole('alert', { name: '入力エラー', exact: true })).toContainText(
      '会議時間は0分以上で入力してください',
    );
    await expect(page.getByRole('status', { name: '合計コスト', exact: true })).toBeHidden();
    await expect(page.getByRole('status', { name: '1分あたりのコスト', exact: true })).toBeHidden();
  });

  test('extra: 参加人数2.5（整数でない）はエラーになり、金額は表示されない', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('spinbutton', { name: '参加人数', exact: true }).fill('2.5');
    await page.getByRole('spinbutton', { name: '平均時給（円）', exact: true }).fill('3000');
    await page.getByRole('spinbutton', { name: '会議時間（分）', exact: true }).fill('60');
    await expect(page.getByRole('alert', { name: '入力エラー', exact: true })).toContainText(
      '参加人数は1人以上の整数で入力してください',
    );
    await expect(page.getByRole('status', { name: '合計コスト', exact: true })).toBeHidden();
    await expect(page.getByRole('status', { name: '1分あたりのコスト', exact: true })).toBeHidden();
  });

  test('extra: 一部だけ入力した状態では金額もエラーも表示されない', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('spinbutton', { name: '参加人数', exact: true }).fill('5');
    await page.getByRole('spinbutton', { name: '平均時給（円）', exact: true }).fill('3000');
    await expect(page.getByRole('status', { name: '合計コスト', exact: true })).toBeHidden();
    await expect(page.getByRole('status', { name: '1分あたりのコスト', exact: true })).toBeHidden();
    await expect(page.getByRole('alert', { name: '入力エラー', exact: true })).toBeHidden();
  });

  test('extra: 計算結果が出たあとに入力欄を空にすると金額が消える', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('spinbutton', { name: '参加人数', exact: true }).fill('5');
    await page.getByRole('spinbutton', { name: '平均時給（円）', exact: true }).fill('3000');
    await page.getByRole('spinbutton', { name: '会議時間（分）', exact: true }).fill('60');
    await expect(page.getByRole('status', { name: '合計コスト', exact: true })).toContainText('15,000円');
    await page.getByRole('spinbutton', { name: '平均時給（円）', exact: true }).fill('');
    await expect(page.getByRole('status', { name: '合計コスト', exact: true })).toBeHidden();
    await expect(page.getByRole('status', { name: '1分あたりのコスト', exact: true })).toBeHidden();
  });

  test('extra: キーボードだけで入力し、矢印キーで会議時間を増やすと結果が即時更新される', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('spinbutton', { name: '参加人数', exact: true }).focus();
    await page.keyboard.type('5');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('spinbutton', { name: '平均時給（円）', exact: true })).toBeFocused();
    await page.keyboard.type('3000');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('spinbutton', { name: '会議時間（分）', exact: true })).toBeFocused();
    await page.keyboard.type('59');
    await expect(page.getByRole('status', { name: '合計コスト', exact: true })).toContainText('14,750円');
    await page.keyboard.press('ArrowUp');
    await expect(page.getByRole('spinbutton', { name: '会議時間（分）', exact: true })).toHaveValue('60');
    await expect(page.getByRole('status', { name: '合計コスト', exact: true })).toContainText('15,000円');
  });
});
