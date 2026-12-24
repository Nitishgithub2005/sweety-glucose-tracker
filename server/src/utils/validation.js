import { z } from 'zod';

export const VALID_SLOTS = [
  'morning_fasting',
  'after_breakfast',
  'after_lunch',
  'after_dinner',
];

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

function isValidCalendarDate(dateStr) {
  if (!dateRegex.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function getTodayUtcDateString() {
  return new Date().toISOString().slice(0, 10);
}

export const createReadingSchema = z.object({
  reading_date: z
    .string()
    .refine(isValidCalendarDate, 'reading_date must be a valid YYYY-MM-DD date.')
    .refine(
      (d) => d <= getTodayUtcDateString(),
      'reading_date cannot be in the future.'
    ),
  slot: z.enum(VALID_SLOTS, {
    errorMap: () => ({
      message: `slot must be one of: ${VALID_SLOTS.join(', ')}.`,
    }),
  }),
  value_mg_dl: z
    .coerce.number({ invalid_type_error: 'value_mg_dl must be an integer.' })
    .int('value_mg_dl must be an integer.')
    .min(40, 'value_mg_dl must be at least 40 mg/dl.')
    .max(600, 'value_mg_dl must be at most 600 mg/dl.'),
});

export const updateReadingSchema = z
  .object({
    reading_date: z
      .string()
      .refine(isValidCalendarDate, 'reading_date must be a valid YYYY-MM-DD date.')
      .refine(
        (d) => d <= getTodayUtcDateString(),
        'reading_date cannot be in the future.'
      )
      .optional(),
    slot: z
      .enum(VALID_SLOTS, {
        errorMap: () => ({
          message: `slot must be one of: ${VALID_SLOTS.join(', ')}.`,
        }),
      })
      .optional(),
    value_mg_dl: z
      .coerce.number({ invalid_type_error: 'value_mg_dl must be an integer.' })
      .int('value_mg_dl must be an integer.')
      .min(40, 'value_mg_dl must be at least 40 mg/dl.')
      .max(600, 'value_mg_dl must be at most 600 mg/dl.')
      .optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    'At least one field must be provided to update.'
  );
