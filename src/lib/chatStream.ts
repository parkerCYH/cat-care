import { clearSession } from '@/lib/session';

export type ChatStreamError = 'not_found' | 'ai_unavailable' | 'network';

export async function streamChatMessage(
  catId: string,
  conversationId: string,
  content: string,
  onChunk: (chunkText: string) => void,
): Promise<{ ok: true } | { ok: false; error: ChatStreamError }> {
  let response: Response;
  try {
    response = await fetch(
      `/api/v1/cat-care/cats/${catId}/conversations/${conversationId}/messages`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ content }),
      },
    );
  } catch {
    return { ok: false, error: 'network' };
  }

  if (!response.ok || !response.body) {
    if (response.status === 401) await clearSession();
    if (response.status === 404) return { ok: false, error: 'not_found' };
    if (response.status === 502) return { ok: false, error: 'ai_unavailable' };
    return { ok: false, error: 'network' };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      onChunk(decoder.decode(value, { stream: true }));
    }
  } catch {
    return { ok: false, error: 'network' };
  }

  return { ok: true };
}

export function chatStreamErrorText(error: ChatStreamError): string {
  switch (error) {
    case 'not_found':
      return '找不到這則對話,請回列表重新開始';
    case 'ai_unavailable':
      return 'AI 暫時無法回應,請稍後再試一次';
    case 'network':
      return '連線中斷,請再試一次';
  }
}
