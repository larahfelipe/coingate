import { z } from 'zod';

const optionalSecret = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const envSchema = z.object({
  COINGECKO_API_KEY: optionalSecret,
  COINGECKO_API_PLAN: z.enum(['demo', 'pro']).default('demo'),
});

export const env = envSchema.parse(process.env);
