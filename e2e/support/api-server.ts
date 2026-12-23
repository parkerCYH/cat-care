import { serve } from '@hono/node-server';
import app from '../../server/app';
import { replaceAiModel } from '../../server/modules/ai/index';
import { aiDouble } from './ai-double';
import { startFakeParker } from './fake-parker';

startFakeParker(Number(new URL(process.env.PARKER_AUTH_URL!).port));
replaceAiModel(aiDouble);
serve({ fetch: app.fetch, port: Number(process.env.PORT) });
