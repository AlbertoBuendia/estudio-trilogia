import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-12T12:00:00-05:00'));
});
test('recorre galería, reserva, persistencia y cancelación', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'COMENZAR' }).click();
  await page.getByRole('button', { name: 'Explorar sin registrarme' }).click();
  await page.getByRole('link', { name: /Marcel Peluquería: trabajo 1/ }).click();
  await page.getByRole('link', { name: /Galería.*Ver fotos/ }).click();
  await expect(page.getByRole('button', { name: 'Ampliar imagen 1 de Marcel Peluquería', exact: true })).toHaveCount(1);
  await page.getByRole('button', { name: 'Ampliar imagen 1 de Marcel Peluquería', exact: true }).click();
  await expect(page.getByAltText('Trabajo del estudio ampliado')).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.getByRole('link', { name: 'Reservar', exact: true }).click();
  await page.getByLabel('¿Qué servicio quieres?').selectOption('mp-1');
  await page.getByRole('button', { name: 'viernes, 13 de noviembre', exact: true }).click();
  await page.getByRole('button', { name: '10:00', exact: true }).click();
  await expect(page.getByText('Tu cita: 10:00 – 11:30')).toBeVisible();
  await page.getByRole('button', { name: 'Reservar cita de prueba', exact: true }).click();
  await expect(page.getByRole('heading', { name: '¡Tu cita de prueba está lista!' })).toBeVisible();
  await page.getByRole('link', { name: 'Ver mis citas' }).click();
  await expect(page).toHaveURL(/\/mis-citas$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Ondulaciones' })).toBeVisible();
  await page.goto('/estudios/marcel/reservar?servicio=mp-0');
  await page.getByRole('button', { name: 'viernes, 13 de noviembre', exact: true }).click();
  await expect(page.getByRole('button', { name: '10:30', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: '11:30', exact: true })).toBeEnabled();
  await page.goto('/mis-citas');
  await page.getByRole('button', { name: 'Cancelar cita', exact: true }).click();
  await page.locator('ion-alert').getByRole('button', { name: 'Cancelar cita', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tu próximo momento te espera' })).toBeVisible();
  await page.getByRole('button', { name: 'Historial' }).click();
  await expect(page.getByText('Cancelada', { exact: true })).toBeVisible();
});
test('cuenta local de prueba, perfil y cierre de sesión', async ({ page }) => {
  await page.goto('/registro');
  await page.getByLabel('Nombre de usuario').fill('Cliente de prueba');
  await page.getByLabel('Correo electrónico').fill('prueba@example.test');
  await page.getByLabel('Número de teléfono').fill('0990000000');
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaLocal2026!');
  await page.getByRole('button', { name: 'Registrarse', exact: true }).click();
  await expect(page).toHaveURL(/\/estudios$/);
  await page.goto('/perfil');
  await page.getByLabel('Nombre de usuario').fill('Perfil editado');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('Perfil guardado.')).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await page.getByLabel('Correo electrónico').fill('prueba@example.test');
  await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta');
  await page.getByRole('button', { name: 'INICIAR', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Correo o contraseña incorrectos');
  await page.getByLabel('Contraseña', { exact: true }).fill('PruebaLocal2026!');
  await page.getByRole('button', { name: 'INICIAR', exact: true }).click();
  await expect(page).toHaveURL(/\/estudios$/);
  await page.goto('/perfil');
  await expect(page.getByLabel('Nombre de usuario')).toHaveValue('Perfil editado');
});
test('pantallas adaptables y recursos locales sin imágenes rotas', async ({ page }) => {
  await page.goto('/acceso');
  await page.getByRole('button', { name: 'Explorar sin registrarme' }).click();
  for (const width of [320, 393, 768]) {
    await page.setViewportSize({ width, height: 852 });
    for (const path of [
      '/bienvenida',
      '/acceso',
      '/registro',
      '/estudios',
      '/estudios/marcel',
      '/estudios/gini/servicios',
      '/estudios/azura/galeria',
      '/perfil',
      '/mis-citas',
    ]) {
      await page.goto(path);
      await page.waitForTimeout(300);
      await expect(page.locator('div.ion-page:not(.ion-page-hidden)')).toBeVisible();
      await expect
        .poll(
          async () =>
            await page
              .locator('div.ion-page:not(.ion-page-hidden) img')
              .evaluateAll((images) =>
                images
                  .filter((i) => !(i as HTMLImageElement).complete || (i as HTMLImageElement).naturalWidth === 0)
                  .map((i) => (i as HTMLImageElement).src),
              ),
          { message: `${width}: ${path}` },
        )
        .toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
});
