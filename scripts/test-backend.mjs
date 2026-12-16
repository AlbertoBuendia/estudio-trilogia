import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';

const db = new PGlite({ extensions: { btree_gist } });

let checks = 0;

async function pass(name, action) {
  await action();
  checks++;
  console.log(`OK ${checks}: ${name}`);
}

try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create schema storage;

    create table auth.users(
      id uuid primary key,
      email text,
      raw_user_meta_data jsonb
    );

    create function auth.uid()
    returns uuid
    language sql stable as $$
      select nullif(
        current_setting('request.jwt.claim.sub', true), ''
      )::uuid
    $$;

    grant usage on schema auth to authenticated, anon;
    grant execute on function auth.uid() to authenticated, anon;

    create table storage.buckets(
      id text primary key,
      name text,
      public boolean,
      file_size_limit bigint,
      allowed_mime_types text[]
    );

    create table storage.objects(
      id uuid default gen_random_uuid(),
      bucket_id text,
      name text
    );

    alter table storage.objects enable row level security;

    create function storage.foldername(name text)
    returns text[]
    language sql immutable as $$
      select string_to_array(name, '/')
    $$;

    grant usage on schema storage to authenticated;
    grant all on storage.objects to authenticated;

    create publication supabase_realtime;
  `);

  // PRUEBA 1: CARGAR LAS CUATRO MIGRACIONES

  await pass('Migración SQL completa', async () => {
    await db.exec(
      await fs.readFile(
        'supabase/migrations/202611140001_initial.sql',
        'utf8'
      )
    );

    await db.exec(
      await fs.readFile(
        'supabase/migrations/202611140002_reminders.sql',
        'utf8'
      )
    );

    await db.exec(
      await fs.readFile(
        'supabase/migrations/202611140003_checkout.sql',
        'utf8'
      )
    );

    await db.exec(
      await fs.readFile(
        'supabase/migrations/202612010004_general_admin.sql',
        'utf8'
      )
    );

    await db.exec(
      await fs.readFile('supabase/seed.sql', 'utf8')
    );
  });

  const ids = {
    customer: '00000000-0000-0000-0000-000000000001',
    other: '00000000-0000-0000-0000-000000000002',
    marcel: '00000000-0000-0000-0000-000000000003',
    gini: '00000000-0000-0000-0000-000000000004',
    azura: '00000000-0000-0000-0000-000000000005'
  };

  for (const [name, id] of Object.entries(ids)) {
    await db.query(
      'insert into auth.users values($1,$2,$3)',
      [
        id,
        `${name}@example.test`,
        JSON.stringify({
          name,
          phone: '0990000000',
          studioId: 'gini'
        })
      ]
    );
  }

  for (const studio of ['marcel', 'gini', 'azura']) {
    await db.query(
      'insert into public.memberships values($1,$2)',
      [ids[studio], studio]
    );
  }

  const session = async (name) => {
    await db.exec('reset role');

    await db.query(
      "select set_config('request.jwt.claim.sub',$1,false)",
      [ids[name] ?? '']
    );

    await db.exec('set role authenticated');
  };

  const cmd = async (action, payload) =>
    (
      await db.query(
        'select public.app_command($1,$2) as result',
        [action, JSON.stringify(payload)]
      )
    ).rows[0].result;

  const snapshot = async () =>
    (
      await db.query(
        'select public.app_snapshot() as result'
      )
    ).rows[0].result;

  const tomorrow = new Date(Date.now() + 86400000);

  while (tomorrow.getUTCDay() === 0) {
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  }

  const date = tomorrow.toISOString().slice(0, 10);

  await session('customer');

  // PRUEBA 2

  await pass(
    'Registro no permite autoasignarse administradora',
    async () => {
      assert.equal(
        (await snapshot()).profile.studioId,
        null
      );
    }
  );

  let a;

  // PRUEBA 3

  await pass(
    'Cliente reserva, precio y duración vienen del servidor',
    async () => {
      a = await cmd('reserve', {
        studioId: 'gini',
        serviceId: 'gs-0',
        date,
        start: 600,
        name: 'forged',
        minutes: 1,
        price: 999
      });

      assert.equal(a.minutes, 30);
      assert.equal(a.name, 'customer');
      assert.equal(a.status, 'confirmed');
    }
  );

  // PRUEBA 4

  await pass('Solapamiento se rechaza', async () => {
    await assert.rejects(
      cmd('reserve', {
        studioId: 'gini',
        serviceId: 'gs-1',
        date,
        start: 600
      }),
      /Horario no disponible/
    );
  });

  // PRUEBA 5

  await pass(
    'Cliente no modifica catálogo ni su rol',
    async () => {
      await assert.rejects(
        cmd('studio', { id: 'gini' }),
        /Solo puedes/
      );

      await assert.rejects(
        db.query(
          'insert into public.memberships values($1,$2)',
          [ids.customer, 'gini']
        ),
        /permission denied/
      );
    }
  );

  await session('other');

  // PRUEBA 6

  await pass(
    'Otro cliente ve ocupación sin nombre, teléfono ni identificador privado',
    async () => {
      const data = await snapshot();

      assert.equal(
        data.appointments.some(x => x.id === a.id),
        false
      );

      assert.equal(
        data.appointments.some(x => x.name === 'customer'),
        false
      );

      assert.equal(
        data.appointments.some(
          x => x.start === 600 && x.studioId === 'gini'
        ),
        true
      );

      assert.equal(
        (await db.query(
          'select * from public.appointments'
        )).rows.length,
        0
      );
    }
  );

  // PRUEBA 7

  await pass(
    'Cliente no puede cancelar citas ajenas',
    async () => {
      await assert.rejects(
        cmd('appointment', {
          id: a.id,
          operation: 'cancel'
        }),
        /No puedes/
      );
    }
  );

  await session('marcel');

  let pending;

  // PRUEBA 8

  await pass(
    'Marcel solicita cita en Gini y bloquea el horario',
    async () => {
      pending = await cmd('reserve', {
        studioId: 'gini',
        serviceId: 'gs-1',
        date,
        start: 660,
        name: 'Cliente presencial',
        phone: '0990000000'
      });

      assert.equal(pending.status, 'pending');

      await assert.rejects(
        cmd('appointment', {
          id: pending.id,
          operation: 'accept'
        }),
        /No puedes/
      );
    }
  );

  await session('other');

  // PRUEBA 9

  await pass(
    'Cliente no cancela citas presenciales sin usuario asociado',
    async () => {
      await assert.rejects(
        cmd('appointment', {
          id: pending.id,
          operation: 'cancel'
        }),
        /No puedes/
      );
    }
  );

  await session('gini');

  // PRUEBA 10

  await pass('Gini recibe notificación y acepta', async () => {
    assert.ok(
      (await snapshot()).notices.some(
        n => n.message.includes('Solicitud pendiente')
      )
    );

    await cmd('appointment', {
      id: pending.id,
      operation: 'accept'
    });

    assert.equal(
      (await snapshot()).appointments.find(
        x => x.id === pending.id
      ).status,
      'confirmed'
    );
  });

  // PRUEBA 11

  await pass(
    'Horario no puede invalidar citas ya reservadas',
    async () => {
      const studio = (await snapshot()).studios.find(
        s => s.id === 'gini'
      );

      studio.exceptions = { [date]: [] };

      await assert.rejects(
        cmd('studio', studio),
        /Reprograma/
      );
    }
  );

  // PRUEBA 12

  await pass(
    'Reprogramar libera el intervalo anterior',
    async () => {
      await cmd('appointment', {
        id: pending.id,
        operation: 'move',
        date,
        start: 780
      });

      await cmd('reserve', {
        studioId: 'gini',
        serviceId: 'gs-0',
        date,
        start: 660,
        name: 'Libre',
        phone: '0990000000'
      });
    }
  );

  await session('marcel');

  let rejected;

  // PRUEBA 13

  await pass(
    'Marcel recibe respuesta y no modifica cita ajena',
    async () => {
      assert.ok(
        (await snapshot()).notices.some(
          n => n.message.includes('aceptada')
        )
      );

      await assert.rejects(
        cmd('appointment', {
          id: pending.id,
          operation: 'cancel'
        }),
        /No puedes/
      );

      rejected = await cmd('reserve', {
        studioId: 'gini',
        serviceId: 'gs-0',
        date,
        start: 900,
        name: 'Otra',
        phone: '0990000000'
      });
    }
  );

  await session('gini');

  // PRUEBA 14

  await pass('Rechazo libera horario', async () => {
    await cmd('appointment', {
      id: rejected.id,
      operation: 'reject'
    });

    await cmd('reserve', {
      studioId: 'gini',
      serviceId: 'gs-0',
      date,
      start: 900,
      name: 'Disponible',
      phone: '0990000000'
    });
  });

  // PRUEBA 15

  await pass('Servicios se validan en servidor', async () => {
    const studio = (await snapshot()).studios.find(
      s => s.id === 'gini'
    );

    studio.services[0].minutes = -1;

    await assert.rejects(
      cmd('studio', studio),
      /Servicio inválido/
    );
  });

  // PRUEBA 16

  await pass(
    'Horarios especiales admiten atención parcial',
    async () => {
      const studio = (await snapshot()).studios.find(
        s => s.id === 'gini'
      );

      const later = new Date(tomorrow);

      later.setUTCDate(later.getUTCDate() + 7);

      const day = later.toISOString().slice(0, 10);

      studio.exceptions = {
        [day]: [{ open: 840, close: 960 }]
      };

      await cmd('studio', studio);

      await assert.rejects(
        cmd('reserve', {
          studioId: 'gini',
          serviceId: 'gs-0',
          date: day,
          start: 600,
          name: 'X',
          phone: '0990000000'
        }),
        /Horario no disponible/
      );

      await cmd('reserve', {
        studioId: 'gini',
        serviceId: 'gs-0',
        date: day,
        start: 840,
        name: 'X',
        phone: '0990000000'
      });
    }
  );

  // PRUEBA 17

  await pass('No se cobra una cita futura', async () => {
    await assert.rejects(
      cmd('appointment', {
        id: a.id,
        operation: 'complete'
      }),
      /haber comenzado/
    );

    await assert.rejects(
      cmd('payment', {
        appointmentId: a.id,
        amount: 20,
        method: 'Efectivo'
      }),
      /atendidas/
    );
  });

  await db.exec('reset role');

  await db.query(
    'update public.appointments set day=current_date-2 where id=$1',
    [a.id]
  );

  await session('gini');

  const checkout = (id, amount, method) =>
    db.query(
      'select public.complete_and_charge($1,$2,$3)',
      [id, amount, method]
    );

  // PRUEBA 18

  await pass(
    'Cobro inválido conserva cita confirmada y no registra ingreso',
    async () => {
      await assert.rejects(
        checkout(a.id, -1, 'Efectivo'),
        /valor cobrado/
      );

      await assert.rejects(
        checkout(a.id, 12.345, 'Efectivo'),
        /valor cobrado/
      );

      assert.equal(
        (await snapshot()).appointments.find(
          x => x.id === a.id
        ).status,
        'confirmed'
      );

      assert.equal(
        (await snapshot()).payments.length,
        0
      );
    }
  );

  await session('marcel');

  // PRUEBA 19

  await pass(
    'Otra administradora no puede cerrar y cobrar una cita ajena',
    async () => {
      await assert.rejects(
        checkout(a.id, 20, 'Efectivo'),
        /No puedes/
      );
    }
  );

  await db.exec('reset role');

  await db.query(
    "insert into public.payments(studio_id,appointment_id,amount,method) values('gini',$1,20,'Efectivo')",
    [a.id]
  );

  await session('gini');

  // PRUEBA 20

  await pass(
    'Si falla el cobro se revierte la atención y sus notificaciones',
    async () => {
      const count = (await snapshot()).notices.length;

      await assert.rejects(
        checkout(a.id, 20, 'Efectivo'),
        /unique constraint/
      );

      assert.equal(
        (await snapshot()).appointments.find(
          x => x.id === a.id
        ).status,
        'confirmed'
      );

      assert.equal(
        (await snapshot()).notices.length,
        count
      );
    }
  );

  await db.exec('reset role');

  await db.query(
    'delete from public.payments where appointment_id=$1',
    [a.id]
  );

  await session('gini');

  // PRUEBA 21

  await pass(
    'Atención y cobro juntos, sin duplicados',
    async () => {
      await checkout(a.id, 20, 'Transferencia');

      assert.equal(
        (await snapshot()).appointments.find(
          x => x.id === a.id
        ).status,
        'completed'
      );

      assert.equal(
        (await snapshot()).payments[0].amount,
        20
      );

      await assert.rejects(
        checkout(a.id, 20, 'Transferencia'),
        /cerrada/
      );

      assert.equal(
        (await snapshot()).payments.length,
        1
      );
    }
  );

  await db.exec('reset role');

  // PRUEBA 22

  await pass(
    'Recordatorios internos sin duplicados',
    async () => {
      await db.query(`
        insert into public.appointments(
          studio_id,
          customer_id,
          created_by,
          day,
          start_min,
          minutes,
          status,
          data
        )
        values(
          'azura',
          $1,
          $1,
          ((now() at time zone 'America/Guayaquil')
            + interval '2 hours')::date,
          (extract(hour from (
            (now() at time zone 'America/Guayaquil')
            + interval '2 hours'
          ))::int)*60,
          30,
          'confirmed',
          '{"serviceName":"Recordatorio de prueba"}'
        )
      `, [ids.customer]);

      const first = await db.query(
        'select public.enqueue_reminders() as count'
      );

      assert.ok(first.rows[0].count >= 1);

      const second = await db.query(
        'select public.enqueue_reminders() as count'
      );

      assert.equal(second.rows[0].count, 0);
    }
  );

  await session('marcel');

  // PRUEBA 23

  await pass('Ingresos privados por estudio', async () => {
    assert.equal(
      (await snapshot()).payments.length,
      0
    );

    assert.equal(
      (await db.query(
        'select * from public.payments'
      )).rows.length,
      0
    );
  });

  // PRUEBA 24

  await pass(
    'Storage prohíbe subir a otra área',
    async () => {
      await db.query(
        "insert into storage.objects(bucket_id,name) values('studio-images','marcel/test.jpg')"
      );

      await assert.rejects(
        db.query(
          "insert into storage.objects(bucket_id,name) values('studio-images','gini/test.jpg')"
        ),
        /row-level security/
      );
    }
  );

  // PRUEBA 25

  await pass(
    'Funciones internas inaccesibles a clientes',
    async () => {
      await assert.rejects(
        db.query(
          "select public.can_book('gini',current_date,600,30)"
        ),
        /permission denied/
      );

      await assert.rejects(
        db.query(
          "update public.appointments set status='cancelled'"
        ),
        /permission denied/
      );
    }
  );

  await db.exec('reset role; set role anon');

  // PRUEBA 26

  await pass('Anónimos no leen ni reservan', async () => {
    await assert.rejects(
      db.query('select public.app_snapshot()'),
      /permission denied/
    );

    await assert.rejects(
      db.query('select * from public.appointments'),
      /permission denied/
    );
  });

  // =====================================================
  // NUEVAS PRUEBAS DEL ADMINISTRADOR GENERAL
  // =====================================================

  await db.exec('reset role');

  ids.general = '00000000-0000-0000-0000-000000000006';

  await db.query(
    'insert into auth.users values($1,$2,$3)',
    [
      ids.general,
      'general@example.test',
      JSON.stringify({
        name: 'General',
        phone: '0990000000'
      })
    ]
  );

  await db.query(
    'insert into public.general_admins(user_id) values($1)',
    [ids.general]
  );

  await session('general');

  // PRUEBA 27

  await pass(
    'Administrador general sin membresía individual',
    async () => {
      const profile = (await snapshot()).profile;

      assert.equal(profile.isGeneralAdmin, true);
      assert.equal(profile.studioId, null);
    }
  );

  // PRUEBA 28

  await pass(
    'General consulta citas e ingresos de otros estudios',
    async () => {
      const data = await snapshot();

      assert.ok(
        data.appointments.some(x => x.id === a.id)
      );

      assert.ok(
        data.payments.some(
          p => p.appointmentId === a.id
        )
      );

      assert.ok(
        (await db.query(
          'select * from public.payments'
        )).rows.some(
          p => p.appointment_id === a.id
        )
      );
    }
  );

  // Eliminar únicamente la cita artificial de recordatorios
// de la base de datos temporal de pruebas.

await db.exec('reset role');

await db.query(`
  delete from public.appointments
  where studio_id = 'azura'
  and data->>'serviceName' = 'Recordatorio de prueba'
`);

await db.exec(`
  delete from public.availability
  where not exists (
    select 1
    from public.appointments a
    where a.studio_id = availability.studio_id
    and a.day = availability.day
    and a.start_min = availability.start_min
    and a.minutes = availability.minutes
    and a.status in ('pending', 'confirmed', 'completed')
  )
`);

await session('general');
  // PRUEBA 29

  await pass(
    'General administra catálogo de los tres estudios',
    async () => {
      for (const sid of ['marcel', 'gini', 'azura']) {
        const studio = (await snapshot()).studios.find(
          s => s.id === sid
        );

        const quote = 'Prueba general ' + sid;

        await cmd('studio', {
          ...studio,
          quote
        });

        assert.equal(
          (await snapshot()).studios.find(
            s => s.id === sid
          ).quote,
          quote
        );
      }
    }
  );

  // PRUEBA 30

  await pass(
    'General puede subir imágenes a los tres estudios',
    async () => {
      for (const sid of ['marcel', 'gini', 'azura']) {
        await db.query(
          'insert into storage.objects(bucket_id,name) values($1,$2)',
          ['studio-images', sid + '/general-test.jpg']
        );
      }

      await assert.rejects(
        db.query(
          "insert into storage.objects(bucket_id,name) values('studio-images','otro/test.jpg')"
        ),
        /row-level security/
      );
    }
  );

  // PRUEBA 31

  await pass(
    'General registra citas confirmadas en los tres estudios y puede cancelarlas',
    async () => {
      const later = new Date(tomorrow);

      later.setUTCDate(later.getUTCDate() + 14);

      const day = later.toISOString().slice(0, 10);

      for (const sid of ['marcel', 'gini', 'azura']) {
        const studio = (await snapshot()).studios.find(
          s => s.id === sid
        );

        const service = studio.services[0];

        const hours =
          studio.exceptions?.[day] ??
          studio.hours?.[String(later.getUTCDay())] ??
          [{
            open: 540,
            close: studio.close ?? 1080
          }];

        const period = hours.find(
          p =>
            Math.ceil(p.open / 30) * 30 +
            service.minutes <= p.close
        );

        assert.ok(
          period,
          'Sin horario de prueba para ' + sid
        );

        const booking = await cmd('reserve', {
          studioId: sid,
          serviceId: service.id,
          date: day,
          start: Math.ceil(period.open / 30) * 30,
          name: 'Prueba general',
          phone: '0990000000'
        });

        assert.equal(booking.status, 'confirmed');

        await cmd('appointment', {
          id: booking.id,
          operation: 'cancel'
        });

        assert.equal(
          (await snapshot()).appointments.find(
            x => x.id === booking.id
          ).status,
          'cancelled'
        );
      }
    }
  );

  // PREPARAR CITAS PASADAS PARA PROBAR COBROS

  await db.exec('reset role');

  const pastIds = [];

  for (const sid of ['marcel', 'gini', 'azura']) {
    const result = await db.query(`
      insert into public.appointments(
        studio_id,
        created_by,
        day,
        start_min,
        minutes,
        status,
        data
      )
      values(
        $1,
        $2,
        current_date-10,
        600,
        30,
        'confirmed',
        $3
      )
      returning id
    `, [
      sid,
      ids.general,
      JSON.stringify({
        name: 'Prueba de cobro',
        serviceName: 'Prueba'
      })
    ]);

    pastIds.push(result.rows[0].id);
  }

  await session('general');

  // PRUEBA 32

  await pass(
    'General registra atención y cobro en los tres estudios',
    async () => {
      for (const id of pastIds) {
        await checkout(id, 15, 'Efectivo');
      }

      const data = await snapshot();

      for (const id of pastIds) {
        assert.equal(
          data.appointments.find(x => x.id === id).status,
          'completed'
        );

        assert.equal(
          data.payments.find(
            p => p.appointmentId === id
          ).amount,
          15
        );
      }

      assert.deepEqual(
        [
          ...new Set(
            data.payments
              .filter(p => pastIds.includes(p.appointmentId))
              .map(p => p.studioId)
          )
        ].sort(),
        ['azura', 'gini', 'marcel']
      );
    }
  );

  // PRUEBA 33

  await pass(
    'General consulta y marca avisos de otros estudios',
    async () => {
      const notice = (await snapshot()).notices.find(
        n => n.recipient === 'azura' && !n.read
      );

      assert.ok(notice);

      await cmd('notice', {
        id: notice.id
      });

      assert.equal(
        (await snapshot()).notices.find(
          n => n.id === notice.id
        ).read,
        true
      );
    }
  );

  await session('customer');

  // PRUEBA 34

  await pass(
    'Cliente no puede autoasignarse administrador general',
    async () => {
      assert.equal(
        (await snapshot()).profile.isGeneralAdmin,
        false
      );

      await assert.rejects(
        db.query(
          'insert into public.general_admins(user_id) values($1)',
          [ids.customer]
        ),
        /permission denied/
      );
    }
  );

  await session('marcel');

  // PRUEBA 35

  await pass(
    'Administrador individual no adquiere privilegios generales',
    async () => {
      const data = await snapshot();

      assert.equal(
        data.profile.isGeneralAdmin,
        false
      );

      assert.equal(
        data.profile.studioId,
        'marcel'
      );

      await assert.rejects(
        cmd(
          'studio',
          data.studios.find(s => s.id === 'azura')
        ),
        /Solo puedes/
      );

      await assert.rejects(
        db.query(
          'insert into public.general_admins(user_id) values($1)',
          [ids.marcel]
        ),
        /permission denied/
      );

      assert.ok(
        data.payments.every(
          p => p.studioId === 'marcel'
        )
      );
    }
  );

  // RESULTADO FINAL

  console.log(
    `${checks} comprobaciones de PostgreSQL superadas.`
  );

} catch (error) {
  console.error(error.message, error.where ?? '');
  process.exitCode = 1;

} finally {
  await db.close();
}