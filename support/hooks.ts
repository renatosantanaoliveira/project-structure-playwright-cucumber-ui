import { Before, After, BeforeAll, setDefaultTimeout, ITestCaseHookParameter } from '@cucumber/cucumber';
import { chromium, selectors } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { PlaywrightWorld } from './world';
import { LoginPage, InventoryPage, ProductPage } from '../pages';
import { envConfig } from '../config';

const isDebug = process.env.PWDEBUG === '1';
const isHeaded = isDebug || process.env.HEADED === '1';

setDefaultTimeout(isDebug ? 300_000 : 30_000);
selectors.setTestIdAttribute('data-test');

BeforeAll(function () {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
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
  }

  const resultsDir = path.resolve(process.cwd(), 'allure-results');
  if (!fs.existsSync(resultsDir)) fs.mkdirSync(resultsDir, { recursive: true });

  // Aba Environment do Allure — gerado a cada run para garantir valores atualizados em CI
  const environmentProperties = [
    `Environment=${envConfig.envName}`,
    `Base URL=${envConfig.baseUrl}`,
    `Node.js=${process.version}`,
    `Browser=Chromium`,
    `Framework=Cucumber + Playwright`,
  ].join('\n');
  fs.writeFileSync(path.join(resultsDir, 'environment.properties'), environmentProperties, 'utf8');

  // Aba Categories do Allure — classifica falhas por tipo
  const categories = [
    {
      name: 'Falha de produto',
      messageRegex: '.*AssertionError.*|.*expect.*',
      matchedStatuses: ['failed'],
    },
    {
      name: 'Falha de infraestrutura',
      messageRegex: '.*Error.*|.*timeout.*|.*Timeout.*',
      matchedStatuses: ['broken'],
    },
    {
      name: 'Cenários ignorados',
      matchedStatuses: ['skipped', 'pending'],
    },
  ];
  fs.writeFileSync(
    path.join(resultsDir, 'categories.json'),
    JSON.stringify(categories, null, 2),
    'utf8',
  );
});

Before(async function (this: PlaywrightWorld, _scenario: ITestCaseHookParameter) {
  this.browser = await chromium.launch({
    headless: !isHeaded,
    slowMo: isHeaded && !isDebug ? 300 : 0,
  });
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
