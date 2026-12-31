import { useChooseLanguage, useLanguage } from '@/i18n/language';

export function LanguageToggle() {
  const language = useLanguage();
  const chooseLanguage = useChooseLanguage();

  return (
    <div className="flex justify-end gap-1">
      {(['zh', 'en'] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={language === option}
          onClick={() => chooseLanguage(option)}
          className={`rounded-full px-3 py-1 text-xs font-medium ${language === option ? 'bg-gray-900 text-white' : 'text-gray-600'}`}
        >
          {option === 'zh' ? '中文' : 'English'}
        </button>
      ))}
    </div>
  );
}
