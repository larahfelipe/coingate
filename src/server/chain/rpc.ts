import { z } from 'zod';

import { requestJson, UpstreamError } from '../http';

const WORD_LENGTH = 64;
const WORD_CHUNK_REGEX = new RegExp(`.{${WORD_LENGTH}}`, 'g');

const responseSchema = z.union([
  z.object({ result: z.string().regex(/^0x[\da-f]*$/i) }),
  z.object({ error: z.object({ code: z.number(), message: z.string() }) }),
]);

const isRevert = ({ code, message }: { code: number; message: string }) =>
  code === 3 || /revert/i.test(message);

export async function ethCall(
  rpcUrl: string,
  to: string,
  data: string,
): Promise<string[] | null> {
  const response = await requestJson(responseSchema, {
    source: 'RPC',
    baseUrl: rpcUrl,
    path: '',
    label: 'eth_call',
    body: {
      jsonrpc: '2.0',
      id: 1,
      method: 'eth_call',
      params: [{ to, data }, 'latest'],
    },
    timeoutMs: 8_000,
  });

  if ('error' in response) {
    if (isRevert(response.error)) return null;
    throw new UpstreamError(
      'RPC',
      `eth_call failed with code ${response.error.code}`,
    );
  }

  const hex = response.result.slice(2);
  if (hex.length < WORD_LENGTH || hex.length % WORD_LENGTH !== 0) return null;
  return hex.match(WORD_CHUNK_REGEX) ?? null;
}

export const toUint = (word: string) => BigInt(`0x${word}`);

export const toInt = (word: string) => BigInt.asIntN(256, toUint(word));

export const toAddress = (word: string) => `0x${word.slice(24)}`.toLowerCase();
