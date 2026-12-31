import { useLocation, useNavigate } from 'react-router-dom';
import { LanguageToggle } from '@/components/LanguageToggle';
import { useMessages } from '@/i18n/language';
import { PRIVACY_EMAIL } from '@/i18n/messages/privacy';

export function Privacy() {
  const messages = useMessages();
  const navigate = useNavigate();
  const location = useLocation();
  const goBack = () => void (location.key === 'default' ? navigate('/') : navigate(-1));

  return (
    <main className="h-full overflow-y-auto px-5 py-4">
      <div className="mx-auto flex max-w-sm flex-col gap-4">
        <div className="flex items-center justify-between">
          <button type="button" onClick={goBack} className="py-2 text-sm font-medium text-gray-900 underline">
            {messages.privacy.back}
          </button>
          <LanguageToggle />
        </div>
        <h1 className="text-xl font-bold text-gray-900">{messages.privacy.title}</h1>
        <p className="text-sm text-gray-500">{messages.privacy.effectiveDate}</p>
        <section className="flex flex-col gap-1 text-sm text-gray-700">
          <h2 className="font-semibold text-gray-900">{messages.privacy.contactHeading}</h2>
          <p>{messages.privacy.contact}</p>
          <a href={`mailto:${PRIVACY_EMAIL}`} className="underline">
            {PRIVACY_EMAIL}
          </a>
        </section>
        {messages.privacy.sections.map((section) => (
          <section key={section.heading} className="flex flex-col gap-1 text-sm text-gray-700">
            <h2 className="font-semibold text-gray-900">{section.heading}</h2>
            <ul className="list-disc pl-5">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
