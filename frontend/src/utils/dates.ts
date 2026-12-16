// Fechas como texto: días "2026-12-15" y meses "2026-12".
//
// Un día no tiene hora ni zona horaria. Si se convirtiera a Date en hora local podría
// correrse un día, así que para mostrarlo se trabaja siempre en UTC.

/** El día de hoy en Argentina, sin importar dónde esté el celular. */
export function today(): string {
  // El formato de Suecia (sv-SE) es justo AAAA-MM-DD
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Buenos_Aires',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function monthOf(day: string): string {
  return day.slice(0, 7)
}

export function isMonth(text: string | null): text is string {
  return text !== null && /^20\d{2}-(0[1-9]|1[0-2])$/.test(text)
}

/** shiftMonth("2026-12", 1) → "2027-01" */
export function shiftMonth(month: string, delta: number): string {
  const [year, number] = month.split('-').map(Number)
  return new Date(Date.UTC(year, number - 1 + delta, 1)).toISOString().slice(0, 7)
}

const monthFormatter = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dayFormatter = new Intl.DateTimeFormat('es-AR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** "2026-12" → "Diciembre de 2026" */
export function formatMonth(month: string): string {
  return capitalize(monthFormatter.format(new Date(`${month}-01T00:00:00Z`)))
}

/** "2026-12-15" → "Martes, 15 de diciembre" */
export function formatDay(day: string): string {
  return capitalize(dayFormatter.format(new Date(`${day}T00:00:00Z`)))
}

const shortFormatter = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/** "2026-12-15" → "15 dic 2026" */
export function formatShortDate(day: string): string {
  return shortFormatter.format(new Date(`${day}T00:00:00Z`))
}

const dateTimeFormatter = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'America/Buenos_Aires',
})

/** Un instante ("2026-12-15T18:01:00Z"), en hora argentina → "15 dic, 15:01" */
export function formatDateTime(instant: string): string {
  return dateTimeFormatter.format(new Date(instant))
}
