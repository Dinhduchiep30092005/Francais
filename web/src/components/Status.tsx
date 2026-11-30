import { useTranslation } from 'react-i18next';
import ui from './ui.module.css';

export function Loading({ failed, message }: { failed?: boolean; message?: string }) {
  const { t } = useTranslation();
  return (
    <div className={ui.page}>
      <p className={ui.empty} role={failed ? 'alert' : 'status'}>
        {message ?? (failed ? t('load_error') : t('loading'))}
      </p>
    </div>
  );
}
