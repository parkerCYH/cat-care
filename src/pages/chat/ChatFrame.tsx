import { useRef, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AiDisclaimer } from '@/components/AiDisclaimer';
import { useMessages } from '@/i18n/language';

export interface DisplayMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

export function ChatFrame({
  messages,
  isStreaming = false,
  error,
  footer,
}: {
  messages: DisplayMessage[];
  isStreaming?: boolean;
  error?: ReactNode;
  footer: ReactNode;
}) {
  const m = useMessages();
  const navigate = useNavigate();
  const scrolledRef = useRef<{ messages: DisplayMessage[]; isStreaming: boolean } | null>(null);

  function bottomRef(node: HTMLDivElement | null) {
    const scrolled = scrolledRef.current;
    if (!node || (scrolled?.messages === messages && scrolled.isStreaming === isStreaming)) return;
    scrolledRef.current = { messages, isStreaming };
    node.scrollIntoView({ block: 'end' });
  }

  const lastMessageId = messages[messages.length - 1]?.id;

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-white">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-gray-100 px-2">
        <button
          type="button"
          aria-label={m.chat.closeConversation}
          onClick={() => navigate('/chat')}
          className="flex h-12 w-12 items-center justify-center text-2xl text-gray-700"
        >
          ×
        </button>
        <span className="text-sm font-semibold text-gray-900">{m.chat.talk}</span>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto flex max-w-2xl flex-col gap-6">
          {messages.map((message) => {
            if (message.role === 'user') {
              return (
                <p key={message.id} className="text-base font-bold text-gray-900">
                  {message.content}
                </p>
              );
            }
            const isReplying = isStreaming && message.id === lastMessageId;
            return (
              <div key={message.id} className="flex flex-col gap-2 border-t border-gray-100 pt-3">
                <p className="whitespace-pre-wrap font-mono text-sm leading-relaxed text-gray-800">
                  {message.content}
                  {isReplying && (
                    <span aria-hidden="true" className="ml-0.5 inline-block animate-pulse">
                      ▍
                    </span>
                  )}
                </p>
                {!isReplying && message.content && <AiDisclaimer />}
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {error}
      </div>

      {footer}
    </div>
  );
}
