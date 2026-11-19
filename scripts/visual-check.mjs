import { mkdir } from 'node:fs/promises';

import { chromium } from '@playwright/test';

const baseURL = process.env.APP_URL || 'http://127.0.0.1:5174';
const output = 'artifacts/screenshots';
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await mkdir(output, { recursive: true });
  const capture = async (name, path) => {
    await page.goto(baseURL + path);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${output}/${name}.png` });
  };
  await capture('bienvenida', '/bienvenida');
  await capture('acceso', '/acceso');
  await page.getByRole('button', { name: 'Explorar sin registrarme' }).click();
  for (const [name, path] of [['estudios', '/estudios'], ['marcel', '/estudios/marcel'], ['gini', '/estudios/gini/servicios'], ['galeria', '/estudios/azura/galeria'], ['reserva', '/estudios/marcel/reservar?servicio=mp-1']]) {
    await capture(name, path);
  }
  await page.goto(baseURL + '/acceso');
  await page.getByText('Probar como administradora (demostración)',{exact:true}).click();
  await page.getByRole('button',{name:'Verónica Andrade · Marcel Peluquería'}).click();
  for (const width of [320,393]) {
    await page.setViewportSize({width,height:852});
    for (const name of ['Agenda','Servicios','Fotos','Horarios','Ingresos','Avisos']) {
      await page.getByRole('button',{name,exact:true}).click();
      await page.waitForTimeout(150);
      await page.screenshot({path:`${output}/admin-${name}-${width}.png`});
      const overflowing = await page.locator('main.admin-page').evaluate(el => el.scrollWidth > el.clientWidth);
      if (overflowing) errors.push(`Overflow admin ${name} at ${width}`);
    }
  }
  if (errors.length) throw new Error(errors.join('\n'));
} finally {
  await browser.close();
}
