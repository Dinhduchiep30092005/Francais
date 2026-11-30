import { useTranslation } from 'react-i18next';
import type { useBlocker } from 'react-router-dom';
import ConfirmDialog from './ConfirmDialog';

export function LeaveDialog({ blocker }: { blocker: ReturnType<typeof useBlocker> }) {
  const { t } = useTranslation();
  if (blocker.state !== 'blocked') return null;
  return (
    <ConfirmDialog
      title={t('leave_title')}
      body={t('leave_body')}
      cancelLabel={t('stay')}
      confirmLabel={t('leave_ok')}
      danger
      onCancel={() => blocker.reset()}
      onConfirm={() => blocker.proceed()}
    />
  );
}

export function SubmitDialog({
  unanswered,
  onCancel,
  onConfirm,
}: {
  unanswered: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      title={t('submit_q')}
      body={unanswered ?? undefined}
      cancelLabel={t('nav:cancel')}
      confirmLabel={t('submit')}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
