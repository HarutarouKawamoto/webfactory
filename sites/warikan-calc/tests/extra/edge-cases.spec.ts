import { test, expect } from '../../../../factory/testing/fixtures';

test('extra: 合計金額と人数が同時に不正なときは合計金額の理由だけを表示する', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('spinbutton', { name: '合計金額', exact: true }).fill('-1000');
  await page.getByRole('spinbutton', { name: '人数', exact: true }).fill('0');
  await page.getByRole('combobox', { name: '端数の単位', exact: true }).selectOption('100円');
  await expect(page.getByRole('alert', { name: '入力エラー', exact: true })).toHaveText(
    '合計金額は0円以上で入力してください',
  );
  await expect(page.getByRole('status', { name: '1人あたりの金額', exact: true })).toBeHidden();
});

test('extra: 人数が整数でない（2.5）ときは人数のエラーを出し計算しない', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('spinbutton', { name: '合計金額', exact: true }).fill('10000');
  await page.getByRole('spinbutton', { name: '人数', exact: true }).fill('2.5');
  await page.getByRole('combobox', { name: '端数の単位', exact: true }).selectOption('1円');
  await expect(page.getByRole('alert', { name: '入力エラー', exact: true })).toHaveText(
    '人数は1人以上の整数で入力してください',
  );
  await expect(page.getByRole('status', { name: '1人あたりの金額', exact: true })).toBeHidden();
  await expect(page.getByRole('status', { name: 'おつり', exact: true })).toBeHidden();
});

test('extra: 人数を空にすると結果が消え、未入力なのでエラーも出ない', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('spinbutton', { name: '合計金額', exact: true }).fill('10000');
  await page.getByRole('spinbutton', { name: '人数', exact: true }).fill('3');
  await page.getByRole('combobox', { name: '端数の単位', exact: true }).selectOption('100円');
  await expect(page.getByRole('status', { name: '1人あたりの金額', exact: true })).toHaveText('3,400円');
  await page.getByRole('spinbutton', { name: '人数', exact: true }).fill('');
  await expect(page.getByRole('status', { name: '1人あたりの金額', exact: true })).toBeHidden();
  await expect(page.getByRole('status', { name: 'おつり', exact: true })).toBeHidden();
  await expect(page.getByRole('alert', { name: '入力エラー', exact: true })).toBeHidden();
});

test('extra: 幹事の負担は初期値「均等」で、ラジオに触れなくても均等割りが表示される', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('radio', { name: '均等', exact: true })).toBeChecked();
  await page.getByRole('spinbutton', { name: '合計金額', exact: true }).fill('10000');
  await page.getByRole('spinbutton', { name: '人数', exact: true }).fill('3');
  await page.getByRole('combobox', { name: '端数の単位', exact: true }).selectOption('1円');
  await expect(page.getByRole('status', { name: '1人あたりの金額', exact: true })).toHaveText('3,334円');
  await expect(page.getByRole('status', { name: 'おつり', exact: true })).toHaveText('2円');
  await expect(page.getByRole('status', { name: '幹事以外の支払額', exact: true })).toBeHidden();
});

test('extra: 単位を変えると即時に再計算される（1円→10円）', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('spinbutton', { name: '合計金額', exact: true }).fill('10000');
  await page.getByRole('spinbutton', { name: '人数', exact: true }).fill('3');
  await page.getByRole('combobox', { name: '端数の単位', exact: true }).selectOption('1円');
  await page.getByRole('radio', { name: '均等', exact: true }).check();
  await expect(page.getByRole('status', { name: '1人あたりの金額', exact: true })).toHaveText('3,334円');
  await page.getByRole('combobox', { name: '端数の単位', exact: true }).selectOption('10円');
  await expect(page.getByRole('status', { name: '1人あたりの金額', exact: true })).toHaveText('3,340円');
  await expect(page.getByRole('status', { name: 'おつり', exact: true })).toHaveText('20円');
});

test('extra: 「多め」で10,000円・6人・10円単位は幹事以外1,660円・幹事1,700円、100円単位に変えると即時に1,600円・2,000円', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('spinbutton', { name: '合計金額', exact: true }).fill('10000');
  await page.getByRole('spinbutton', { name: '人数', exact: true }).fill('6');
  await page.getByRole('combobox', { name: '端数の単位', exact: true }).selectOption('10円');
  await page.getByRole('radio', { name: '多め', exact: true }).check();
  await expect(page.getByRole('status', { name: '幹事以外の支払額', exact: true })).toHaveText('1,660円');
  await expect(page.getByRole('status', { name: '幹事の支払額', exact: true })).toHaveText('1,700円');
  await page.getByRole('combobox', { name: '端数の単位', exact: true }).selectOption('100円');
  await expect(page.getByRole('status', { name: '幹事以外の支払額', exact: true })).toHaveText('1,600円');
  await expect(page.getByRole('status', { name: '幹事の支払額', exact: true })).toHaveText('2,000円');
});

test('extra: 「多め」で1人あたりが単位未満なら幹事以外0円・幹事が全額、「均等」に戻すと表示が切り替わる', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('spinbutton', { name: '合計金額', exact: true }).fill('100');
  await page.getByRole('spinbutton', { name: '人数', exact: true }).fill('3');
  await page.getByRole('combobox', { name: '端数の単位', exact: true }).selectOption('100円');
  await page.getByRole('radio', { name: '多め', exact: true }).check();
  await expect(page.getByRole('status', { name: '幹事以外の支払額', exact: true })).toHaveText('0円');
  await expect(page.getByRole('status', { name: '幹事の支払額', exact: true })).toHaveText('100円');
  await expect(page.getByRole('status', { name: 'おつり', exact: true })).toBeHidden();
  await page.getByRole('radio', { name: '均等', exact: true }).check();
  await expect(page.getByRole('status', { name: '1人あたりの金額', exact: true })).toHaveText('100円');
  await expect(page.getByRole('status', { name: 'おつり', exact: true })).toHaveText('200円');
  await expect(page.getByRole('status', { name: '幹事以外の支払額', exact: true })).toBeHidden();
  await expect(page.getByRole('status', { name: '幹事の支払額', exact: true })).toBeHidden();
});
