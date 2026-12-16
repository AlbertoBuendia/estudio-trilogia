
import { expect, test, type Page } from '@playwright/test';

async function admin(page: Page, name: string) {
  await page.goto('/acceso');

  await page
    .getByText('Probar como administradora (demostración)', {
      exact: true,
    })
    .click();

  await page.getByRole('button', { name }).click();

  await expect(page).toHaveURL(/administracion$/);
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(
    new Date('2026-11-12T12:00:00-05:00'),
  );
});

// PRUEBA 1: Solicitudes, aceptación, reprogramación y cobros.

test('solicitud entre estudios, aceptación, reprogramación, cobro y privacidad', async ({
  page,
}) => {
  await admin(page, 'Verónica Andrade · Marcel Peluquería');

  await page
    .getByRole('button', { name: 'Agendar para un cliente' })
    .click();

  await page
    .getByLabel('Estudio destinatario')
    .selectOption('gini');

  await page
    .getByLabel('Servicio solicitado')
    .selectOption('gs-0');

  await page
    .getByLabel('Fecha de nueva cita')
    .fill('2026-11-13');

  await page
    .getByLabel('Hora disponible')
    .selectOption('600');

  await page
    .getByLabel('Nombre del cliente')
    .fill('Cliente presencial');

  await page
    .getByLabel('Teléfono del cliente')
    .fill('0990000000');

  await page
    .getByRole('button', {
      name: 'Enviar solicitud',
      exact: true,
    })
    .click();

  await expect(
    page.getByText('Pendiente de aceptación', {
      exact: true,
    }),
  ).toBeVisible();

  await expect(
    page.getByRole('button', {
      name: 'Aceptar solicitud',
    }),
  ).toHaveCount(0);

  await admin(page, 'Angie Buendía · Gini Studio');

  await page
    .getByRole('button', {
      name: 'Avisos',
      exact: true,
    })
    .click();

  await expect(
    page.getByText(
      /Solicitud de Marcel Peluquería: Cliente presencial/,
    ),
  ).toBeVisible();

  await page
    .getByRole('button', {
      name: 'Agenda',
      exact: true,
    })
    .click();

  await page
    .getByLabel('Fecha de agenda')
    .fill('2026-11-13');

  await page
    .getByRole('button', {
      name: 'Aceptar solicitud',
    })
    .click();

  await expect(
    page.getByText('Confirmada', {
      exact: true,
    }),
  ).toBeVisible();

  await page
    .getByRole('button', {
      name: 'Reprogramar',
      exact: true,
    })
    .click();

  await page
    .getByLabel('Nueva hora', {
      exact: true,
    })
    .fill('11:00');

  await page
    .getByRole('button', {
      name: 'Guardar nuevo horario',
    })
    .click();

  await expect(
    page.getByRole('heading', {
      name: '11:00 – 11:30',
    }),
  ).toBeVisible();

  await page.clock.setFixedTime(
    new Date('2026-11-13T12:00:00-05:00'),
  );

  await page
    .getByRole('button', {
      name: 'Marcar atendida',
    })
    .click();

  await expect(
    page.getByRole('heading', {
      name: '¿Cuánto cobraste por esta cita?',
    }),
  ).toBeVisible();

  await expect(
    page.getByText('Confirmada', {
      exact: true,
    }),
  ).toBeVisible();

  await page
    .getByRole('button', {
      name: 'Volver sin guardar',
    })
    .click();

  await expect(
    page.getByText('Confirmada', {
      exact: true,
    }),
  ).toBeVisible();

  await page
    .getByRole('button', {
      name: 'Marcar atendida',
    })
    .click();

  await page
    .getByLabel('Valor cobrado (USD)')
    .fill('25');

  await page
    .getByLabel('Medio de pago de la cita')
    .selectOption('Transferencia');

  await page
    .getByRole('button', {
      name: 'Confirmar atención y cobro',
    })
    .click();

  await expect(
    page.getByText('Atendida', {
      exact: true,
    }),
  ).toBeVisible();

  await expect(
    page.locator('.payment-summary'),
  ).toContainText('25');

  await expect(
    page.getByRole('button', {
      name: 'Marcar atendida',
    }),
  ).toHaveCount(0);

  await page
    .getByRole('button', {
      name: 'Ingresos',
      exact: true,
    })
    .click();

  await expect(
    page.locator('.income-total'),
  ).toContainText('25');

  await page.reload();

  await page
    .getByRole('button', {
      name: 'Ingresos',
      exact: true,
    })
    .click();

  await expect(
    page.locator('.income-total'),
  ).toContainText('25');

  await admin(page, 'Verónica Andrade · Marcel Peluquería');

  await page
    .getByRole('button', {
      name: 'Ingresos',
      exact: true,
    })
    .click();

  await expect(
    page.locator('.income-total'),
  ).not.toContainText('25');
});

// PRUEBA 2: Edición de servicios, fotografías y horarios.

test('edita servicios, fotos y horario especial; cliente recibe cambios', async ({
  page,
}) => {
  await admin(page, 'Verónica Andrade · Marcel Peluquería');

  await page
    .getByRole('button', {
      name: 'Servicios',
      exact: true,
    })
    .click();

  await page
    .getByLabel('Nombre del servicio')
    .first()
    .fill('Corte personalizado');

  await page
    .getByLabel('Duración (min)')
    .first()
    .fill('60');

  await page
    .getByLabel('Precio (USD)')
    .first()
    .fill('12.50');

  await page
    .getByRole('button', {
      name: 'Guardar cambios',
      exact: true,
    })
    .last()
    .click();

  await expect(
    page.getByRole('status'),
  ).toHaveText('Cambios guardados.');

  // Verificar fotografías.

  await page
    .getByRole('button', {
      name: 'Fotos',
      exact: true,
    })
    .click();

  const before = await page
    .locator('.admin-gallery img')
    .count();

  await page
    .getByLabel('Agregar fotos', {
      exact: true,
    })
    .setInputFiles({
      name: 'test.png',
      mimeType: 'image/png',
      buffer: await page.screenshot(),
    });

  await expect(
    page.locator('.admin-gallery img'),
  ).toHaveCount(before + 1);

  await page
    .getByRole('button', {
      name: 'Guardar cambios',
      exact: true,
    })
    .click();

  await expect(
    page.getByRole('status'),
  ).toHaveText('Cambios guardados.');

  // Configurar horario especial.

  await page
    .getByRole('button', {
      name: 'Horarios',
      exact: true,
    })
    .click();

  await page
    .getByLabel('Fecha especial', {
      exact: true,
    })
    .fill('2026-11-13');

  await page
    .getByRole('button', {
      name: 'Agregar fecha especial',
      exact: true,
    })
    .click();

  await page
    .getByRole('button', {
      name: 'Agregar intervalo especial',
    })
    .click();

  await page
    .getByLabel('Apertura especial', {
      exact: true,
    })
    .fill('14:00');

  await page
    .getByLabel('Cierre especial', {
      exact: true,
    })
    .fill('16:00');

  await page
    .getByRole('button', {
      name: 'Guardar horarios',
    })
    .click();

  await expect(
    page.getByRole('status'),
  ).toHaveText('Cambios guardados.');

  // Comprobar los cambios desde el perfil del cliente.

  await page.goto('/acceso');

  await page
    .getByRole('button', {
      name: 'Explorar sin registrarme',
    })
    .click();

  await page.goto('/estudios/marcel/servicios');

  await expect(
    page.getByRole('link', {
      name: /Corte personalizado/,
    }),
  ).toBeVisible();

  await page
    .getByRole('link', {
      name: /Corte personalizado/,
    })
    .click();

  // DIAGNÓSTICO: verificar los datos guardados.

  const catalogo = await page.evaluate(() =>
    JSON.parse(
      localStorage.getItem('trilogia.demo.v1.studios') ||
        '[]',
    ),
  );

  const marcel = catalogo.find(
    (s: { id: string }) => s.id === 'marcel',
  );

  const servicio = marcel?.services.find(
    (s: { name: string }) =>
      s.name === 'Corte personalizado',
  );

  console.log('Servicio guardado:', servicio);

  console.log(
    'Horario especial:',
    marcel?.exceptions?.['2026-11-13'],
  );

  console.log('URL de reserva:', page.url());

  // Verificar la duración guardada del servicio.

  expect(servicio?.minutes).toBe(60);

  // Verificar el horario especial guardado.

  expect(
    marcel?.exceptions?.['2026-11-13'],
  ).toEqual([
    {
      open: 840,
      close: 960,
    },
  ]);

  const calendario = page.locator('ion-datetime:visible');

await expect(calendario).toBeVisible();

const dia = calendario.getByRole('button', {
  name: 'viernes, 13 de noviembre',
  exact: true,
});

await expect(dia).toBeEnabled();
await dia.dispatchEvent('click');

await expect(
  page.locator('.slots-field legend:visible'),
).toContainText('13 de noviembre');

await expect(
  page.getByLabel('¿Qué servicio quieres?'),
).toHaveValue('mp-0');

await expect(
  page.locator('.duration'),
).toContainText('60 minutos');

await expect(
  page.locator('.slots-field legend'),
).toContainText('13 de noviembre');

console.log(
  'Duración en pantalla:',
  await page.locator('.duration').innerText(),
);

console.log(
  'Fecha en pantalla:',
  await page.locator('.slots-field legend').innerText(),
);

console.log(
  'Horarios en pantalla:',
  await page.locator('.slots button').evaluateAll(
    (buttons) =>
      buttons.map((button) => ({
        hora: button.textContent?.trim(),
        deshabilitado: (button as HTMLButtonElement).disabled,
      })),
  ),
);  // Un servicio de 60 minutos puede iniciar a las 14:00.

  await expect(
    page.getByRole('button', {
      name: '14:00',
      exact: true,
    }),
  ).toBeEnabled();

  // Un servicio de 60 minutos puede iniciar a las 15:00.

  await expect(
    page.getByRole('button', {
      name: '15:00',
      exact: true,
    }),
  ).toBeEnabled();

  // No debe iniciar a las 15:30 porque termina a las 16:30.

  await expect(
    page.getByRole('button', {
      name: '15:30',
      exact: true,
    }),
  ).toBeDisabled();

  // No debe mostrar horarios fuera del intervalo especial.

  await expect(
    page.getByRole('button', {
      name: '10:00',
      exact: true,
    }),
  ).toHaveCount(0);

  // Verificar la restricción de acceso a administración.

  await page.goto('/administracion');

  await expect(page).toHaveURL(/estudios$/);
});
