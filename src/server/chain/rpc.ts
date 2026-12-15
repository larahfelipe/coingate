import { z } from 'zod';

import { requestJson, UpstreamError } from '../http';

const WORD_LENGTH = 64;
const WORD_CHUNK_REGEX = new RegExp(`.{${WORD_LENGTH}}`, 'g');
const ABI_ADDRESS_WORD = /^0{24}([\da-f]{40})$/i;

const rpcErrorSchema = z.object({ code: z.number(), message: z.string() });

const rpcResultItemSchema = z.union([
  z.object({
    id: z.number(),
    result: z.string().regex(/^0x[\da-f]*$/i),
  }),
  z.object({
    id: z.number(),
    error: rpcErrorSchema,
  }),
]);

const batchResponseSchema = z.union([
  z.array(rpcResultItemSchema),
  z.object({ error: rpcErrorSchema }),
]);

export type EthCallRequest = {
  to: string;
  data: string;
};

export const isRpcRevert = ({
  code,
  message,
}: {
  code: number;
  message: string;
}) =>
  code === 3 ||
  code === -32015 ||
  /revert|invalid opcode|execution|vm error|bad instruction|out of gas|not a contract/i.test(
    message,
  );

const decodeWords = (result: string): string[] | null => {
  const hex = result.slice(2);
  if (hex.length < WORD_LENGTH || hex.length % WORD_LENGTH !== 0) return null;
  return hex.match(WORD_CHUNK_REGEX) ?? null;
};

export async function ethCallBatch(
  rpcUrl: string,
  calls: readonly EthCallRequest[],
): Promise<(string[] | null)[]> {
  if (calls.length === 0) return [];

  const response = await requestJson(batchResponseSchema, {
    source: 'RPC',
    baseUrl: rpcUrl,
    path: '',
    label: `eth_call[${calls.length}]`,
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

  const byId = new Map<number, (typeof response)[number]>();
  for (const item of response) {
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
    if ('error' in item) {
      if (isRpcRevert(item.error)) return null;
      throw new UpstreamError(
        'RPC',
        `eth_call failed with code ${item.error.code}`,
      );
    }
    return decodeWords(item.result);
  });
}

export const toUint = (word: string) => BigInt(`0x${word}`);

export const toInt24 = (word: string) => BigInt.asIntN(24, toUint(word));

export const toAddress = (word: string): string | null => {
  const match = ABI_ADDRESS_WORD.exec(word);
  return match ? `0x${match[1]!.toLowerCase()}` : null;
};
