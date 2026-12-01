import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

const guide = readFileSync(
  'content/docs/zh-CN/solutions/one-to-one-live/build/implement-im-signaling.mdx',
  'utf8',
);
const controller = [
  ...guide.matchAll(
    /```javascript title="rtc-controller\.js"\n([\s\S]*?)\n```/g,
  ),
]
  .map((match) => match[1])
  .join('\n')
  .replace(/^import AgoraRTC from 'agora-rtc-sdk-ng';\n/m, '')
  .replace(/^export /gm, '');

function createController(
  failAt?: 'camera' | 'publish' | 'leave' | 'pending-camera',
) {
  const order: string[] = [];
  const tracks = ['audio', 'video'].map((trackMediaType) => ({
    trackMediaType,
    stop: vi.fn(() => order.push(`${trackMediaType}:stop`)),
    close: vi.fn(() => order.push(`${trackMediaType}:close`)),
    play: vi.fn(),
  }));
  let state = 'DISCONNECTED';
  const client = {
    get connectionState() {
      return state;
    },
    on: vi.fn(),
    join: vi.fn(async () => {
      state = 'CONNECTED';
    }),
    publish: vi.fn(async () => {
      if (failAt === 'publish' || failAt === 'leave') {
        throw new Error('publish failed');
      }
    }),
    leave: vi.fn(async () => {
      order.push('leave');
      if (failAt === 'leave') throw new Error('leave failed');
      state = 'DISCONNECTED';
    }),
  };
  let resolveCamera: (() => void) | undefined;
  let cameraRequested = false;
  const cameraPending = new Promise<void>((resolve) => {
    resolveCamera = resolve;
  });
  const sdk = {
    createClient: () => client,
    createMicrophoneAudioTrack: async () => tracks[0],
    createCameraVideoTrack: async () => {
      cameraRequested = true;
      if (failAt === 'pending-camera') await cameraPending;
      if (failAt === 'camera') throw new Error('camera denied');
      return tracks[1];
    },
  };
  const evaluate = new Function(
    'AgoraRTC',
    `${controller}\nreturn { joinCall, endCall };`,
  );
  const actions = evaluate(sdk) as {
    joinCall(params: object, video: boolean): Promise<void>;
    endCall(): Promise<void>;
  };
  return {
    ...actions,
    client,
    tracks,
    order,
    resolveCamera,
    get cameraRequested() {
      return cameraRequested;
    },
  };
}

describe('published one-to-one Web SDK examples', () => {
  it('closes the microphone if camera permission is denied before joining', async () => {
    const sample = createController('camera');
    await expect(sample.joinCall({}, true)).rejects.toThrow('camera denied');
    expect(sample.tracks[0].close).toHaveBeenCalledOnce();
    expect(sample.client.join).not.toHaveBeenCalled();
  });

  it('closes both tracks and leaves the channel when publishing fails', async () => {
    const sample = createController('publish');
    await expect(sample.joinCall({}, true)).rejects.toThrow('publish failed');
    expect(
      sample.tracks.every((track) => track.close.mock.calls.length === 1),
    ).toBe(true);
    expect(sample.client.leave).toHaveBeenCalledOnce();
    expect(sample.order.indexOf('leave')).toBeGreaterThan(
      sample.order.indexOf('video:close'),
    );
  });

  it('keeps the original error and releases capture even if leaving fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const sample = createController('leave');
      await expect(sample.joinCall({}, true)).rejects.toThrow('publish failed');
      expect(
        sample.tracks.every((track) => track.close.mock.calls.length === 1),
      ).toBe(true);
    } finally {
      warn.mockRestore();
    }
  });

  it('does not acquire a camera for audio calls and makes repeated cleanup safe', async () => {
    const sample = createController();
    await sample.joinCall({}, false);
    await sample.endCall();
    await sample.endCall();
    expect(sample.tracks[0].close).toHaveBeenCalledOnce();
    expect(sample.tracks[1].close).not.toHaveBeenCalled();
    expect(sample.client.leave).toHaveBeenCalledOnce();
  });

  it('closes a late camera track and never joins after cancellation', async () => {
    const sample = createController('pending-camera');
    const joining = sample.joinCall({}, true);
    const rejected = expect(joining).rejects.toThrow('通话已结束');
    await vi.waitFor(() => expect(sample.cameraRequested).toBe(true));
    const ending = sample.endCall();
    sample.resolveCamera?.();
    await Promise.all([ending, rejected]);
    expect(sample.client.join).not.toHaveBeenCalled();
    expect(
      sample.tracks.every((track) => track.close.mock.calls.length === 1),
    ).toBe(true);
  });

  it('keeps the custom Provider when adding result callbacks to CallKit', () => {
    const advanced = readFileSync(
      'content/docs/zh-CN/solutions/one-to-one-live/build/integrate-callkit.mdx',
      'utf8',
    );
    const components = [...advanced.matchAll(/<CallKit\s([\s\S]*?)\/>/g)];
    expect(components).toHaveLength(1);
    expect(components[0]?.[1]).toContain('rtcProvider={rtcProvider}');
    expect(components[0]?.[1]).toContain('onEndCallWithReason=');
  });
});
