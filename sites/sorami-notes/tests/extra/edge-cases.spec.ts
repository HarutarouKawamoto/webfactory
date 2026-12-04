import { test, expect } from '../../../../factory/testing/fixtures';

const NOTICE = 'これはダミーデータによる試作です。表示される人名・社名・内容はすべて架空です。';

test('extra: 絞り込み中も未完了件数は全12件基準で、完了状態は「すべて」に戻しても保たれる', async ({ page }) => {
  await page.goto('/todos/');
  const status = page.getByRole('status', { name: '未完了のToDo', exact: true });
  const filter = page.getByRole('combobox', { name: '担当者', exact: true });

  await filter.selectOption('森下 航');
  await expect(status).toHaveText('8件');

  await page.getByRole('checkbox', { name: 'テスト環境を更新する', exact: true }).check();
  await expect(status).toHaveText('7件');

  await filter.selectOption('すべて');
  await expect(status).toHaveText('7件');
  await expect(page.getByRole('checkbox', { name: 'テスト環境を更新する', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: '価格案の比較表を作る', exact: true })).toBeVisible();
});

test('extra: 同じToDoを完了にしてから戻すと未完了は8件に戻る', async ({ page }) => {
  await page.goto('/todos/');
  const status = page.getByRole('status', { name: '未完了のToDo', exact: true });
  const todo = page.getByRole('checkbox', { name: '次回の議題を集める', exact: true });

  await expect(todo).not.toBeChecked();
  await todo.check();
  await expect(status).toHaveText('7件');
  await todo.uncheck();
  await expect(status).toHaveText('8件');
  await expect(todo).not.toBeChecked();
});

test('extra: 初期データの完了状態がチェックに反映され、キーボードのSpaceでも完了にできる', async ({ page }) => {
  await page.goto('/todos/');
  await expect(page.getByRole('checkbox', { name: '発売スケジュール案を共有する', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: '不具合一覧を整理する', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: '顧客への御礼メールを送る', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: '広告費の実績を集計する', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: '予算申請書を提出する', exact: true })).not.toBeChecked();

  const todo = page.getByRole('checkbox', { name: '予算申請書を提出する', exact: true });
  await todo.focus();
  await page.keyboard.press('Space');
  await expect(todo).toBeChecked();
  await expect(page.getByRole('status', { name: '未完了のToDo', exact: true })).toHaveText('7件');
});

test('extra: 「野村 拓真」で絞り込むと3件だけが出て、0件の表示は出ない', async ({ page }) => {
  await page.goto('/todos/');
  await page.getByRole('combobox', { name: '担当者', exact: true }).selectOption('野村 拓真');
  await expect(page.getByRole('checkbox', { name: '求人票の文面を見直す', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '面接日程を調整する', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '広告費の実績を集計する', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox')).toHaveCount(3);
  await expect(page.getByText('この担当者のToDoはありません', { exact: true })).toBeHidden();
  await expect(page.getByRole('status', { name: '未完了のToDo', exact: true })).toHaveText('8件');
});

test('extra: 初期表示ではToDo12件がすべて出ている', async ({ page }) => {
  await page.goto('/todos/');
  await expect(page.getByRole('combobox', { name: '担当者', exact: true }).locator('option:checked')).toHaveText(
    'すべて',
  );
  await expect(page.getByRole('checkbox')).toHaveCount(12);
  await expect(page.getByText('この担当者のToDoはありません', { exact: true })).toBeHidden();
});

test('extra: 一覧の最後の会議「Q1予算レビュー」も詳細へ移動でき、詳細画面にも注意書きと画面切替ナビがある', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Q1予算レビュー', exact: true }).click();
  await expect(page).toHaveURL(/\/meetings\/m-05\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Q1予算レビュー', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: '要約', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: '発言の記録', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: '決定事項', exact: true })).toBeVisible();
  await expect(page.getByText(NOTICE, { exact: true })).toBeVisible();

  await page
    .getByRole('navigation', { name: '画面切替', exact: true })
    .getByRole('link', { name: '決定事項とToDo', exact: true })
    .click();
  await expect(page).toHaveURL(/\/todos\/$/);
  await expect(page.getByRole('status', { name: '未完了のToDo', exact: true })).toHaveText('8件');
});
