import { z } from "zod";

const PERSON_NAME_REGEX = /^[\p{L}\s'.-]+$/u;

export const reservationSchema = z.object({
  performanceId: z.string().uuid(),
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(100, "El nombre no puede superar los 100 caracteres.")
    .regex(PERSON_NAME_REGEX, "El nombre solo puede contener letras, espacios, guiones o puntos.")
    .refine((value) => (value.match(/\p{L}/gu)?.length ?? 0) >= 2, "El nombre debe incluir al menos 2 letras."),
  email: z.string().trim().email("Ingresa un correo electrónico válido.").max(254).transform((email) => email.toLowerCase()),
  seatCodes: z
    .array(z.string().regex(/^[A-F][1-8]$/))
    .min(1)
    .max(4)
    .superRefine((codes, context) => {
      if (new Set(codes).size !== codes.length) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "No repitas una misma butaca.",
        });
      }
    }),
});

export const workshopApplicationSchema = z.object({
  workshopId: z.string().uuid(),
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(100, "El nombre no puede superar los 100 caracteres.")
    .regex(PERSON_NAME_REGEX, "El nombre solo puede contener letras, espacios, guiones o puntos.")
    .refine((value) => (value.match(/\p{L}/gu)?.length ?? 0) >= 2, "El nombre debe incluir al menos 2 letras."),
  email: z.string().trim().email("Ingresa un correo electrónico válido.").max(254).transform((email) => email.toLowerCase()),
  phone: z
    .string()
    .trim()
    .max(30, "El teléfono no puede superar los 30 caracteres.")
    .optional()
    .transform((value) => value || null)
    .refine((value) => {
      if (!value) return true;
      if (!/^\+?[\d\s()-]{7,30}$/.test(value)) return false;
      const digits = value.replace(/\D/g, "");
      return digits.length >= 7 && digits.length <= 15;
    }, "Ingresa un número de teléfono válido (entre 7 y 15 dígitos)."),
  experienceLevel: z.enum(["principiante", "intermedio", "avanzado"]).optional(),
  motivation: z.string().trim().max(500).optional().transform((value) => value || null),
});

export const idSchema = z.string().uuid();

export const credentialsSchema = z.object({
  ci: z.string().trim().regex(/^\d{5,15}$/, "El CI debe contener entre 5 y 15 dígitos."),
  password: z.string().min(8).max(128),
});

export const registrationSchema = credentialsSchema.extend({
  accessCode: z.string().trim().min(8).max(64).optional(),
});

export const accessCodeSchema = z.object({
  expiresInDays: z.number().int().min(1).max(90),
});

export const showStatusSchema = z.object({
  active: z.boolean(),
});

export const profileSchema = z.object({
  displayName: z.string().trim().max(80).nullable(),
  bio: z.string().trim().max(500).nullable(),
  favoriteQuote: z.string().trim().max(160).nullable(),
});

export const adminReportPeriodSchema = z.enum(["week", "month", "year"]);

export const adminRoleChangeSchema = z.object({
  role: z.enum(["USER", "ADMIN"]),
});

const boliviaDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/La_Paz",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function toBoliviaDateKey(date: Date): string {
  return boliviaDateFormatter.format(date);
}

const futureDateSchema = z.iso.datetime().superRefine((value, context) => {
  const targetDate = new Date(value);
  const todayKey = toBoliviaDateKey(new Date());
  const targetKey = toBoliviaDateKey(targetDate);
  if (targetKey === todayKey) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "La fecha de la función no puede ser hoy. Debe programarse a partir de mañana.",
    });
    return;
  }
  if (targetKey < todayKey) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "La fecha de la función no puede ser anterior a hoy. Debe programarse a partir de mañana.",
    });
  }
});

const performanceFields = {
  startsAt: futureDateSchema,
  venue: z.string().trim().min(2).max(120),
  standardPrice: z.number().int().min(1).max(100_000),
  preferredPrice: z.number().int().min(1).max(100_000),
};

export const MAX_POSTER_BYTES = 3 * 1024 * 1024;
const JPEG_DATA_URL_PREFIX = "data:image/jpeg;base64,";

export function decodeJpegPosterDataUrl(value: string): Buffer | null {
  if (!value.startsWith(JPEG_DATA_URL_PREFIX)) {
    return null;
  }
  const base64 = value.slice(JPEG_DATA_URL_PREFIX.length);
  if (!base64 || base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    return null;
  }
  const buffer = Buffer.from(base64, "base64");
  if (buffer.length < 4 || buffer.length > MAX_POSTER_BYTES) {
    return null;
  }
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
    return null;
  }
  return buffer;
}

export const posterImageSchema = z
  .string()
  .refine(
    (value) => decodeJpegPosterDataUrl(value) !== null,
    "La portada debe ser una imagen en formato JPG válida de hasta 3 MB.",
  );

export const createShowSchema = z.object({
  title: z.string().trim().min(2).max(120),
  synopsis: z.string().trim().min(10).max(2000),
  playwright: z.string().trim().min(2).max(120),
  genre: z.enum(["DRAMA", "COMEDIA", "MUSICAL"]),
  duration: z.number().int().min(1).max(600),
  posterImage: posterImageSchema.optional(),
  ...performanceFields,
});

export const createPerformanceSchema = z.object(performanceFields);

export const createWorkshopSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(2000),
  schedule: z.string().trim().min(3).max(200),
  teacher: z.string().trim().min(2).max(120),
  capacity: z.number().int().min(1).max(500),
});

export const performanceReviewSchema = z.object({
  performanceId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(10).max(1200),
});

export type ReservationInput = z.infer<typeof reservationSchema>;
export type WorkshopApplicationInput = z.infer<typeof workshopApplicationSchema>;
