import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';

type UnpublishHandler = (
  user: { uid: number },
  mediaType: 'audio' | 'video',
) => void;

function quickstartHandler(): UnpublishHandler {
  const page = readFileSync(
    'content/docs/en/realtime-media/rtc/get-started-sdk.mdx',
    'utf8',
  );
  const web = page.slice(page.indexOf('<PlatformStructured platform="web">'));
  const complete = web.slice(
    web.indexOf(
      '<Accordion title="Complete sample code for Realtime Communication">',
    ),
  );
  const match = complete.match(/```javascript\n([\s\S]*?)\n```/);
  if (!match) throw new Error('Missing complete Web quickstart sample');
  const code = match[1].replace(/^import AgoraRTC[^\n]*\n/, '');
  const handlers = new Map<string, UnpublishHandler>();
  const sdk = {
    createClient: () => ({
      on: (event: string, handler: UnpublishHandler) =>
        handlers.set(event, handler),
    }),
  };
  // Run the published sample itself, then exercise its DOM event handling.
  new Function('AgoraRTC', 'document', 'window', code)(sdk, document, {
    onload: null,
  });
  const handler = handlers.get('user-unpublished');
  if (!handler) throw new Error('Missing unpublish handler');
  return handler;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('Web quickstart remote media lifecycle', () => {
  it('retains remote video when only audio is unpublished', () => {
    document.body.innerHTML = '<div id="901">Remote video</div>';
    quickstartHandler()({ uid: 901 }, 'audio');
    expect(document.getElementById('901')).not.toBeNull();
  });

  it('removes the corresponding container when video is unpublished', () => {
    document.body.innerHTML =
      '<div id="901">Remote video</div><div id="902">Other user</div>';
    quickstartHandler()({ uid: 901 }, 'video');
    expect(document.getElementById('901')).toBeNull();
    expect(document.getElementById('902')).not.toBeNull();
  });
});
