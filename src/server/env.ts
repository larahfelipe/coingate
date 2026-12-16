import { z } from 'zod';

const optionalSecret = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const optionalHeaderSecret = optionalSecret.pipe(
  z
    .string()
    .regex(/^[!-~]+$/, 'Header secret must contain printable ASCII only')
    .optional(),
);

const optionalRpcUrl = optionalSecret.pipe(
  z
    .url({ protocol: /^https$/ })
    .refine((value) => {
      const url = new URL(value);
      return !url.username && !url.password;
    }, 'RPC URL must not embed credentials')
    .optional(),
);

const envSchema = z.object({
  COINGECKO_API_KEY: optionalHeaderSecret,
  COINGECKO_API_PLAN: optionalSecret.pipe(
    z.enum(['demo', 'pro']).default('demo'),
  ),
  RPC_URL_ETH: optionalRpcUrl,
  RPC_URL_ARBITRUM: optionalRpcUrl,
  RPC_URL_OPTIMISM: optionalRpcUrl,
  RPC_URL_POLYGON_POS: optionalRpcUrl,
  RPC_URL_BASE: optionalRpcUrl,
  RPC_URL_BSC: optionalRpcUrl,
  RPC_URL_AVAX: optionalRpcUrl,
});

export const env = envSchema.parse(process.env);
