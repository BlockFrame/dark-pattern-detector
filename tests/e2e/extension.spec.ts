import { test, expect, chromium } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

test.describe('Wired Frame Extension E2E', () => {
  let browserContext: any;
  let extensionId: string;

  test.beforeAll(async () => {
    const pathToExtension = path.join(__dirname, '../../dist');
    browserContext = await chromium.launchPersistentContext('', {
      headless: false,
      args: [
        `--disable-extensions-except=${pathToExtension}`,
        `--load-extension=${pathToExtension}`,
      ],
    });

    // Find the extension background page to get the ID
    let [background] = browserContext.serviceWorkers();
    if (!background)
      background = await browserContext.waitForEvent('serviceworker');

    const extensionUrl = background.url();
    extensionId = extensionUrl.split('/')[2];
  });

  test.afterAll(async () => {
    if (browserContext) {
      await browserContext.close();
    }
  });

  test('should install the extension and run the service worker', async () => {
    expect(extensionId).toBeDefined();
    expect(extensionId.length).toBeGreaterThan(0);
    // If we have an extension ID, it means the background service worker was registered and started.
  });
});
