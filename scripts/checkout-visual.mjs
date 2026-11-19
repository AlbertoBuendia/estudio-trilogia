import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
const browser = await chromium.launch();
try {
 const page = await browser.newPage({viewport:{width:393,height:852}});
 await page.clock.setFixedTime(new Date('2026-11-14T12:00:00-05:00'));
 await page.addInitScript(() => {
  const prefix='trilogia.demo.v1.';
  localStorage.setItem(prefix+'profile',JSON.stringify({id:'admin-marcel',studioId:'marcel',name:'Verónica Andrade',email:'',phone:''}));
  localStorage.setItem(prefix+'appointments',JSON.stringify([{id:'visual',userId:'visitor',name:'Visitante de prueba',studioId:'marcel',serviceId:'mp-1',serviceName:'Ondulaciones',date:'2026-11-14',start:600,minutes:90,status:'confirmed',notes:'',createdAt:''}]));
 });
 await page.goto('http://127.0.0.1:5174/administracion');
 await page.getByText('Ondulaciones',{exact:true}).waitFor();
 await mkdir('artifacts/screenshots',{recursive:true});
 for(const width of [320,393]) {
  await page.setViewportSize({width,height:852});
  const service=await page.locator('.agenda-identity').boundingBox(); const status=await page.locator('.agenda-card .status').boundingBox();
  if (!service || !status || status.y < service.y+service.height) throw Error('Estado encimado con identidad');
  await page.locator('.agenda-card').scrollIntoViewIfNeeded();
  await page.screenshot({path:`artifacts/screenshots/cita-${width}.png`});
 }
 await page.getByRole('button',{name:'Marcar atendida'}).click();
 await page.getByLabel('Valor cobrado (USD)').fill('35');
 await page.locator('.checkout-form').scrollIntoViewIfNeeded();
 await page.screenshot({path:'artifacts/screenshots/cobro-393.png'});
 console.log('Tarjeta sin superposición a 320/393 px; formulario de cobro capturado.');
} finally { await browser.close(); }
