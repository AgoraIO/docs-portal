import { useEffect, useState } from 'react';

// The release pipeline records this once; builds and visits never start a week.
export function useDemoLaunchTime(launchId: string | undefined) {
  const [launch, setLaunch] = useState<{ id: string; time: string }>();

  useEffect(() => {
    if (!launchId) return;
    const controller = new AbortController();
    async function load(id: string) {
      try {
        const response = await fetch(
          `${import.meta.env.BASE_URL}__demo-launches.json`,
          {
            cache: 'no-store',
            signal: controller.signal,
          },
        );
        if (!response.ok) return;
        const manifest: unknown = await response.json();
        if (!manifest || typeof manifest !== 'object') return;
        const time = (manifest as Record<string, unknown>)[id];
        if (
          typeof time === 'string' &&
          Number.isFinite(Date.parse(time)) &&
          !controller.signal.aborted
        ) {
          setLaunch({ id, time });
        }
      } catch {
        // Missing deployment metadata leaves the optional spotlight inactive.
      }
    }
    void load(launchId);
    return () => controller.abort();
  }, [launchId]);

  return launch?.id === launchId ? launch?.time : undefined;
}
