import { Before, After, BeforeAll, setDefaultTimeout } from '@cucumber/cucumber';
import { chromium, selectors } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { PlaywrightWorld } from './world';
import { LoginPage, InventoryPage, ProductPage } from '../pages';
import { envConfig } from '../config';

setDefaultTimeout(30_000);
selectors.setTestIdAttribute('data-test');

BeforeAll(function () {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, { encoding: 'utf8' });
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
    if (!match) continue;
    const key = match[1];
    let value = match[2] ?? '';
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
    if (process.env[key] === undefined) process.env[key] = value;
  }
});

Before(async function (this: PlaywrightWorld) {
  this.browser = await chromium.launch({ headless: true });
  this.context = await this.browser.newContext({ baseURL: envConfig.baseUrl });
  this.page = await this.context.newPage();
  this.loginPage = new LoginPage(this.page);
  this.inventoryPage = new InventoryPage(this.page);
  this.productPage = new ProductPage(this.page);
});

After(async function (this: PlaywrightWorld) {
  await this.context?.close();
  await this.browser?.close();
});
