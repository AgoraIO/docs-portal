import { useTranslation } from 'react-i18next';
import {
  exampleResults,
  type RtcOutcome,
  taskResults,
} from '@/lib/rtc-feedback';

const control =
  'min-h-10 w-full min-w-0 rounded-md border border-input bg-background px-2 text-base font-normal focus-visible:ring-2 focus-visible:ring-ring sm:text-sm';

export function RtcOutcomeFields({
  value,
  onChange,
  disabled,
  invalidMinutes,
}: {
  value: RtcOutcome;
  onChange: (value: RtcOutcome) => void;
  disabled: boolean;
  invalidMinutes: boolean;
}) {
  const { i18n } = useTranslation('common');
  const t = i18n.getFixedT('en', 'common', 'docs.feedbackForm.rtc');
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="mb-2 font-medium">{t('legend')}</legend>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <label className="flex min-w-0 flex-col justify-end gap-1">
          {t('task')}
          <select
            className={control}
            value={value.task_result ?? ''}
            onChange={(e) =>
              onChange({
                task_result: taskResults.find((x) => x === e.target.value),
                example_result: value.example_result,
              })
            }
          >
            <option value="">{t('skip')}</option>
            {taskResults.map((result) => (
              <option key={result} value={result}>
                {t(result)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-col justify-end gap-1">
          {t('example')}
          <select
            className={control}
            value={value.example_result ?? ''}
            onChange={(e) =>
              onChange({
                ...value,
                example_result: exampleResults.find(
                  (x) => x === e.target.value,
                ),
              })
            }
          >
            <option value="">{t('skip')}</option>
            {exampleResults.map((result) => (
              <option key={result} value={result}>
                {t(result)}
              </option>
            ))}
          </select>
        </label>
        {value.task_result === 'completed' && (
          <label className="flex min-w-0 flex-col gap-1 sm:col-span-2">
            {t('minutes')}
            <input
              type="number"
              className={control}
              min={1}
              max={1440}
              step={1}
              inputMode="numeric"
              value={value.task_minutes ?? ''}
              aria-invalid={invalidMinutes}
              onChange={(e) =>
                onChange({
                  ...value,
                  task_minutes: e.target.value
                    ? e.target.valueAsNumber
                    : undefined,
                })
              }
            />
            {invalidMinutes && (
              <span role="alert" className="text-destructive">
                {t('invalid')}
              </span>
            )}
          </label>
        )}
      </div>
    </fieldset>
  );
}
