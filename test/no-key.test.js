import test from 'node:test';
import assert from 'node:assert/strict';
import Anthropic from '@anthropic-ai/sdk';
import { explain } from '../src/research.js';
test('a missing key is explained, using the error the SDK really raises', async () => {
  for (const k of ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_PROFILE']) delete process.env[k];
  process.env.ANTHROPIC_CONFIG_DIR = 'no-such-folder';
  const client = new Anthropic({ baseURL: 'http://127.0.0.1:9', maxRetries: 0 });
  await assert.rejects(client.messages.create({ model: 'x', max_tokens: 1, messages: [] }), (e) =>
    /No API key/.test(explain(e)),
  );
});
