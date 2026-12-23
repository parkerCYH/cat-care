import { serve } from '@hono/node-server';
import app from '../../server/app';
import { replaceAiModel } from '../../server/modules/ai/index';
import { aiDouble } from './ai-double';

replaceAiModel(aiDouble);
serve({ fetch: app.fetch, port: Number(process.env.PORT) });
