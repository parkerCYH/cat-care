import { useMessages } from '@/i18n/language';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useGetApiV1CatCareCatsCatIdConversationsIdMessages } from '@/api/generated/cat-care/cat-care';
import { GuestChatQuestions } from '@/components/GuestOnly';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { chatStreamErrorText, streamChatMessage, type ChatStreamError } from '@/lib/chatStream';
import { isGuestMode } from '@/lib/guestMode';
import { ChatFrame, type DisplayMessage } from './ChatFrame';
import { TextLimitMessage } from '@/components/TextLimitMessage';
import { isTextTooLong } from '../../../server/shared/text-limit';

/**
 * `/chat/:catId/:id` — 票 25:落地票 16 定案的單一對話畫面,全螢幕沉浸式覆蓋(`fixed inset-0`
 * 蓋掉 `AppLayout` 的 header),訊息不用聊天泡泡,改用文件式呈現(使用者提問粗體、Eve 回覆在
 * 分隔線下用等寬字逐段流出)。歷史訊息復原走票 25 自己補的 `GET .../messages`(票 24 當時沒做)。
 */
export function ChatConversation() {
  const m = useMessages();
  const { catId = '', id = '' } = useParams<{ catId: string; id: string }>();
  const navigate = useNavigate();

  const historyQuery = useGetApiV1CatCareCatsCatIdConversationsIdMessages(catId, id, {
    query: { enabled: !!catId && !!id },
  });

  if (historyQuery.isLoading) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-white text-sm text-gray-500">
        {m.common.loading}
      </div>
    );
  }

  if (historyQuery.isError) {
    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-white px-6 text-center">
        <p className="text-sm font-medium text-red-600">{m.chat.notFound}</p>
        <button
          type="button"
          onClick={() => navigate('/chat', { replace: true })}
          className="rounded-full bg-gray-900 px-4 py-2 text-sm font-medium text-white"
        >
          {m.chat.backToList}
        </button>
      </div>
    );
  }

  const messages: DisplayMessage[] = historyQuery.data ?? [];

  if (isGuestMode) {
    return <ChatFrame messages={messages} footer={<GuestChatQuestions catId={catId} conversationId={id} />} />;
  }

  return <ChatConversationView catId={catId} id={id} initialMessages={messages} />;
}

function ChatConversationView({
  catId,
  id,
  initialMessages,
}: {
  catId: string;
  id: string;
  initialMessages: DisplayMessage[];
}) {
  const m = useMessages();
  const [messages, setMessages] = useState<DisplayMessage[]>(initialMessages);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<ChatStreamError | null>(null);
  const [lastFailedContent, setLastFailedContent] = useState<string | null>(null);

  // 刻意不傳 AbortSignal、也不在 unmount 時中斷這個 fetch:parker-api 在呼叫 eve 之前就已經
  // 同步把使用者訊息寫進 DB,離開畫面不該連帶砍斷這次送出或 assistant 回覆的持久化(票 25 AC)。
  async function sendContent(content: string) {
    setError(null);
    setLastFailedContent(null);
    setIsSending(true);

    const userMessageId = `local-user-${Date.now()}`;
    const assistantMessageId = `local-assistant-${Date.now()}`;
    setMessages((current) => [
      ...current,
      { id: userMessageId, role: 'user', content },
      { id: assistantMessageId, role: 'assistant', content: '' },
    ]);

    const result = await streamChatMessage(catId, id, content, (chunk) => {
      setMessages((current) =>
        current.map((message) =>
          message.id === assistantMessageId ? { ...message, content: message.content + chunk } : message,
        ),
      );
    });

    setIsSending(false);
    if (!result.ok) {
      setError(result.error);
      setLastFailedContent(content);
      if (result.error === 'daily_limit') {
        setDraft((current) => current || content);
        setMessages((current) => current.filter((message) => message.id !== userMessageId && message.id !== assistantMessageId));
      }
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || isSending || isTextTooLong(content)) return;
    setDraft('');
    void sendContent(content);
  }

  function handleRetry() {
    if (lastFailedContent) void sendContent(lastFailedContent);
  }

  return (
    <ChatFrame
      messages={messages}
      isStreaming={isSending}
      error={
        error && (
          <div className="mx-auto mt-4 flex max-w-2xl items-center gap-3">
            <p className="text-sm font-medium text-red-600">{chatStreamErrorText(error)}</p>
            {error !== 'not_found' && error !== 'daily_limit' && <RetryButton onRetry={handleRetry} />}
          </div>
        )
      }
      footer={
        <form onSubmit={handleSubmit} className="flex shrink-0 flex-wrap items-center gap-2 border-t border-gray-100 px-4 py-3">
          <div className="w-full empty:hidden">
            <TextLimitMessage text={draft.trim()} />
          </div>
          <input
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={m.chat.placeholder}
            disabled={isSending}
            className="min-h-[44px] flex-1 rounded-full border border-gray-300 px-4 text-sm disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isSending || draft.trim().length === 0 || isTextTooLong(draft.trim())}
            className="min-h-[44px] shrink-0 rounded-full bg-gray-900 px-5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {m.chat.send}
          </button>
        </form>
      }
    />
  );
}
