import { expect, test, type Page } from '@playwright/test';

async function admin(page: Page, name: string) {
  await page.goto('/acceso');
  await page.getByText('Probar como administradora (demostración)', { exact: true }).click();
  await page.getByRole('button', { name }).click();
  await expect(page).toHaveURL(/administracion$/);
}
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-12T12:00:00-05:00'));
});

test('solicitud entre estudios, aceptación, reprogramación, cobro y privacidad', async ({ page }) => {
  await admin(page, 'Verónica Andrade · Marcel Peluquería');
  await page.getByRole('button', { name: 'Agendar para un cliente' }).click();
  await page.getByLabel('Estudio destinatario').selectOption('gini');
  await page.getByLabel('Servicio solicitado').selectOption('gs-0');
  await page.getByLabel('Fecha de nueva cita').fill('2026-11-13');
  await page.getByLabel('Hora disponible').selectOption('600');
  await page.getByLabel('Nombre del cliente').fill('Cliente presencial');
  await page.getByLabel('Teléfono del cliente').fill('0990000000');
  await page.getByRole('button', { name: 'Enviar solicitud', exact: true }).click();
  await expect(page.getByText('Pendiente de aceptación', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Aceptar solicitud' })).toHaveCount(0);
  await admin(page, 'Angie Buendía · Gini Studio');
  await page.getByRole('button', { name: 'Avisos', exact: true }).click();
  await expect(page.getByText(/Solicitud de Marcel Peluquería: Cliente presencial/)).toBeVisible();
  await page.getByRole('button', { name: 'Agenda', exact: true }).click();
  await page.getByLabel('Fecha de agenda').fill('2026-11-13');
  await page.getByRole('button', { name: 'Aceptar solicitud' }).click();
  await expect(page.getByText('Confirmada', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reprogramar', exact: true }).click();
  await page.getByLabel('Nueva hora', { exact: true }).fill('11:00');
  await page.getByRole('button', { name: 'Guardar nuevo horario' }).click();
  await expect(page.getByRole('heading', { name: '11:00 – 11:30' })).toBeVisible();
  await page.clock.setFixedTime(new Date('2026-11-13T12:00:00-05:00'));
  await page.getByRole('button', { name: 'Marcar atendida' }).click();
  await expect(page.getByRole('heading', { name: '¿Cuánto cobraste por esta cita?' })).toBeVisible();
  await expect(page.getByText('Confirmada', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Volver sin guardar' }).click();
  await expect(page.getByText('Confirmada', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Marcar atendida' }).click();
  await page.getByLabel('Valor cobrado (USD)').fill('25');
  await page.getByLabel('Medio de pago de la cita').selectOption('Transferencia');
  await page.getByRole('button', { name: 'Confirmar atención y cobro' }).click();
  await expect(page.getByText('Atendida', { exact: true })).toBeVisible();
  await expect(page.locator('.payment-summary')).toContainText('25');
  await expect(page.getByRole('button', { name: 'Marcar atendida' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Ingresos', exact: true }).click();
  await expect(page.locator('.income-total')).toContainText('25');
  await page.reload();
  await page.getByRole('button', { name: 'Ingresos', exact: true }).click();
  await expect(page.locator('.income-total')).toContainText('25');
  await admin(page, 'Verónica Andrade · Marcel Peluquería');
  await page.getByRole('button', { name: 'Ingresos', exact: true }).click();
  await expect(page.locator('.income-total')).not.toContainText('25');
});

test('edita servicios, fotos y horario especial; cliente recibe cambios', async ({ page }) => {
  await admin(page, 'Verónica Andrade · Marcel Peluquería');
  await page.getByRole('button', { name: 'Servicios', exact: true }).click();
  await page.getByLabel('Nombre del servicio').first().fill('Corte personalizado');
  await page.getByLabel('Duración (min)').first().fill('60');
  await page.getByLabel('Precio (USD)').first().fill('12.50');
  await page.getByRole('button', { name: 'Guardar cambios', exact: true }).last().click();
  await expect(page.getByRole('status')).toHaveText('Cambios guardados.');
  await page.getByRole('button', { name: 'Fotos', exact: true }).click();
  const before = await page.locator('.admin-gallery img').count();
  await page.getByLabel('Agregar fotos', { exact: true }).setInputFiles({
    name: 'test.png',
    mimeType: 'image/png',
    buffer: await page.screenshot(),
  });
  await expect(page.locator('.admin-gallery img')).toHaveCount(before + 1);
  await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Cambios guardados.');
  await page.getByRole('button', { name: 'Horarios', exact: true }).click();
  await page.getByLabel('Fecha especial', { exact: true }).fill('2026-11-13');
  await page.getByRole('button', { name: 'Agregar fecha especial', exact: true }).click();
  await page.getByRole('button', { name: 'Agregar intervalo especial' }).click();
  await page.getByLabel('Apertura especial', { exact: true }).fill('14:00');
  await page.getByLabel('Cierre especial', { exact: true }).fill('16:00');
  await page.getByRole('button', { name: 'Guardar horarios' }).click();
  await expect(page.getByRole('status')).toHaveText('Cambios guardados.');
  await page.goto('/acceso');
  await page.getByRole('button', { name: 'Explorar sin registrarme' }).click();
  await page.goto('/estudios/marcel/servicios');
  await expect(page.getByRole('link', { name: /Corte personalizado/ })).toBeVisible();
  await page.getByRole('link', { name: /Corte personalizado/ }).click();
  await page.getByRole('button', { name: 'viernes, 13 de noviembre', exact: true }).click();
  await expect(page.getByRole('button', { name: '14:00', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: '15:30', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: '10:00', exact: true })).toHaveCount(0);
  await page.goto('/administracion');
  await expect(page).toHaveURL(/estudios$/);
});
