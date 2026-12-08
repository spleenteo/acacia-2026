import { getTranslations } from 'next-intl/server';

type Props = {
  /** `_isValid` of the record the page shows (queried in Draft Mode only). */
  isValid: boolean | null | undefined;
};

/**
 * Draft Mode only: tells the editor that the record on screen fails its model
 * validations, so DatoCMS won't publish it. Draft queries no longer exclude
 * invalid records (see `executeQuery`), which is why the page renders at all;
 * without this notice the editor would see a normal page and only find out at
 * publish time. Sits above the Draft pill, in the same dark chrome.
 */
export default async function InvalidRecordNotice({ isValid }: Props) {
  if (isValid !== false) return null;
  const t = await getTranslations('draftMode');

  return (
    <div
      role="status"
      className="fixed bottom-16 left-4 z-[60] max-w-sm rounded-card border border-gold/40 bg-dark/90 px-4 py-3 text-white shadow-card-hover backdrop-blur"
    >
      <p className="font-body text-caption font-medium text-gold">{t('invalidRecordTitle')}</p>
      <p className="mt-1 font-body text-caption text-white/75">{t('invalidRecordBody')}</p>
    </div>
  );
}
