import { test, expect } from '../../../../factory/testing/fixtures';

test('extra: よくある質問5件はすべて初期状態で aria-expanded="false"', async ({ page }) => {
  await page.goto('/b/');
  const faq = (name: string) => page.getByRole('button', { name, exact: true });
  await expect(faq('学生の参加に条件はありますか？')).toHaveAttribute('aria-expanded', 'false');
  await expect(faq('領収書は発行できますか？')).toHaveAttribute('aria-expanded', 'false');
  await expect(faq('講演の録画は公開されますか？')).toHaveAttribute('aria-expanded', 'false');
  await expect(faq('当日の昼食は出ますか？')).toHaveAttribute('aria-expanded', 'false');
  await expect(faq('会社の経費で申し込めますか？')).toHaveAttribute('aria-expanded', 'false');
});

test('extra: キーボードだけでFAQを開閉でき、aria-expanded が追従する', async ({ page }) => {
  await page.goto('/a/');
  const question = page.getByRole('button', { name: '学生の参加に条件はありますか？', exact: true });
  const answer = page.getByText('当日の受付で学生証をご提示ください。学生証がない場合は一般料金となります。', {
    exact: true,
  });
  await question.focus();
  await page.keyboard.press('Enter');
  await expect(question).toHaveAttribute('aria-expanded', 'true');
  await expect(answer).toBeVisible();
  await page.keyboard.press('Space');
  await expect(question).toHaveAttribute('aria-expanded', 'false');
  await expect(answer).toBeHidden();
});

test('extra: B案でFAQをクリックで開くと aria-expanded="true"、もう一度押すと "false" に戻り答えが隠れる', async ({
  page,
}) => {
  await page.goto('/b/');
  const question = page.getByRole('button', { name: '会社の経費で申し込めますか？', exact: true });
  const answer = page.getByText('はい。請求書払いに対応しています。申込時に会社名と請求先をご入力ください。', {
    exact: true,
  });
  await question.click();
  await expect(question).toHaveAttribute('aria-expanded', 'true');
  await expect(answer).toBeVisible();
  await question.click();
  await expect(question).toHaveAttribute('aria-expanded', 'false');
  await expect(answer).toBeHidden();
});

test('extra: トップ（/）も開いた直後（スクロールなし）にA案の見出し・リード文・開催概要・「参加を申し込む」が画面内に収まる', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'あの設計の裏側を、本人から聴く一日', exact: true })).toBeInViewport({
    ratio: 1,
  });
  await expect(
    page.getByText('第一線でプロダクトを支える6人のエンジニアが、設計判断の裏側を自分の言葉で語ります。', {
      exact: true,
    }),
  ).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('region', { name: '開催概要', exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('link', { name: '参加を申し込む', exact: true })).toBeInViewport({ ratio: 1 });
});

test('extra: B案の上部「参加を申し込む」から/register/へ移り、「トップへ戻る」で申込リンクのあるページに戻れる', async ({
  page,
}) => {
  await page.goto('/b/');
  await page.getByRole('link', { name: '参加を申し込む', exact: true }).click();
  await expect(page).toHaveURL(/\/register\/$/);
  await expect(page.getByText('参加登録の受付は近日開始します。', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'トップへ戻る', exact: true }).click();
  await expect(page).not.toHaveURL(/\/register\/$/);
  await expect(page.getByRole('link', { name: '参加を申し込む', exact: true })).toBeVisible();
});

test('extra: トップ（/）の「参加を申し込む」も/register/へ移る', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: '参加を申し込む', exact: true }).click();
  await expect(page).toHaveURL(/\/register\/$/);
  await expect(page.getByRole('heading', { name: '参加登録', exact: true })).toHaveText('参加登録');
});

test('extra: A案・B案ともにフッターに「このイベントは架空です」がある', async ({ page }) => {
  await page.goto('/a/');
  await expect(page.getByText('このイベントは架空です', { exact: true })).toBeVisible();
  await page.goto('/b/');
  await expect(page.getByText('このイベントは架空です', { exact: true })).toBeVisible();
});

test('extra: A案では登壇者（最初の森下 遥・最後の小野寺 蓮とも）がタイムテーブルより前に置かれている', async ({
  page,
}) => {
  await page.goto('/a/');
  const table = page.getByRole('table', { name: 'タイムテーブル', exact: true });
  // .or() は文書順に並ぶので、先頭が article なら登壇者がタイムテーブルより前にある
  const first = page.getByRole('article', { name: '森下 遥', exact: true }).or(table);
  await expect(first).toHaveCount(2);
  await expect(first.first()).toHaveAccessibleName('森下 遥');
  await expect(first.last()).toHaveAccessibleName('タイムテーブル');
  const last = page.getByRole('article', { name: '小野寺 蓮', exact: true }).or(table);
  await expect(last).toHaveCount(2);
  await expect(last.first()).toHaveAccessibleName('小野寺 蓮');
  await expect(last.last()).toHaveAccessibleName('タイムテーブル');
});

test('extra: B案のタイムテーブルも時刻と内容が同じ行で対応している', async ({ page }) => {
  await page.goto('/b/');
  const table = page.getByRole('table', { name: 'タイムテーブル', exact: true });
  await expect(table.getByRole('row', { name: '10:00〜10:15 オープニング', exact: true })).toBeVisible();
  await expect(table.getByRole('row', { name: '12:00〜13:00 昼休憩', exact: true })).toBeVisible();
  await expect(table.getByRole('row', { name: '17:00〜17:15 クロージング', exact: true })).toBeVisible();
});
