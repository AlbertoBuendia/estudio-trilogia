import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const cloudEnabled = Boolean(url && key);
export const backend = cloudEnabled ? createClient(url, key) : null;

export async function command(action: string, payload: unknown): Promise<any> {
  if (!backend) throw Error('No hay conexión configurada.');
  const { data, error } = await backend.rpc('app_command', { action, payload });
  if (error) throw Error(error.message);
  return data;
}
