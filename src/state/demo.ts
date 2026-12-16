import { computed, reactive } from 'vue';

import { studioById, studios, type Studio } from '../data/studios';
import { studioAvailable, validateStudio, hoursFor, type Notice, type Payment } from '../domain/management';
import { type Appointment, timeLabel } from '../domain/scheduling';
import { backend, cloudEnabled, command } from '../lib/backend';

export { cloudEnabled };

interface Profile {
  id: string;
  name: string;
  email: string;
  phone: string;
  studioId?: string;
  isGeneralAdmin?: boolean;
}
interface Account extends Profile {
  salt: string;
  hash: string;
}
const prefix = 'trilogia.demo.v1.';
function read<T>(key: string, fallback: T): T {
  try {
    if (['appointments', 'payments', 'notices'].includes(key)) {
      const operations = JSON.parse(localStorage.getItem(prefix + 'operations') || 'null');
      if (operations && Object.hasOwn(operations, key)) return operations[key] as T;
    }
    return JSON.parse(localStorage.getItem(prefix + key) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    if (['appointments', 'payments', 'notices'].includes(key)) {
      const operations = {
        appointments: read('appointments', []),
        payments: read('payments', []),
        notices: read('notices', []),
        [key]: value,
      };
      localStorage.setItem(prefix + 'operations', JSON.stringify(operations));
    } else localStorage.setItem(prefix + key, JSON.stringify(value));
  } catch {
    throw Error(
      'No queda espacio en la demostración local. Quita algunas fotos o conecta Supabase para usar almacenamiento compartido.',
    );
  }
}
export const demo = reactive({
  profile: cloudEnabled ? (null as Profile | null) : read<Profile | null>('profile', null),
  appointments: cloudEnabled ? ([] as Appointment[]) : read<Appointment[]>('appointments', []),
  notices: cloudEnabled ? ([] as Notice[]) : read<Notice[]>('notices', []),
  payments: cloudEnabled ? ([] as Payment[]) : read<Payment[]>('payments', []),
  connectionError: '',
});
if (!cloudEnabled) {
  const saved = read<Studio[]>('studios', []);
  for (const studio of saved) {
    const target = studioById(studio.id);
    if (target) Object.assign(target, studio);
  }
}
export const isGeneralAdmin = computed(() => cloudEnabled && demo.profile?.isGeneralAdmin === true);
export const isAdmin = computed(() => isGeneralAdmin.value || !!demo.profile?.studioId);
export const myNotices = computed(() =>
  demo.notices
    .filter((n) => n.recipient === demo.profile?.id || n.recipient === demo.profile?.studioId ||
      (isGeneralAdmin.value && studios.some((s) => s.id === n.recipient)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
);
export const myAppointments = computed(() =>
  demo.appointments
    .filter((a) => a.userId === demo.profile?.id)
    .sort((a, b) => `${a.date}${time(a.start)}`.localeCompare(`${b.date}${time(b.start)}`)),
);
const time = (n: number) => String(n).padStart(4, '0');
function refresh() {
  if (cloudEnabled) return;
  demo.appointments = read<Appointment[]>('appointments', []);
  demo.notices = read<Notice[]>('notices', []);
  demo.payments = read<Payment[]>('payments', []);
  for (const studio of read<Studio[]>('studios', [])) {
    const target = studioById(studio.id);
    if (target) Object.assign(target, studio);
  }
}
window.addEventListener('storage', refresh);
async function passwordHash(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 120000, hash: 'SHA-256' },
    key,
    256,
  );
  return Array.from(new Uint8Array(bits), (n) => n.toString(16).padStart(2, '0')).join('');
}
export async function register(name: string, email: string, phone: string, password: string): Promise<void> {
  if (
    !name.trim() ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !/^[+\d\s()-]{7,20}$/.test(phone) ||
    password.length < 8
  )
    throw Error('Revisa tus datos. La contraseña debe tener al menos 8 caracteres.');
  if (backend) {
    const { data, error } = await backend.auth.signUp({
      email,
      password,
      options: {
        data: { name: name.trim(), phone: phone.trim() },
        ...(import.meta.env.VITE_PUBLIC_APP_URL
          ? { emailRedirectTo: `${import.meta.env.VITE_PUBLIC_APP_URL.replace(/\/$/, '')}/acceso` }
          : {}),
      },
    });
    if (error) throw Error(error.message);
    if (!data.session) throw Error('Revisa tu correo para confirmar la cuenta y luego inicia sesión.');
    await refreshCloud();
    return;
  }
  const accounts = read<Account[]>('accounts', []);
  const normalized = email.trim().toLowerCase();
  if (accounts.some((a) => a.email === normalized))
    throw Error('Ya existe una cuenta de prueba con ese correo en este dispositivo.');
  const salt = crypto.randomUUID();
  const account: Account = {
    id: crypto.randomUUID(),
    name: name.trim(),
    email: normalized,
    phone: phone.trim(),
    salt,
    hash: await passwordHash(password, salt),
  };
  write('accounts', [...accounts, account]);
  setProfile(account);
}
function setProfile(account: Profile) {
  const profile = {
    id: account.id,
    name: account.name,
    email: account.email,
    phone: account.phone,
    studioId: account.studioId,
  };
  write('profile', profile);
  demo.profile = profile;
}
export async function login(email: string, password: string): Promise<void> {
  if (backend) {
    const { error } = await backend.auth.signInWithPassword({ email, password });
    if (error)
      throw Error('No se pudo iniciar sesión. Revisa el correo, la contraseña y la confirmación de tu cuenta.');
    await refreshCloud();
    return;
  }
  const account = read<Account[]>('accounts', []).find((a) => a.email === email.trim().toLowerCase());
  if (!account || (await passwordHash(password, account.salt)) !== account.hash)
    throw Error('Correo o contraseña incorrectos. Usa una cuenta de prueba creada en este dispositivo.');
  setProfile(account);
}
export function enterDemo(): void {
  if (cloudEnabled) throw Error('Inicia sesión para reservar.');
  setProfile({ id: 'visitor', name: 'Visitante de prueba', email: '', phone: '' });
}
export async function logout(): Promise<void> {
  if (backend) {
    const { error } = await backend.auth.signOut();
    if (error) throw Error(error.message);
  }
  localStorage.removeItem(prefix + 'profile');
  demo.profile = null;
  if (cloudEnabled) {
    demo.appointments = [];
    demo.notices = [];
    demo.payments = [];
  }
}
export async function updateProfile(name: string, phone: string): Promise<void> {
  if (!demo.profile || !name.trim() || (phone && !/^[+\d\s()-]{7,20}$/.test(phone)))
    throw Error('Revisa el nombre y el teléfono.');
  if (backend) {
    await command('profile', { name: name.trim(), phone: phone.trim() });
    await refreshCloud();
    return;
  }
  const profile = { ...demo.profile, name: name.trim(), phone: phone.trim() };
  const accounts = read<Account[]>('accounts', []);
  write(
    'accounts',
    accounts.map((a) => (a.id === profile.id ? { ...a, ...profile } : a)),
  );
  setProfile(profile);
}
export async function reserve(
  studioId: string,
  serviceId: string,
  date: string,
  start: number,
  notes: string,
): Promise<Appointment> {
  if (backend) {
    const result = await command('reserve', { studioId, serviceId, date, start, notes });
    await refreshCloud();
    return result;
  }
  const run = () => {
    refresh();
    const studio = studioById(studioId);
    const service = studio?.services.find((s) => s.id === serviceId);
    if (!demo.profile || !studio || !service) throw Error('Selecciona un estudio y un servicio válidos.');
    if (!studioAvailable(studio, date, start, service.minutes, demo.appointments))
      throw Error('Ese horario ya no está disponible. Selecciona otro.');
    const appointment: Appointment = {
      id: crypto.randomUUID(),
      userId: demo.profile.id,
      name: demo.profile.name,
      studioId,
      serviceId,
      serviceName: service.name,
      date,
      start,
      minutes: service.minutes,
      notes: notes.trim().slice(0, 500),
      status: 'confirmed',
      price: service.price ?? 0,
      createdBy: demo.profile.id,
      createdAt: new Date().toISOString(),
    };
    const updated = [...demo.appointments, appointment];
    write('appointments', updated);
    demo.appointments = updated;
    notify(studioId, `Nueva cita: ${appointment.name}, ${date} a las ${timeLabel(start)}.`);
    return appointment;
  };
  return navigator.locks ? navigator.locks.request('trilogia-reservations', run) : run();
}
export async function cancelAppointment(id: string): Promise<void> {
  if (backend) {
    await command('appointment', { id, operation: 'cancel' });
    await refreshCloud();
    return;
  }
  const run = () => {
    refresh();
    const appointment = demo.appointments.find((a) => a.id === id && a.userId === demo.profile?.id);
    if (!appointment) throw Error('No se encontró esta cita.');
    if (!['pending', 'confirmed'].includes(appointment.status)) throw Error('Esta cita ya no se puede cancelar.');
    const updated = demo.appointments.map((a) => (a.id === id ? { ...a, status: 'cancelled' as const } : a));
    write('appointments', updated);
    demo.appointments = updated;
    notify(appointment.studioId, `Cita cancelada: ${appointment.name}, ${appointment.date}.`);
  };
  return navigator.locks ? navigator.locks.request('trilogia-reservations', run) : run();
}

function notify(recipient: string, message: string): void {
  demo.notices.push({ id: crypto.randomUUID(), recipient, message, read: false, createdAt: new Date().toISOString() });
  write('notices', demo.notices);
}
export function enterAdminDemo(studioId: string): void {
  if (cloudEnabled) throw Error('Acceso de demostración deshabilitado.');
  const studio = studioById(studioId);
  if (!studio) throw Error('Estudio inválido.');
  setProfile({ id: `admin-${studioId}`, name: studio.owner, email: '', phone: '', studioId });
}
function requireAdmin(studioId?: string): void {
  if (isGeneralAdmin.value) return;
  if (!demo.profile?.studioId || (studioId && demo.profile.studioId !== studioId))
    throw Error('Solo la responsable de este estudio puede hacer este cambio.');
}
async function locked<T>(action: () => T | Promise<T>): Promise<T> {
  const run = (): T | Promise<T> => {
    refresh();
    return action();
  };
  return navigator.locks ? navigator.locks.request('trilogia-reservations', run) : run();
}
export async function saveStudio(value: Studio): Promise<void> {
  requireAdmin(value.id);
  validateStudio(value);
  if (backend) {
    await command('studio', value);
    await refreshCloud();
    return;
  }
  await locked(() => {
    const conflict = demo.appointments.some(
      (a) =>
        a.studioId === value.id &&
        ['pending', 'confirmed'].includes(a.status) &&
        new Date(`${a.date}T${timeLabel(a.start)}:00-05:00`).getTime() > Date.now() &&
        !hoursFor(value, a.date).some((p) => a.start >= p.open && a.start + a.minutes <= p.close),
    );
    if (conflict) throw Error('Ese horario dejaría citas fuera de atención. Reprograma o cancela esas citas primero.');
    const updated = studios.map((s) => (s.id === value.id ? value : s));
    write('studios', updated);
    Object.assign(studioById(value.id)!, JSON.parse(JSON.stringify(value)));
  });
}
export async function staffReserve(
  studioId: string,
  serviceId: string,
  date: string,
  start: number,
  name: string,
  phone: string,
  notes: string,
): Promise<void> {
  requireAdmin();
  if (!name.trim() || !/^[+\d\s()-]{7,20}$/.test(phone)) throw Error('Escribe el nombre y un teléfono válido.');
  if (backend) {
    await command('reserve', { studioId, serviceId, date, start, name, phone, notes });
    await refreshCloud();
    return;
  }
  await locked(() => {
    const studio = studioById(studioId)!;
    const service = studio?.services.find((s) => s.id === serviceId);
    if (!service || !studioAvailable(studio, date, start, service.minutes, demo.appointments))
      throw Error('El horario ya no está disponible.');
    const pending = demo.profile!.studioId !== studioId;
    const appointment: Appointment = {
      id: crypto.randomUUID(),
      userId: '',
      createdBy: demo.profile!.id,
      requestedByStudio: demo.profile!.studioId,
      studioId,
      serviceId,
      serviceName: service.name,
      name: name.trim(),
      phone: phone.trim(),
      date,
      start,
      minutes: service.minutes,
      price: service.price ?? 0,
      notes: notes.trim().slice(0, 500),
      status: pending ? 'pending' : 'confirmed',
      createdAt: new Date().toISOString(),
    };
    const updated = [...demo.appointments, appointment];
    write('appointments', updated);
    demo.appointments = updated;
    notify(
      studioId,
      `${pending ? 'Solicitud de ' + studioById(demo.profile!.studioId!)!.name : 'Nueva cita'}: ${name}, ${date} a las ${timeLabel(start)}. ${pending ? 'Acepta o rechaza en tu agenda.' : ''}`,
    );
  });
}
export async function changeAppointment(
  id: string,
  operation: 'accept' | 'reject' | 'cancel' | 'move' | 'complete',
  date?: string,
  start?: number,
): Promise<void> {
  requireAdmin();
  if (backend) {
    await command('appointment', { id, operation, date, start });
    await refreshCloud();
    return;
  }
  await locked(() => {
    const a = demo.appointments.find((x) => x.id === id);
    if (!a) throw Error('Cita no encontrada.');
    requireAdmin(a.studioId);
    if (['cancelled', 'rejected', 'completed'].includes(a.status)) throw Error('La cita ya está cerrada.');
    if (['accept', 'reject'].includes(operation) && a.status !== 'pending')
      throw Error('La solicitud ya fue resuelta.');
    if (
      operation === 'complete' &&
      (a.status !== 'confirmed' || new Date(`${a.date}T${timeLabel(a.start)}:00-05:00`).getTime() > Date.now())
    )
      throw Error('Solo puedes finalizar una cita confirmada que ya haya comenzado.');
    const next = { ...a };
    if (operation === 'move') {
      if (
        !date ||
        start === undefined ||
        !studioAvailable(studioById(a.studioId)!, date, start, a.minutes, demo.appointments, a.id)
      )
        throw Error('El nuevo horario no está disponible.');
      next.date = date;
      next.start = start;
    } else
      next.status = ({ accept: 'confirmed', reject: 'rejected', cancel: 'cancelled', complete: 'completed' } as const)[
        operation
      ];
    const updated = demo.appointments.map((x) => (x.id === id ? next : x));
    write('appointments', updated);
    demo.appointments = updated;
    const message = `${a.name}: ${operation === 'move' ? 'cita reprogramada' : next.status === 'confirmed' ? 'solicitud aceptada' : next.status === 'rejected' ? 'solicitud rechazada' : next.status === 'completed' ? 'cita atendida' : 'cita cancelada'}. ${next.date}, ${timeLabel(next.start)}.`;
    if (a.userId) notify(a.userId, message);
    if (a.requestedByStudio && a.requestedByStudio !== a.studioId) notify(a.requestedByStudio, message);
    notify(a.studioId, message);
  });
}
export async function recordPayment(appointmentId: string, amount: number, method: string): Promise<void> {
  requireAdmin();
  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > 10000 ||
    !['Efectivo', 'Transferencia', 'Tarjeta'].includes(method)
  )
    throw Error('Revisa el importe y el medio de pago.');
  if (backend) {
    await command('payment', { appointmentId, amount, method });
    await refreshCloud();
    return;
  }
  await locked(() => {
    const a = demo.appointments.find((x) => x.id === appointmentId);
    if (!a || a.status !== 'completed') throw Error('Primero marca la cita como atendida.');
    requireAdmin(a.studioId);
    if (demo.payments.some((p) => p.appointmentId === appointmentId))
      throw Error('El cobro de esta cita ya fue registrado.');
    const payment = {
      id: crypto.randomUUID(),
      studioId: a.studioId,
      appointmentId,
      amount: Math.round(amount * 100) / 100,
      method,
      createdAt: new Date().toISOString(),
    };
    const updated = [...demo.payments, payment];
    write('payments', updated);
    demo.payments = updated;
  });
}
export async function markNotice(id: string): Promise<void> {
  if (backend) {
    await command('notice', { id });
    await refreshCloud();
    return;
  }
  await locked(() => {
    const n = myNotices.value.find((x) => x.id === id);
    if (n) {
      n.read = true;
      write('notices', demo.notices);
    }
  });
}
export async function uploadPhoto(file: File, studioId: string): Promise<string> {
  requireAdmin(studioId);
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024)
    throw Error('Selecciona una imagen JPG, PNG o WebP de hasta 8 MB.');
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error('No se pudo abrir la imagen. Prueba con otro archivo JPG, PNG o WebP.');
  });
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error('No se pudo preparar la imagen.'))), 'image/jpeg', 0.8),
  );
  if (backend) {
    const path = `${studioId}/${crypto.randomUUID()}.jpg`;
    const { error } = await backend.storage
      .from('studio-images')
      .upload(path, blob, { contentType: 'image/jpeg', upsert: false });
    if (error) throw Error(error.message);
    return backend.storage.from('studio-images').getPublicUrl(path).data.publicUrl;
  }
  return canvas.toDataURL('image/jpeg', 0.8);
}
export async function refreshCloud(): Promise<void> {
  if (!backend) return;
  const { data, error } = await backend.rpc('app_snapshot');
  if (error) {
    demo.connectionError =
      'No se pudieron sincronizar los datos. Comprueba la conexión y la configuración del servidor.';
    throw Error(error.message);
  }
  const { data: sessionData } = await backend.auth.getSession();
  if (!sessionData.session || data.profile?.id !== sessionData.session.user.id) return;
  demo.connectionError = '';
  demo.profile = data.profile;
  demo.appointments = data.appointments;
  demo.notices = data.notices;
  demo.payments = data.payments;
  for (const value of data.studios) {
    const studio = studioById(value.id);
    if (studio) Object.assign(studio, value);
  }
}
export async function initializeSession(): Promise<void> {
  if (!backend) return;
  const { data, error } = await backend.auth.getSession();
  if (error) {
    demo.connectionError = error.message;
    return;
  }
  if (data.session) await refreshCloud().catch(() => undefined);
  backend.auth.onAuthStateChange((event, session) => {
    if (!session) {
      demo.profile = null;
      demo.appointments = [];
      demo.notices = [];
      demo.payments = [];
    } else if (event !== 'INITIAL_SESSION')
      setTimeout(() => {
        void refreshCloud().catch(() => undefined);
      }, 0);
  });
  backend
    .channel('app-updates')
    .on('postgres_changes', { event: '*', schema: 'public' }, () => {
      void refreshCloud().catch(() => undefined);
    })
    .subscribe();
  window.addEventListener('online', () => {
    void refreshCloud().catch(() => undefined);
  });
}
export async function requestPasswordReset(email: string): Promise<void> {
  if (!backend)
    throw Error(
      'La recuperación por correo requiere conectar Supabase. En esta demostración puedes crear otra cuenta de prueba.',
    );
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error('Escribe tu correo electrónico primero.');
  const { error } = await backend.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/recuperar` });
  if (error) throw Error(error.message);
}
export async function setNewPassword(password: string): Promise<void> {
  if (!backend || password.length < 8) throw Error('Usa al menos 8 caracteres.');
  const { error } = await backend.auth.updateUser({ password });
  if (error) throw Error(error.message);
}

export async function completeAndCharge(id: string, amount: number, method: string): Promise<void> {
  requireAdmin();
  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > 10000 ||
    Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001 ||
    !['Efectivo', 'Transferencia', 'Tarjeta'].includes(method)
  )
    throw Error('Indica el valor cobrado (mayor que cero, máximo dos decimales) y el medio de pago.');
  if (backend) {
    const { error } = await backend.rpc('complete_and_charge', {
      appointment_id: id,
      charged_amount: amount,
      payment_method: method,
    });
    if (error) throw Error(error.message);
    await refreshCloud();
    return;
  }
  await locked(() => {
    const a = demo.appointments.find((x) => x.id === id);
    if (!a) throw Error('No se encontró la cita.');
    requireAdmin(a.studioId);
    if (a.status !== 'confirmed' || new Date(`${a.date}T${timeLabel(a.start)}:00-05:00`).getTime() > Date.now())
      throw Error('La cita debe estar confirmada y haber comenzado.');
    if (demo.payments.some((p) => p.appointmentId === id)) throw Error('Esta cita ya tiene un cobro registrado.');
    const createdAt = new Date().toISOString();
    const appointments = demo.appointments.map((x) => (x.id === id ? { ...x, status: 'completed' as const } : x));
    const payments = [
      ...demo.payments,
      { id: crypto.randomUUID(), studioId: a.studioId, appointmentId: id, amount, method, createdAt },
    ];
    const recipients = new Set([a.studioId, a.userId, a.requestedByStudio].filter((r): r is string => !!r));
    const notices = [
      ...demo.notices,
      ...Array.from(recipients, (recipient) => ({
        id: crypto.randomUUID(),
        recipient,
        message: `${a.name}: cita atendida. ${a.date}, ${timeLabel(a.start)}.`,
        createdAt,
        read: false,
      })),
    ];
    // One storage write: an error cannot leave an attended appointment without its payment.
    write('operations', { appointments, payments, notices });
    demo.appointments = appointments;
    demo.payments = payments;
    demo.notices = notices;
  });
}
