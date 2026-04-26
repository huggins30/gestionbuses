/**
 * Utilidades de fechas en hora LOCAL (Venezuela UTC-4).
 *
 * Problema: new Date().toISOString() siempre devuelve UTC.
 * A las 8:00 PM VEN (20:00 -04:00) ya serían las 00:00 UTC del día siguiente,
 * por eso las consultas traen datos de "mañana".
 *
 * Solución: construir el rango de inicio/fin del día usando la fecha LOCAL
 * con offset explícito, sin convertir a UTC.
 */

/**
 * Retorna un string ISO con el inicio del día de hoy en hora local.
 * Ej: "2026-04-20T00:00:00-04:00"
 */
export function getLocalDayStart(offsetDays = 0): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (offsetDays) d.setDate(d.getDate() + offsetDays);
  return toLocalISO(d);
}

/**
 * Retorna un string ISO con el inicio de MAÑANA en hora local.
 * Ej: "2026-04-21T00:00:00-04:00"
 */
export function getLocalDayEnd(): string {
  return getLocalDayStart(1);
}

/**
 * Convierte un objeto Date a un string ISO con el offset de la zona horaria local.
 * Esto asegura que Supabase interprete la fecha en la hora correcta.
 */
export function toLocalISO(date: Date): string {
  const tzOffset = -date.getTimezoneOffset(); // offset en minutos (positivo = adelante de UTC)
  const sign = tzOffset >= 0 ? '+' : '-';
  const absOffset = Math.abs(tzOffset);
  const hh = String(Math.floor(absOffset / 60)).padStart(2, '0');
  const mm = String(absOffset % 60).padStart(2, '0');

  const year  = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day   = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const mins  = String(date.getMinutes()).padStart(2, '0');
  const secs  = String(date.getSeconds()).padStart(2, '0');

  return `${year}-${month}-${day}T${hours}:${mins}:${secs}${sign}${hh}:${mm}`;
}

/**
 * Retorna la fecha LOCAL de hoy como string YYYY-MM-DD (para inputs tipo date).
 */
export function getTodayLocal(): string {
  const d = new Date();
  const year  = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day   = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
