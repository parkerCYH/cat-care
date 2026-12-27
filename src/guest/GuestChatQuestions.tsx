import { useLanguage } from '@/i18n/language';
import { GUEST_QUESTION_IDS, guestChatText, type GuestQuestionId } from '@/i18n/messages/guestChat';
import { GuestSampleNotice } from './GuestSampleNotice';
import { useGuestStore } from './store';

export function GuestChatQuestions({ conversationId, onAsked }: { conversationId: string; onAsked: () => void }) {
  const language = useLanguage();

  function ask(questionId: GuestQuestionId) {
    const { conversations, saveConversation } = useGuestStore.getState();
    const conversation = conversations.find((item) => item.id === conversationId);
    if (!conversation) return;
    const asked = { id: crypto.randomUUID(), questionId, at: new Date().toISOString() };
    saveConversation({ ...conversation, asked: [...conversation.asked, asked] });
    onAsked();
  }

  return (
    <div className="flex shrink-0 flex-col gap-2 border-t border-gray-100 px-4 py-3">
      <GuestSampleNotice />
      <p className="text-xs text-gray-500">{guestChatText.pick[language]}</p>
      {GUEST_QUESTION_IDS.map((questionId) => (
        <button
          key={questionId}
          type="button"
          onClick={() => ask(questionId)}
          className="min-h-[44px] rounded-full border border-gray-300 px-4 py-2 text-left text-sm text-gray-900"
        >
          {guestChatText.questions[questionId].question[language]}
        </button>
      ))}
    </div>
  );
}
