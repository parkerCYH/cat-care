import axios from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { createGuestAdapter } from './adapter';
import { createGuestStore } from './store';

vi.mock('@/i18n/language', () => ({ getMessages: () => ({}) }));

const CAT = '/api/v1/cat-care/cats/demo-cat';

function setup() {
  const values = new Map<string, string>();
  const store = createGuestStore(() => ({
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  }));
  let language: 'zh' | 'en' = 'zh';
  const client = axios.create({ adapter: createGuestAdapter(store, () => language) });
  return { client, store, useEnglish: () => (language = 'en') };
}

describe('guest adapter', () => {
  it.each([
    ['bowel-movements', { stoolType: 'normal' }],
    ['weight-records', { weightGrams: 4000 }],
    ['vomit-records', { vomitType: 'food' }],
    ['fluid-injections', { site: 'nape', volumeMl: 80, fluidType: 'lactatedRingers' }],
    ['bloodwork-records', { glu: 100 }],
  ])('creates, updates and deletes %s', async (resource, body) => {
    const { client } = setup();
    const url = `${CAT}/${resource}`;
    const before = (await client.get(url)).data.length;
    const { data: created } = await client.post(url, body);
    expect((await client.get(url)).data).toHaveLength(before + 1);
    const { data: updated } = await client.patch(`${url}/${created.id}`, body);
    expect(updated).toMatchObject(body);
    await client.delete(`${url}/${created.id}`);
    expect((await client.get(url)).data).toHaveLength(before);
  });

  it('clears the optional fields of a demo cat and records', async () => {
    const { client } = setup();
    await client.patch(CAT, { birthdate: '2020-01-01', notes: 'old' });
    await client.patch(CAT, { birthdate: null, notes: null });
    expect((await client.get(CAT)).data).toMatchObject({ birthdate: null, notes: null });

    for (const [resource, body] of [
      ['weight-records', { weightGrams: 4000 }],
      ['fluid-injections', { site: 'nape', volumeMl: 80, fluidType: 'lactatedRingers' }],
    ] as const) {
      const url = `${CAT}/${resource}`;
      const { data: created } = await client.post(url, { ...body, notes: 'old' });
      await client.patch(`${url}/${created.id}`, { notes: null });
      expect((await client.get(url)).data).toContainEqual(expect.objectContaining({ id: created.id, notes: null }));
    }
  });

  it('keeps both languages when a demo text is saved unchanged', async () => {
    const { client, useEnglish } = setup();
    const { data: cat } = await client.get(CAT);
    await client.patch(CAT, { name: cat.name });
    useEnglish();
    expect((await client.get(CAT)).data.name).not.toBe(cat.name);
  });

  it('rejects an invalid write and keeps the stored data', async () => {
    const { client, store } = setup();
    const before = store.getState();
    await expect(client.post(`${CAT}/bowel-movements`, { stoolType: 'unknown' })).rejects.toMatchObject({
      response: { status: 400 },
    });
    await expect(client.patch(CAT, { name: 1 })).rejects.toMatchObject({ response: { status: 400 } });
    expect(store.getState().records).toBe(before.records);
    expect(store.getState().cats).toBe(before.cats);
  });

  it('names the guest caretaker in the current language', async () => {
    const { client, useEnglish } = setup();
    expect((await client.get(`${CAT}/players`)).data[0].name).toBe('訪客');
    useEnglish();
    expect((await client.get(`${CAT}/players`)).data[0].name).toBe('Guest');
  });

  it.each([
    ['post', 'players'],
    ['delete', 'players/me'],
    ['put', 'chip-player'],
  ])('leaves the stored data unchanged on %s %s', async (method, path) => {
    const { client, store } = setup();
    const before = store.getState();
    await expect(client.request({ method, url: `${CAT}/${path}`, data: {} })).rejects.toMatchObject({
      response: { status: 501 },
    });
    expect(store.getState().cats).toBe(before.cats);
    expect(store.getState().records).toBe(before.records);
  });

  it('translates the demo cat and record notes', async () => {
    const { client, useEnglish } = setup();
    const read = async () => [
      (await client.get(CAT)).data.notes,
      ...(await Promise.all(
        ['bowel-movements', 'weight-records', 'vomit-records', 'fluid-injections'].map(async (resource) =>
          (await client.get(`${CAT}/${resource}`)).data
            .map((record: { notes: string | null }) => record.notes)
            .find(Boolean),
        ),
      )),
    ];
    const chinese = await read();
    useEnglish();
    const english = await read();
    for (const [index, note] of chinese.entries()) {
      expect(note).toMatch(/\p{Script=Han}/u);
      expect(english[index]).toMatch(/^[^\p{Script=Han}]+$/u);
    }
  });

  it('pages the timeline by date', async () => {
    const { client } = setup();
    const from = new Date(Date.now() - 10 * 86_400_000).toISOString().slice(0, 10);
    const { data } = await client.get(`${CAT}/timeline`, { params: { from } });
    expect(data.items.length).toBeGreaterThan(0);
    expect(data.previousDate < from).toBe(true);
  });

  it('rejects endpoints it does not serve', async () => {
    const { client } = setup();
    await expect(client.post(`${CAT}/players`, {})).rejects.toMatchObject({ response: { status: 501 } });
  });

  it('saves sample health advice and lists it per bloodwork record in the current language', async () => {
    const { client, useEnglish } = setup();
    const url = `${CAT}/bloodwork-records`;
    const { data: record } = await client.post(url, { glu: 100 });
    expect((await client.get(`${url}/${record.id}/health-advice`)).data).toEqual([]);
    const { data: created } = await client.post(`${url}/health-advice`, { bloodworkRecordIds: [record.id] });
    useEnglish();
    const { data: history } = await client.get(`${url}/${record.id}/health-advice`);
    expect(history).toMatchObject([{ id: created.id, bloodworkRecordIds: [record.id] }]);
    expect(history[0].advice).not.toEqual(created.advice);
    expect((await client.post(`${url}/health-advice`, { bloodworkRecordIds: Array(5).fill(record.id) })).status).toBeLessThan(300);
    await expect(client.post(`${url}/health-advice`, { bloodworkRecordIds: Array(6).fill(record.id) })).rejects.toMatchObject({ response: { status: 400 } });
    await expect(client.post(`${url}/health-advice`, { bloodworkRecordIds: ['missing'] })).rejects.toMatchObject({
      response: { status: 404 },
    });
  });

  it('keeps a conversation and returns its sample replies in the current language', async () => {
    const { client, useEnglish, store } = setup();
    const url = `${CAT}/conversations`;
    const { data: conversation } = await client.post(url, {});
    const saved = store.getState().conversations[0];
    store.getState().saveConversation({
      ...saved,
      asked: [{ id: 'q1', questionId: 'water', at: new Date().toISOString() }],
    });
    expect((await client.get(url)).data).toMatchObject([{ id: conversation.id }]);
    const { data: zh } = await client.get(`${url}/${conversation.id}/messages`);
    useEnglish();
    const { data: en } = await client.get(`${url}/${conversation.id}/messages`);
    expect(zh.map((message: { role: string }) => message.role)).toEqual(['user', 'assistant']);
    expect(en[1].content).not.toEqual(zh[1].content);
    await expect(client.get(`${url}/missing/messages`)).rejects.toMatchObject({ response: { status: 404 } });
  });
});
