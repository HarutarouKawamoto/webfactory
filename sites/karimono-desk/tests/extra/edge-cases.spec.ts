import { test, expect } from '../../../../factory/testing/fixtures';

test.describe('karimono-desk extra', () => {
  test('extra: メインメニューの現在の画面に aria-current="page" が付く', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'メインメニュー', exact: true });
    await expect(nav.getByRole('link', { name: '備品一覧', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(nav.getByRole('link', { name: '自分の予約', exact: true })).not.toHaveAttribute(
      'aria-current',
      'page',
    );

    await nav.getByRole('link', { name: '自分の予約', exact: true }).click();
    await expect(page).toHaveURL(new RegExp('^[a-z]+://[^/]+\\/my\\/(?:[?#].*)?$'));
    const navOnMy = page.getByRole('navigation', { name: 'メインメニュー', exact: true });
    await expect(navOnMy.getByRole('link', { name: '自分の予約', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(navOnMy.getByRole('link', { name: '備品一覧', exact: true })).not.toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  test('extra: 種類「プロジェクター」で絞り込むと、PJ-01 が「貸し出し可」、PJ-02 が「貸し出し中」で残る', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('combobox', { name: '種類', exact: true }).selectOption('プロジェクター');
    await expect(page.getByRole('status', { name: '表示件数', exact: true })).toHaveText('2件');
    const pj01 = page.getByRole('article', { name: 'プロジェクター PJ-01', exact: true });
    const pj02 = page.getByRole('article', { name: 'プロジェクター PJ-02', exact: true });
    await expect(pj01).toContainText('種類：プロジェクター');
    await expect(pj01.getByText('貸し出し可', { exact: true })).toBeVisible();
    await expect(pj02).toContainText('種類：プロジェクター');
    await expect(pj02.getByText('貸し出し中', { exact: true })).toBeVisible();
    await expect(page.getByRole('article', { name: 'ノートPC NB-01', exact: true })).toBeHidden();
  });

  test('extra: 何も予約していない状態で自分の予約を開くと「0件」「予約はまだありません」', async ({ page }) => {
    await page.goto('/my/');
    await expect(page.getByText('これはダミーデータによる試作です', { exact: true })).toBeVisible();
    await expect(page.getByRole('status', { name: '予約件数', exact: true })).toHaveText('0件');
    await expect(page.getByText('予約はまだありません', { exact: true })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(0);
  });

  test('extra: 貸し出し中の「ノートPC NB-02」は返却予定 2027-01-22 を理由に出し、フォームがない', async ({ page }) => {
    await page.goto('/equipment/nb-02/');
    await expect(page.getByRole('heading', { level: 1, name: 'ノートPC NB-02', exact: true })).toBeVisible();
    await expect(page.getByRole('status', { name: '予約できない理由', exact: true })).toHaveText(
      '貸し出し中のため予約できません（返却予定 2027-01-22）',
    );
    await expect(page.getByRole('button', { name: '予約する', exact: true })).toBeHidden();
    await expect(page.getByRole('textbox', { name: '返却日', exact: true })).toBeHidden();
  });

  test('extra: 返却日を空のまま「予約する」を押すと入力エラーが出て、予約は追加されない', async ({ page }) => {
    await page.goto('/equipment/nb-03/');
    await page.getByRole('textbox', { name: '貸出日', exact: true }).fill('2027-01-15');
    await page.getByRole('button', { name: '予約する', exact: true }).click();
    await expect(page).toHaveURL(new RegExp('^[a-z]+://[^/]+\\/equipment\\/nb-03\\/(?:[?#].*)?$'));
    await expect(page.getByRole('alert', { name: '入力エラー', exact: true })).toBeVisible();

    await page.goto('/my/');
    await expect(page.getByRole('status', { name: '予約件数', exact: true })).toHaveText('0件');
  });

  test('extra: 予約は再読み込み後も残り、予約済みの備品ページにはフォームが出ない', async ({ page }) => {
    await page.goto('/equipment/pj-01/');
    await page.getByRole('textbox', { name: '貸出日', exact: true }).fill('2027-03-01');
    await page.getByRole('textbox', { name: '返却日', exact: true }).fill('2027-03-02');
    await page.getByRole('button', { name: '予約する', exact: true }).click();
    await expect(page).toHaveURL(new RegExp('^[a-z]+://[^/]+\\/my\\/(?:[?#].*)?$'));

    await page.reload();
    await expect(page.getByRole('status', { name: '予約件数', exact: true })).toHaveText('1件');
    await expect(page.getByRole('article', { name: 'プロジェクター PJ-01', exact: true })).toContainText(
      '2027-03-01 〜 2027-03-02',
    );

    await page.goto('/equipment/pj-01/');
    await expect(page.getByRole('status', { name: '予約できない理由', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '予約する', exact: true })).toBeHidden();
    await expect(page.getByRole('textbox', { name: '貸出日', exact: true })).toBeHidden();
  });

  test('extra: キーボードだけで2件予約すると「2件」になり、一覧の「貸し出し可」は7件に減る', async ({ page }) => {
    await page.goto('/equipment/nb-01/');
    await page.getByRole('textbox', { name: '貸出日', exact: true }).fill('2027-01-15');
    await page.getByRole('textbox', { name: '返却日', exact: true }).fill('2027-01-16');
    await page.getByRole('button', { name: '予約する', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp('^[a-z]+://[^/]+\\/my\\/(?:[?#].*)?$'));

    await page.goto('/equipment/tb-03/');
    await page.getByRole('textbox', { name: '貸出日', exact: true }).fill('2027-01-20');
    await page.getByRole('textbox', { name: '返却日', exact: true }).fill('2027-01-22');
    await page.getByRole('button', { name: '予約する', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp('^[a-z]+://[^/]+\\/my\\/(?:[?#].*)?$'));

    await expect(page.getByRole('status', { name: '予約件数', exact: true })).toHaveText('2件');
    await expect(page.getByRole('article', { name: 'ノートPC NB-01', exact: true })).toContainText(
      '2027-01-15 〜 2027-01-16',
    );
    await expect(page.getByRole('article', { name: 'タブレット TB-03', exact: true })).toContainText(
      '2027-01-20 〜 2027-01-22',
    );

    await page.getByRole('link', { name: '備品一覧', exact: true }).click();
    await expect(page.getByText('貸し出し可', { exact: true })).toHaveCount(7);
    await expect(page.getByText('予約済み', { exact: true })).toHaveCount(2);
    await expect(page.getByText('貸し出し中', { exact: true })).toHaveCount(3);
  });
});
