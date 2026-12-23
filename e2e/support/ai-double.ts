import { MockLanguageModelV4, convertArrayToReadableStream } from 'ai/test';
import { bloodworkValuesSchema } from '../../server/modules/ai/schemas';

const CHAT_CHUNKS = ['[ai double] ', 'fixed chat reply ', 'for local testing.'];

const HEALTH_ADVICE = {
  abnormalFindings: ['[ai double] fixed abnormal finding'],
  possibleCauses: ['[ai double] fixed possible cause'],
  recommendedActions: ['[ai double] fixed recommended action'],
};

const BLOODWORK_VALUES = {
  ...Object.fromEntries(Object.keys(bloodworkValuesSchema.shape).map((key) => [key, null])),
  glu: 105,
  crea: 1.4,
  bun: 30,
};

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};

const finishReason = { unified: 'stop' as const, raw: 'stop' };

export const aiDouble = new MockLanguageModelV4({
  doGenerate: async ({ prompt }) => {
    const hasPhoto = prompt.some(
      (message) => Array.isArray(message.content) && message.content.some((part) => part.type === 'file'),
    );
    return {
      content: [{ type: 'text', text: JSON.stringify(hasPhoto ? BLOODWORK_VALUES : HEALTH_ADVICE) }],
      finishReason,
      usage,
      warnings: [],
    };
  },
  doStream: async () => ({
    stream: convertArrayToReadableStream([
      { type: 'text-start', id: '1' },
      ...CHAT_CHUNKS.map((delta) => ({ type: 'text-delta' as const, id: '1', delta })),
      { type: 'text-end', id: '1' },
      { type: 'finish', finishReason, usage },
    ]),
  }),
});
