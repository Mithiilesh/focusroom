import { expect, test } from '@playwright/test';

test.describe('FocusRoom core user flows', () => {
  test('loads Focus Studio dashboard with zero console errors and works without camera', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Focus Studio' })).toBeVisible();
    await expect(page.getByText('Insufficient data')).toBeVisible();

    // Timer starts, counts down, and pauses cleanly without camera permission
    await page.getByRole('button', { name: /Start Focus/i }).click();
    await expect(page.getByRole('button', { name: /Pause/i })).toBeVisible();
    await page.waitForTimeout(1200);
    await page.getByRole('button', { name: /Pause/i }).click();
    await expect(page.getByRole('button', { name: /Resume/i })).toBeVisible();

    // Enter & exit Zen Mode
    await page.getByRole('button', { name: /Enter Zen Mode/i }).click();
    await expect(page.getByRole('button', { name: /Exit Zen Mode/i })).toBeVisible();
    await page.getByRole('button', { name: /Exit Zen Mode/i }).click();

    expect(errors).toEqual([]);
  });

  test('planner, analytics empty state, achievements, and settings work cleanly', async ({ page }) => {
    await page.goto('/');

    // Add a subject and task in Study Planner
    await page.getByRole('button', { name: 'Study Planner' }).click();
    await expect(page.getByRole('heading', { name: 'Study Planner' })).toBeVisible();
    await page.getByPlaceholder(/Data Structures/i).fill('DSA');
    await page.getByRole('button', { name: /Add Subject/i }).click();
    await expect(page.getByText('DSA')).toBeVisible();

    // Verify Analytics shows honest empty state (no fake data)
    await page.getByRole('button', { name: 'Analytics' }).click();
    await expect(page.getByText('No study data recorded yet')).toBeVisible();

    // Verify Achievements & Settings
    await page.getByRole('button', { name: 'Achievements' }).click();
    await expect(page.getByRole('heading', { name: /Achievements & Streaks/i })).toBeVisible();

    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByText('Performance Mode')).toBeVisible();
    await expect(page.getByText('Guest Mode')).toBeVisible();
  });
});
