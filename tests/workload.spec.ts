import { test, expect } from '@playwright/test';

const WORKLOAD_CASES = 20;
const ITERATIONS = 30;

test.beforeEach(async ({ page }) => {
  await page.setContent(`
    <!DOCTYPE html>
    <html lang="en">
      <body>
        <button id="increment" type="button">Increment</button>
        <span id="value">0</span>
      </body>
    </html>
  `);
  await page.evaluate(() => {
    let count = 0;
    const button = document.getElementById('increment') as HTMLButtonElement;
    const value = document.getElementById('value') as HTMLSpanElement;
    button.addEventListener('click', () => {
      count += 1;
      value.textContent = String(count);
    });
  });
});

for (let caseNumber = 1; caseNumber <= WORKLOAD_CASES; caseNumber++) {
  test(`workload ${String(caseNumber).padStart(2, '0')} completes repeated UI interactions`, async ({ page }) => {
    const button = page.locator('#increment');
    const value = page.locator('#value');

    for (let step = 1; step <= ITERATIONS; step++) {
      await button.click();
      await expect(value).toHaveText(String(step));
    }
  });
}
