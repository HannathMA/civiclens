import { useTranslation } from 'react-i18next';

export default function SafetyTipsModal({ tips, onClose }) {
  const { t } = useTranslation();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="glass-darker max-w-sm w-full p-6 animate-slide-up">
        <h2 className="text-xl font-bold text-amber-400 mb-4">{t('safety_tips.title')}</h2>
        <ul className="space-y-3">
          {tips.map((tip, i) => (
            <li key={i} className="flex items-start gap-3 text-slate-300 text-sm">
              <span className="mt-0.5 w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center text-xs font-bold flex-shrink-0">
                {i + 1}
              </span>
              {tip}
            </li>
          ))}
        </ul>
        <button onClick={onClose} className="btn-primary w-full mt-6">
          {t('safety_tips.close')}
        </button>
      </div>
    </div>
  );
}
