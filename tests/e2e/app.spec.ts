
import { expect, test, type Page } from '@playwright/test';

// Selección controlada del calendario de Ionic.
async function seleccionarFecha(page: Page) {
  await expect(page).toHaveURL(
    /\/estudios\/marcel\/reservar(?:\?|$)/,
  );

  const calendario = page.locator('ion-datetime:visible');

  await expect(calendario).toBeVisible();

  const dia = calendario.getByRole('button', {
    name: 'viernes, 13 de noviembre',
    exact: true,
  });

  await expect(dia).toBeVisible();
  await expect(dia).toBeEnabled();

  // Activar directamente el botón correcto del calendario.
  await dia.dispatchEvent('click');

  // Comprobar que la aplicación actualizó la fecha.
  await expect(
    page.locator('.slots-field legend:visible'),
  ).toContainText('13 de noviembre');
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(
    new Date('2026-11-12T12:00:00-05:00'),
  );
});

// PRUEBA 1: Galería, reservas, persistencia y cancelación.

test('recorre galería, reserva, persistencia y cancelación', async ({
  page,
}) => {
  test.setTimeout(90000);

  await page.goto('/');

  await page.getByRole('link', {
    name: 'COMENZAR',
  }).click();

  await page.getByRole('button', {
    name: 'Explorar sin registrarme',
  }).click();

  await page.getByRole('link', {
    name: /Marcel Peluquería: trabajo 1/,
  }).click();

  await page.getByRole('link', {
    name: /Galería.*Ver fotos/,
  }).click();

  await expect(
    page.getByRole('button', {
      name: 'Ampliar imagen 1 de Marcel Peluquería',
      exact: true,
    }),
  ).toHaveCount(1);

  await page.getByRole('button', {
    name: 'Ampliar imagen 1 de Marcel Peluquería',
    exact: true,
  }).click();

  await expect(
    page.getByAltText('Trabajo del estudio ampliado'),
  ).toBeVisible();

  await page.getByRole('button', {
    name: 'Cerrar',
    exact: true,
  }).click();

  await page.getByRole('link', {
    name: 'Reservar',
    exact: true,
  }).click();

  await page.getByLabel(
    '¿Qué servicio quieres?',
  ).selectOption('mp-1');

  await expect(
    page.getByLabel('¿Qué servicio quieres?'),
  ).toHaveValue('mp-1');

  await expect(
    page.locator('.duration:visible'),
  ).toContainText('90 minutos');

  await seleccionarFecha(page);

  await expect(
    page.getByRole('button', {
      name: '10:00',
      exact: true,
    }),
  ).toBeEnabled();

  await page.getByRole('button', {
    name: '10:00',
    exact: true,
  }).click();

  await expect(
    page.getByText('Tu cita: 10:00 – 11:30'),
  ).toBeVisible();

  await page.getByRole('button', {
    name: 'Reservar cita de prueba',
    exact: true,
  }).click();

  await expect(
    page.getByRole('heading', {
      name: '¡Tu cita de prueba está lista!',
    }),
  ).toBeVisible();

  await expect(
    page.locator('.success-panel'),
  ).toContainText('13 de noviembre');

  await page.getByRole('link', {
    name: 'Ver mis citas',
  }).click();

  await expect(page).toHaveURL(/\/mis-citas$/);

  // Comprobar persistencia.

  await page.reload();

  await expect(
    page.getByRole('heading', {
      name: 'Ondulaciones',
    }),
  ).toBeVisible();

  // Comprobar bloqueo de horarios ocupados.

  await page.goto(
    '/estudios/marcel/reservar?servicio=mp-0',
  );

  await expect(
    page.getByLabel('¿Qué servicio quieres?'),
  ).toHaveValue('mp-0');

  await expect(
    page.locator('.duration:visible'),
  ).toContainText('30 minutos');

  await seleccionarFecha(page);

  await expect(
    page.getByRole('button', {
      name: '10:30',
      exact: true,
    }),
  ).toBeDisabled();

  await expect(
    page.getByRole('button', {
      name: '11:30',
      exact: true,
    }),
  ).toBeEnabled();

  // Cancelar la cita.

  await page.goto('/mis-citas');

  await page.getByRole('button', {
    name: 'Cancelar cita',
    exact: true,
  }).click();

  await page.locator('ion-alert')
    .getByRole('button', {
      name: 'Cancelar cita',
      exact: true,
    }).click();

  await expect(
    page.getByRole('heading', {
      name: 'Tu próximo momento te espera',
    }),
  ).toBeVisible();

  await page.getByRole('button', {
    name: 'Historial',
  }).click();

  await expect(
    page.getByText('Cancelada', {
      exact: true,
    }),
  ).toBeVisible();
});

// PRUEBA 2: Registro, perfil y cierre de sesión.

test('cuenta local de prueba, perfil y cierre de sesión', async ({
  page,
}) => {
  await page.goto('/registro');

  await page.getByLabel('Nombre de usuario')
    .fill('Cliente de prueba');

  await page.getByLabel('Correo electrónico')
    .fill('prueba@example.test');

  await page.getByLabel('Número de teléfono')
    .fill('0990000000');

  await page.getByLabel('Contraseña', {
    exact: true,
  }).fill('PruebaLocal2026!');

  await page.getByRole('button', {
    name: 'Registrarse',
    exact: true,
  }).click();

  await expect(page).toHaveURL(/\/estudios$/);

  await page.goto('/perfil');

  await page.getByLabel('Nombre de usuario')
    .fill('Perfil editado');

  await page.getByRole('button', {
    name: 'Guardar',
    exact: true,
  }).click();

  await expect(
    page.getByText('Perfil guardado.'),
  ).toBeVisible();

  await page.getByRole('button', {
    name: 'Cerrar sesión',
  }).click();

  // Comprobar credenciales incorrectas.

  await page.getByLabel('Correo electrónico')
    .fill('prueba@example.test');

  await page.getByLabel('Contraseña', {
    exact: true,
  }).fill('incorrecta');

  await page.getByRole('button', {
    name: 'INICIAR',
    exact: true,
  }).click();

  await expect(
    page.getByRole('alert'),
  ).toContainText('Correo o contraseña incorrectos');

  // Comprobar credenciales correctas.

  await page.getByLabel('Contraseña', {
    exact: true,
  }).fill('PruebaLocal2026!');

  await page.getByRole('button', {
    name: 'INICIAR',
    exact: true,
  }).click();

  await expect(page).toHaveURL(/\/estudios$/);

  await page.goto('/perfil');

  await expect(
    page.getByLabel('Nombre de usuario'),
  ).toHaveValue('Perfil editado');
});

// PRUEBA 3: Pantallas adaptables e imágenes.

test('pantallas adaptables y recursos locales sin imágenes rotas', async ({
  page,
}) => {
  // La prueba revisa 27 combinaciones de pantalla y ruta.
  test.setTimeout(120000);

  await page.goto('/acceso');

  await page.getByRole('button', {
    name: 'Explorar sin registrarme',
  }).click();

  for (const width of [320, 393, 768]) {
    await page.setViewportSize({
      width,
      height: 852,
    });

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

      const pantalla = page.locator(
        'div.ion-page:not(.ion-page-hidden)',
      );

      await expect(pantalla).toBeVisible();

      // Comprobar que no existan imágenes sin cargar.

      await expect.poll(
        async () =>
          await pantalla.locator('img').evaluateAll(
            (images) =>
              images
                .filter(
                  (i) =>
                    !(i as HTMLImageElement).complete ||
                    (i as HTMLImageElement).naturalWidth === 0,
                )
                .map(
                  (i) => (i as HTMLImageElement).src,
                ),
          ),
        {
          message: `${width}: ${path}`,
          timeout: 15000,
        },
      ).toEqual([]);

      // Comprobar que no exista desbordamiento horizontal.

      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            innerWidth,
        ),
      ).toBe(true);

      console.log(`Pantalla verificada: ${width}px - ${path}`);
    }
  }
});
