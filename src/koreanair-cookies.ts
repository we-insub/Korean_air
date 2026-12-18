import { errors, type Page } from 'playwright';

export async function acceptEssentialCookies(page: Page): Promise<void> {
  const consent = page.getByRole('button', {
    name: /^(필수 쿠키만 허용|Accept essential only|Allow essential cookies only|Accept (only )?(essential|necessary) cookies( only)?)$/iu,
  });
  await page.removeLocatorHandler(consent);
  const saved = (await page.context().cookies(page.url())).some(cookie => cookie.name === 'KECONSENT' && cookie.value);
  if (!saved) {
    try {
      await consent.waitFor({ state: 'visible', timeout: 8_000 });
    } catch (error) {
      if (!(error instanceof errors.TimeoutError)) throw error;
    }
  }
  if (await consent.isVisible()) {
    await consent.click();
    await consent.waitFor({ state: 'hidden' });
  }
  // A stored preference can be followed by a delayed prompt, for example after a policy update.
  await page.addLocatorHandler(consent, async button => { await button.click(); });
}
