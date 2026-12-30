// Only ask on global English RTC pages. The CN journey survey has its own contract.
export function isRtcFeedbackPage(
  locale: string | undefined,
  pathname: string,
) {
  return (
    import.meta.env.VITE_DOCS_REGION !== 'cn' &&
    locale === 'en' &&
    /^\/en\/(?:realtime-media\/rtc|api-reference\/api-ref\/rtc)(?:\/|$)/.test(
      pathname,
    )
  );
}

export const taskResults = [
  'completed',
  'partial',
  'blocked',
  'not_attempted',
] as const;
export const exampleResults = ['worked', 'failed', 'not_run'] as const;

export type RtcOutcome = Readonly<{
  task_result?: (typeof taskResults)[number];
  task_minutes?: number;
  example_result?: (typeof exampleResults)[number];
}>;

// Rebuild the allowlisted fields instead of forwarding form or SDK properties.
export function rtcOutcomeFields(input?: RtcOutcome): RtcOutcome | undefined {
  const task = input?.task_result;
  const example = input?.example_result;
  const minutes = input?.task_minutes;
  if (
    (task !== undefined && !taskResults.includes(task)) ||
    (example !== undefined && !exampleResults.includes(example)) ||
    (minutes !== undefined &&
      (task !== 'completed' ||
        !Number.isInteger(minutes) ||
        minutes < 1 ||
        minutes > 1440)) ||
    (!task && !example)
  )
    return undefined;
  return {
    ...(task && { task_result: task }),
    ...(minutes && { task_minutes: minutes }),
    ...(example && { example_result: example }),
  };
}
