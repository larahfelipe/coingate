import { z } from 'zod';

import { requestJson, UpstreamError } from '../http';

const WORD_LENGTH = 64;
const MAX_RESULT_WORDS = 16;
const MAX_RESULT_HEX_LENGTH = 2 + WORD_LENGTH * MAX_RESULT_WORDS;
const MAX_RPC_RESPONSE_BYTES = 128 * 1024;
const WORD_CHUNK_REGEX = new RegExp(`.{${WORD_LENGTH}}`, 'g');
const ABI_ADDRESS_WORD = /^0{24}([\da-f]{40})$/i;
const INT24_MIN = -8_388_608n;
const INT24_MAX = 8_388_607n;

const rpcErrorSchema = z.object({ code: z.number(), message: z.string() });

const rpcResultItemSchema = z
  .object({
    jsonrpc: z.literal('2.0'),
    id: z.number().int().nonnegative(),
    result: z
      .string()
      .max(MAX_RESULT_HEX_LENGTH)
      .regex(/^0x[\da-f]*$/i)
      .optional(),
    error: rpcErrorSchema.optional(),
  })
  .refine(
    (item) => (item.result !== undefined) !== (item.error !== undefined),
    'JSON-RPC item must include exactly one of result or error',
  );

const batchResponseSchema = z.union([
  z.array(rpcResultItemSchema),
  z.object({ error: rpcErrorSchema }),
]);

export type EthCallRequest = {
  to: string;
  data: string;
};

const NODE_INFRA_ERROR =
  /timeout|timed out|aborted|cancel|context deadline|trie node|rate limit|too many requests|header not found|missing trie/i;

export const isRpcRevert = ({
  code,
  message,
}: {
  code: number;
  message: string;
}) => {
  if (NODE_INFRA_ERROR.test(message)) return false;
  return (
    code === 3 ||
    code === -32015 ||
    /revert|execution reverted|vm execution error|vm error|invalid opcode|bad instruction|not a contract/i.test(
      message,
    )
  );
};

const decodeWords = (result: string): string[] | null => {
  const hex = result.slice(2);
  if (
    hex.length < WORD_LENGTH ||
    hex.length % WORD_LENGTH !== 0 ||
    hex.length > WORD_LENGTH * MAX_RESULT_WORDS
  ) {
    return null;
  }
  return hex.match(WORD_CHUNK_REGEX) ?? null;
};

export async function ethCallBatch(
  rpcUrl: string,
  calls: readonly EthCallRequest[],
  pauseKey?: string,
): Promise<(string[] | null)[]> {
  if (calls.length === 0) return [];

  const response = await requestJson(batchResponseSchema, {
    source: 'RPC',
    baseUrl: rpcUrl,
    path: '',
    label: `eth_call[${calls.length}]`,
    pauseKey,
    maxBytes: MAX_RPC_RESPONSE_BYTES,
    body: calls.map(({ to, data }, id) => ({
      jsonrpc: '2.0',
      id,
      method: 'eth_call',
      params: [{ to, data }, 'latest'],
    })),
    timeoutMs: 8_000,
  });

  if (!Array.isArray(response)) {
    throw new UpstreamError(
      'RPC',
      `eth_call batch failed with code ${response.error.code}`,
    );
  }

  if (response.length !== calls.length) {
    throw new UpstreamError(
      'RPC',
      `eth_call batch returned ${response.length} items for ${calls.length} calls`,
    );
  }

  const byId = new Map<number, (typeof response)[number]>();
  for (const item of response) {
    if (item.id >= calls.length || byId.has(item.id)) {
      throw new UpstreamError(
        'RPC',
        `eth_call batch returned invalid or duplicate id ${item.id}`,
      );
    }
    byId.set(item.id, item);
  }

  return calls.map((_, index) => {
    const item = byId.get(index);
    if (!item) {
      throw new UpstreamError(
        'RPC',
        `eth_call batch missing response for id ${index}`,
      );
    }
    if (item.error) {
      if (isRpcRevert(item.error)) return null;
      throw new UpstreamError(
        'RPC',
        `eth_call failed with code ${item.error.code}`,
      );
    }
    return decodeWords(item.result!);
  });
}

export const toUint = (word: string) => BigInt(`0x${word}`);

export const toInt24 = (word: string): bigint | null => {
  const signed = BigInt.asIntN(256, toUint(word));
  return signed >= INT24_MIN && signed <= INT24_MAX ? signed : null;
};

export const toAddress = (word: string): string | null => {
  const match = ABI_ADDRESS_WORD.exec(word);
  return match ? `0x${match[1]!.toLowerCase()}` : null;
};
