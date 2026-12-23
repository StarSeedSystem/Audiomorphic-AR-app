// Abre la app de escritorio empaquetada y comprueba que carga, su versión y que no da errores.
import { _electron } from 'playwright-core';
const app = await _electron.launch({ executablePath: process.argv[2], args: process.platform === 'linux' ? ['--no-sandbox'] : [], timeout: 120000 });
const page = await app.firstWindow({ timeout: 120000 });
const errores = [];
page.on('pageerror', (e) => errores.push(String(e)));
await page.waitForSelector('button', { timeout: 60000 });
await page.waitForTimeout(6000);
const botones = await page.locator('button').count();
const version = await app.evaluate(({ app: a }) => a.getVersion());
const arch = await app.evaluate(() => process.arch);
await app.close();
if (process.env.VERSION && version !== process.env.VERSION) throw new Error(`Versión ${version}, se esperaba ${process.env.VERSION}`);
if (botones < 5) throw new Error(`Interfaz incompleta: ${botones} botones`);
if (errores.length) throw new Error(errores.join('\n'));
console.log(`OK ${process.platform} ${arch} v${version} · ${botones} botones`);
