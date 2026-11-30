export interface FilterResult {
  value: string;
  rejectionReason: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const LETTER_PATTERN = /\p{L}/u;
const LETTER_OR_DIGIT_PATTERN = /[\p{L}\p{N}]/u;

function buildMaxLengthMessage(maxLength: number): string {
  return `No puedes ingresar más de ${maxLength} caracteres.`;
}

function stripDisallowedChars(
  raw: string,
  allowedCharPattern: RegExp,
  maxLength: number,
  disallowedReason: string,
): FilterResult {
  let cleaned = "";
  let hadDisallowed = false;
  for (const char of raw) {
    if (allowedCharPattern.test(char)) {
      cleaned += char;
    } else {
      hadDisallowed = true;
    }
  }
  let truncated = false;
  if (cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength);
    truncated = true;
  }
  return {
    value: cleaned,
    rejectionReason: hadDisallowed
      ? disallowedReason
      : truncated
        ? buildMaxLengthMessage(maxLength)
        : "",
  };
}

export function filterDigitsOnly(raw: string, maxLength: number): FilterResult {
  return stripDisallowedChars(
    raw,
    /[0-9]/,
    maxLength,
    "Solo se permiten dígitos numéricos (0-9).",
  );
}

export function filterPersonNameInput(raw: string, maxLength = 100): FilterResult {
  return stripDisallowedChars(
    raw,
    /[\p{L}\s'.-]/u,
    maxLength,
    "Solo se permiten letras, espacios, guiones, apóstrofes y puntos (sin números ni símbolos).",
  );
}

export function filterCreditsInput(raw: string, maxLength = 120): FilterResult {
  return stripDisallowedChars(
    raw,
    /[\p{L}\s.,'&/-]/u,
    maxLength,
    "Solo se permiten letras, espacios, comas, puntos, guiones, '&' y '/' (sin números ni símbolos).",
  );
}

export function filterEmailInput(raw: string, maxLength = 254): FilterResult {
  return stripDisallowedChars(
    raw,
    /[^\s<>"'(),:;[\]\\]/,
    maxLength,
    "El correo no puede contener espacios ni caracteres inválidos (< > \" ' , ; :).",
  );
}

export function filterPhoneInput(raw: string, maxLength = 30): FilterResult {
  let cleaned = "";
  let hadDisallowed = false;
  for (const char of raw) {
    if (char === "+") {
      if (cleaned.length === 0) {
        cleaned += char;
      } else {
        hadDisallowed = true;
      }
    } else if (/[\d\s()-]/.test(char)) {
      cleaned += char;
    } else {
      hadDisallowed = true;
    }
  }
  let truncated = false;
  if (cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength);
    truncated = true;
  }
  return {
    value: cleaned,
    rejectionReason: hadDisallowed
      ? "El teléfono solo admite números, '+' al inicio, espacios, guiones y paréntesis."
      : truncated
        ? buildMaxLengthMessage(maxLength)
        : "",
  };
}

export function filterAccessCodeInput(raw: string, maxLength = 64): FilterResult {
  return stripDisallowedChars(
    raw,
    /[A-Za-z0-9_-]/,
    maxLength,
    "El código de acceso solo admite letras, números, guiones (-) y guiones bajos (_).",
  );
}

export function filterVenueInput(raw: string, maxLength = 120): FilterResult {
  return stripDisallowedChars(
    raw,
    /[\p{L}\p{N}\s.,·°/():-]/u,
    maxLength,
    "La sala solo admite letras, números, espacios y signos básicos (.-,°/():).",
  );
}

export function filterSafeTextInput(
  raw: string,
  maxLength: number,
  options: { allowNewlines?: boolean } = {},
): FilterResult {
  const allowNewlines = options.allowNewlines ?? false;
  let cleaned = "";
  let hadDisallowed = false;

  for (const char of raw) {
    const code = char.charCodeAt(0);
    const isLineBreak = char === "\n" || char === "\r";
    const isControl = (code < 32 || code === 127) && !(allowNewlines && isLineBreak);
    if (char === "<" || char === ">" || isControl) {
      hadDisallowed = true;
      continue;
    }
    cleaned += char;
  }

  let truncated = false;
  if (cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength);
    truncated = true;
  }

  return {
    value: cleaned,
    rejectionReason: hadDisallowed
      ? "No se permiten los caracteres '<', '>' ni caracteres de control."
      : truncated
        ? buildMaxLengthMessage(maxLength)
        : "",
  };
}

export function filterPasswordInput(raw: string, maxLength = 128): FilterResult {
  let cleaned = "";
  let hadDisallowed = false;
  for (const char of raw) {
    const code = char.charCodeAt(0);
    if (code < 32 || code === 127) {
      hadDisallowed = true;
      continue;
    }
    cleaned += char;
  }
  let truncated = false;
  if (cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength);
    truncated = true;
  }
  return {
    value: cleaned,
    rejectionReason: hadDisallowed
      ? "La contraseña no admite caracteres de control."
      : truncated
        ? buildMaxLengthMessage(maxLength)
        : "",
  };
}

export function validateCi(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "Ingresa tu cédula de identidad.";
  if (!/^\d{5,15}$/.test(trimmed)) {
    return "La cédula de identidad debe tener entre 5 y 15 dígitos numéricos.";
  }
  return "";
}

export function validatePassword(value: string): string {
  if (!value) return "Ingresa tu contraseña.";
  if (value.length < 8) return "La contraseña debe tener al menos 8 caracteres.";
  if (value.length > 128) return "La contraseña no puede superar los 128 caracteres.";
  return "";
}

export function validateAccessCode(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(trimmed)) {
    return "El código de acceso debe tener entre 8 y 64 caracteres alfanuméricos.";
  }
  return "";
}

export function validatePersonName(value: string, label: string, min = 2, max = 100): string {
  const trimmed = value.trim();
  if (!trimmed) return `Ingresa ${label}.`;
  if (trimmed.length < min) return `${label} debe tener al menos ${min} caracteres.`;
  if (trimmed.length > max) return `${label} no puede superar los ${max} caracteres.`;
  if ((trimmed.match(/\p{L}/gu)?.length ?? 0) < 2) {
    return `${label} debe incluir al menos 2 letras válidas.`;
  }
  return "";
}

export function validateEmail(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "Ingresa tu correo electrónico.";
  if (trimmed.length > 254 || !EMAIL_PATTERN.test(trimmed)) {
    return "Ingresa un correo electrónico válido (ejemplo@dominio.com).";
  }
  return "";
}

export function validatePhone(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (!/^\+?[\d\s()-]{7,30}$/.test(trimmed)) {
    return "Ingresa un número de teléfono válido (ej. +591 70000000).";
  }
  const digitCount = trimmed.replace(/\D/g, "").length;
  if (digitCount < 7 || digitCount > 15) {
    return "El teléfono debe contener entre 7 y 15 dígitos.";
  }
  return "";
}

export function validateBoundedText(
  value: string,
  label: string,
  min: number,
  max: number,
  required = true,
): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return required ? `Ingresa ${label}.` : "";
  }
  if (trimmed.length < min) {
    return `${label} debe tener al menos ${min} caracteres.`;
  }
  if (trimmed.length > max) {
    return `${label} no puede superar los ${max} caracteres.`;
  }
  if (!LETTER_OR_DIGIT_PATTERN.test(trimmed)) {
    return `${label} debe contener letras o números válidos.`;
  }
  if (min >= 2 && !LETTER_PATTERN.test(trimmed) && label.toLowerCase().includes("título")) {
    return `${label} debe incluir al menos una letra.`;
  }
  return "";
}

export function validateBoundedInt(value: string, label: string, min: number, max: number): string {
  const trimmed = value.trim();
  if (!trimmed) return `Ingresa ${label}.`;
  if (!/^\d+$/.test(trimmed)) {
    return `${label} debe ser un número entero positivo.`;
  }
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    return `${label} debe estar entre ${min} y ${max}.`;
  }
  return "";
}

export function getTomorrowLocalStart(now: Date = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
}

export function getTomorrowLocalInputMin(now: Date = new Date()): string {
  const tomorrow = getTomorrowLocalStart(now);
  const year = tomorrow.getFullYear();
  const month = String(tomorrow.getMonth() + 1).padStart(2, "0");
  const day = String(tomorrow.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}T00:00`;
}

export function validatePerformanceStartsAt(
  value: string,
  now: Date = new Date(),
): string {
  const trimmed = value.trim();
  if (!trimmed) return "Selecciona la fecha y hora de la función.";
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return "Ingresa una fecha y hora válida.";
  }
  const tomorrowStart = getTomorrowLocalStart(now);
  if (parsed.getTime() < tomorrowStart.getTime()) {
    const isSameDayAsToday =
      parsed.getFullYear() === now.getFullYear() &&
      parsed.getMonth() === now.getMonth() &&
      parsed.getDate() === now.getDate();
    return isSameDayAsToday
      ? "La fecha de la obra o función no puede ser hoy. Debe programarse a partir de mañana."
      : "La fecha de la obra o función no puede ser anterior a hoy. Debe programarse a partir de mañana.";
  }
  return "";
}

export function normalizeVenueName(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

export interface ScheduleCheckShow {
  title: string;
  performances: Array<{
    id: string;
    venue: string;
    startsAt: string;
    endsAt: string;
  }>;
}

export function findLocalScheduleConflict(
  shows: ScheduleCheckShow[],
  startsAtValue: string,
  venueValue: string,
  durationMinutes: number,
): string {
  const normalizedVenue = normalizeVenueName(venueValue);
  if (!startsAtValue.trim() || !normalizedVenue) return "";
  const start = new Date(startsAtValue);
  if (Number.isNaN(start.getTime())) return "";
  const effectiveDuration = Number.isInteger(durationMinutes) && durationMinutes > 0
    ? durationMinutes
    : 1;
  const end = new Date(start.getTime() + effectiveDuration * 60_000);

  for (const show of shows) {
    for (const performance of show.performances) {
      if (normalizeVenueName(performance.venue) !== normalizedVenue) continue;
      const existingStart = new Date(performance.startsAt);
      const existingEnd = new Date(performance.endsAt);
      if (existingEnd.getTime() > start.getTime() && existingStart.getTime() < end.getTime()) {
        const dateFormatter = new Intl.DateTimeFormat("es-BO", { dateStyle: "medium" });
        const timeFormatter = new Intl.DateTimeFormat("es-BO", {
          hour: "2-digit",
          minute: "2-digit",
        });
        return `Choque de sala, día y horario: la sala “${venueValue.trim()}” ya tiene la función “${show.title}” el ${dateFormatter.format(existingStart)} de ${timeFormatter.format(existingStart)} a ${timeFormatter.format(existingEnd)}.`;
      }
    }
  }
  return "";
}
