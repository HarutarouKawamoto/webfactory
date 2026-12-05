import { test, expect } from '../../../../factory/testing/fixtures';

test.describe('winkey-dojo extra', () => {
  test('extra: スタートボタンはキーボード（Enter）だけで押せる', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('combobox', { name: 'カテゴリ', exact: true }).selectOption('仮想デスクトップ');
    await page.getByRole('button', { name: 'スタート', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status', { name: '進行状況', exact: true })).toHaveText('1 / 5問目');
  });

  test('extra: 正解して次の問題へ進むと2 / 5問目・正解数1になる', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('combobox', { name: 'カテゴリ', exact: true }).selectOption('仮想デスクトップ');
    await page.getByRole('checkbox', { name: '出題順を固定する（練習用）', exact: true }).check();
    await page.getByRole('button', { name: 'スタート', exact: true }).click();
    await page.getByRole('button', { name: 'Win + Ctrl + D', exact: true }).click();
    await page.getByRole('button', { name: '次の問題へ', exact: true }).click();
    await expect(page.getByRole('status', { name: '進行状況', exact: true })).toHaveText('2 / 5問目');
    await expect(page.getByRole('status', { name: '正解数', exact: true })).toHaveText('1');
  });

  test('extra: カテゴリを選ばず始めると、選択肢の欄にボタンがちょうど4つ並ぶ', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'スタート', exact: true }).click();
    await expect(page.getByRole('region', { name: '選択肢', exact: true }).getByRole('button')).toHaveCount(4);
  });

  test('extra: 固定順の2問目でも、選択肢の欄にボタンがちょうど4つ並ぶ', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('combobox', { name: 'カテゴリ', exact: true }).selectOption('仮想デスクトップ');
    await page.getByRole('checkbox', { name: '出題順を固定する（練習用）', exact: true }).check();
    await page.getByRole('button', { name: 'スタート', exact: true }).click();
    await page.getByRole('button', { name: 'Win + Ctrl + D', exact: true }).click();
    await page.getByRole('button', { name: '次の問題へ', exact: true }).click();
    await expect(page.getByRole('region', { name: '選択肢', exact: true }).getByRole('button')).toHaveCount(4);
  });

  test('extra: 不正解のとき正解数は増えない', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('combobox', { name: 'カテゴリ', exact: true }).selectOption('仮想デスクトップ');
    await page.getByRole('checkbox', { name: '出題順を固定する（練習用）', exact: true }).check();
    await page.getByRole('button', { name: 'スタート', exact: true }).click();
    await page.getByRole('button', { name: 'Win + D', exact: true }).click();
    await expect(page.getByRole('status', { name: '正解数', exact: true })).toHaveText('0');
  });

  test('extra: 2問目で間違えると1問正解で終了し、2問目の正しいキーが出る', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('combobox', { name: 'カテゴリ', exact: true }).selectOption('仮想デスクトップ');
    await page.getByRole('checkbox', { name: '出題順を固定する（練習用）', exact: true }).check();
    await page.getByRole('button', { name: 'スタート', exact: true }).click();
    await page.getByRole('button', { name: 'Win + Ctrl + D', exact: true }).click();
    await page.getByRole('button', { name: '次の問題へ', exact: true }).click();
    await page.getByRole('button', { name: 'Win + Shift + →', exact: true }).click();
    await page.getByRole('button', { name: '結果を見る', exact: true }).click();
    await expect(page.getByRole('status', { name: '最終スコア', exact: true })).toHaveText('1問正解');
    await expect(page.getByRole('status', { name: '間違えた問題の正しいキー', exact: true })).toHaveText(
      'Win + Ctrl + →',
    );
    await expect(page.getByRole('status', { name: '全問正解コメント', exact: true })).toBeHidden();
  });
});
