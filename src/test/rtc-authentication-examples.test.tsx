import { readFileSync } from 'node:fs';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import React from 'react';
import { transformWithOxc } from 'vite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const examples = [
  [
    'en',
    'content/docs/en/realtime-media/rtc/build/authenticate-users/authentication-workflow.mdx',
    'Join channel',
  ],
  [
    'zh-CN',
    'content/docs/zh-CN/realtime-media/rtc/build/setup-and-access/token-authentication.mdx',
    '加入频道',
  ],
] as const;

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

async function flush() {
  await act(async () => {});
}

const Box = ({ children }: { children?: React.ReactNode }) => (
  <div>{children}</div>
);
const Text = ({
  children,
  onPress,
}: {
  children?: React.ReactNode;
  onPress?: () => void;
}) =>
  onPress ? (
    <button type="button" onClick={onPress}>
      {children}
    </button>
  ) : (
    <span>{children}</span>
  );
const Switch = ({
  value,
  onValueChange,
}: {
  value: boolean;
  onValueChange: (value: boolean) => void;
}) => (
  <input
    aria-label="Host"
    type="checkbox"
    checked={value}
    onChange={(event) => onValueChange(event.target.checked)}
  />
);

const RtcSurfaceView = ({ canvas }: { canvas: { uid: number } }) => (
  <span data-testid={`surface-${canvas.uid}`} />
);

async function mountExample(
  path: string,
  options: {
    waitForPermission?: boolean;
    waitForToken?: boolean;
    strict?: boolean;
  } = {},
) {
  // Execute the published sample itself, preserving its hooks, effects and JSX.
  const document = readFileSync(path, 'utf8');
  const section = document.match(
    /<PlatformStructured platform="react-native">([\s\S]*?)<\/PlatformStructured>/,
  )?.[1];
  const source = section?.match(/```tsx\s*\n([\s\S]*?)\n\s*```/)?.[1];
  if (!source)
    throw new Error(`Missing complete React Native example: ${path}`);
  const { code } = await transformWithOxc(
    source
      .replace(/import[\s\S]*?from\s*['"][^'"]+['"];?/g, '')
      .replace(/export default App;?/, ''),
    'authentication-example.tsx',
    { jsx: { runtime: 'classic' } },
  );
  let handler: Record<string, (...args: unknown[]) => void> = {};
  const engine = {
    initialize: vi.fn(),
    enableVideo: vi.fn(),
    setChannelProfile: vi.fn(),
    startPreview: vi.fn(),
    leaveChannel: vi.fn(),
    release: vi.fn(),
    renewToken: vi.fn(() => 0),
    joinChannel: vi.fn(),
    registerEventHandler: vi.fn((value) => {
      handler = value;
    }),
    unregisterEventHandler: vi.fn(),
  };
  engine.joinChannel.mockImplementation(() => {
    handler.onJoinChannelSuccess();
    return 0;
  });
  const createEngine = vi.fn(() => engine);
  const permission = deferred<Record<string, string>>();
  const requestMultiple = vi.fn(() =>
    options.waitForPermission ? permission.promise : Promise.resolve({}),
  );
  const requests: {
    role: number;
    token: string;
    response: ReturnType<typeof deferred<Response>>;
  }[] = [];
  const fetchMock = vi.fn((_url: string, init: RequestInit) => {
    const role = JSON.parse(String(init.body)).role;
    const token = `role-${role}-token-${requests.length}`;
    const response = deferred<Response>();
    requests.push({ role, token, response });
    if (!options.waitForToken)
      response.resolve(Response.json({ code: 200, token }));
    return response.promise;
  });
  vi.stubGlobal('fetch', fetchMock);
  const App = new Function(
    'React',
    'native',
    'agora',
    `
    const { useCallback, useEffect, useRef, useState } = React;
    const { PermissionsAndroid, Platform, SafeAreaView, ScrollView, StyleSheet, Switch, Text, View } = native;
    const { ChannelProfileType, ClientRoleType, createAgoraRtcEngine, RtcSurfaceView } = agora;
    ${code}
    return App;
  `,
  )(
    React,
    {
      PermissionsAndroid: { requestMultiple },
      Platform: { OS: 'android' },
      SafeAreaView: Box,
      ScrollView: Box,
      View: Box,
      Text,
      Switch,
      StyleSheet: { create: (styles: unknown) => styles },
    },
    {
      ChannelProfileType: { ChannelProfileLiveBroadcasting: 1 },
      ClientRoleType: { ClientRoleBroadcaster: 1, ClientRoleAudience: 2 },
      createAgoraRtcEngine: createEngine,
      RtcSurfaceView,
    },
  ) as React.ComponentType;
  const view = render(
    options.strict ? (
      <React.StrictMode>
        <App />
      </React.StrictMode>
    ) : (
      <App />
    ),
  );
  await flush();
  return {
    ...view,
    engine,
    createEngine,
    permission,
    requests,
    fetchMock,
    getHandler: () => handler,
  };
}

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe.each(examples)(
  '%s React Native authentication example',
  (_locale, path, joinLabel) => {
    it.each([false, true])(
      'joins with a matching token after switching to host=%s',
      async (targetHost) => {
        const sample = await mountExample(path);
        if (targetHost) {
          fireEvent.click(screen.getByRole('checkbox'));
          fireEvent.click(screen.getByRole('button', { name: joinLabel }));
          await flush();
        }
        sample.engine.joinChannel.mockClear();
        const before = sample.requests.length;
        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(screen.getByRole('button', { name: joinLabel }));
        await flush();
        const role = targetHost ? 1 : 2;
        expect(
          sample.requests.slice(before).map((request) => request.role),
        ).toEqual([role]);
        expect(sample.engine.joinChannel).toHaveBeenCalledExactlyOnceWith(
          sample.requests.at(-1)?.token,
          'test',
          123,
          expect.objectContaining({ clientRoleType: role }),
        );
      },
    );

    it('waits for a matching token and ignores a response for the previous role', async () => {
      const sample = await mountExample(path, { waitForToken: true });
      fireEvent.click(screen.getByRole('checkbox'));
      fireEvent.click(screen.getByRole('button', { name: joinLabel }));
      await flush();
      expect(sample.requests.map((request) => request.role)).toEqual([1, 2]);
      const [host, audience] = sample.requests;
      audience.response.resolve(
        Response.json({ code: 200, token: audience.token }),
      );
      await flush();
      host.response.resolve(Response.json({ code: 200, token: host.token }));
      await flush();
      expect(sample.engine.joinChannel).toHaveBeenCalledExactlyOnceWith(
        audience.token,
        'test',
        123,
        { clientRoleType: 2 },
      );
      expect(sample.engine.renewToken).not.toHaveBeenCalled();
    });

    it('does not create or register an engine after unmount during permission request', async () => {
      const sample = await mountExample(path, { waitForPermission: true });
      sample.unmount();
      sample.permission.resolve({});
      await flush();
      expect(sample.createEngine).not.toHaveBeenCalled();
      expect(sample.engine.initialize).not.toHaveBeenCalled();
      expect(sample.engine.registerEventHandler).not.toHaveBeenCalled();
    });

    it.each([false, true])(
      'joins after permission resolves (Strict Mode=%s)',
      async (strict) => {
        const sample = await mountExample(path, {
          waitForPermission: true,
          strict,
        });
        expect(sample.createEngine).not.toHaveBeenCalled();
        expect(sample.engine.joinChannel).not.toHaveBeenCalled();
        sample.permission.resolve({});
        await flush();
        expect(sample.createEngine).toHaveBeenCalledTimes(1);
        expect(sample.engine.registerEventHandler).toHaveBeenCalledTimes(1);
        expect(sample.engine.joinChannel).toHaveBeenCalledExactlyOnceWith(
          sample.requests.at(-1)?.token,
          'test',
          123,
          expect.objectContaining({ clientRoleType: 1 }),
        );
      },
    );

    it('does not join with the old token when the new role request fails', async () => {
      const sample = await mountExample(path, { waitForToken: true });
      const host = sample.requests[0];
      host.response.resolve(Response.json({ code: 200, token: host.token }));
      await flush();
      sample.engine.joinChannel.mockClear();
      fireEvent.click(screen.getByRole('checkbox'));
      fireEvent.click(screen.getByRole('button', { name: joinLabel }));
      await flush();
      expect(sample.engine.joinChannel).not.toHaveBeenCalled();
      sample.requests
        .at(-1)
        ?.response.resolve(Response.json({ code: 500, token: '' }));
      await flush();
      expect(sample.engine.joinChannel).not.toHaveBeenCalled();
    });

    it.each(['network', 'json', 'http', 'application', 'empty'])(
      'reports an initial %s token failure and lets the user retry',
      async (failure) => {
        const sample = await mountExample(path, { waitForToken: true });
        const request = sample.requests[0];
        await act(async () => {
          if (failure === 'network')
            request.response.reject(new Error('offline'));
          else if (failure === 'json')
            request.response.resolve(new Response('not JSON'));
          else if (failure === 'http')
            request.response.resolve(
              Response.json({ code: 200, token: 'invalid' }, { status: 503 }),
            );
          else
            request.response.resolve(
              Response.json({
                code: failure === 'application' ? 500 : 200,
                token: '',
              }),
            );
        });
        await flush();
        expect(sample.engine.joinChannel).not.toHaveBeenCalled();
        expect(
          screen.getByText(/Failed to obtain token|获取 Token 失败/),
        ).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: joinLabel }));
        await flush();
        const retry = sample.requests[sample.requests.length - 1];
        retry.response.resolve(
          Response.json({ code: 200, token: retry.token }),
        );
        await flush();
        expect(sample.engine.joinChannel).toHaveBeenCalledExactlyOnceWith(
          retry.token,
          'test',
          123,
          expect.any(Object),
        );
      },
    );

    it.each(['onTokenPrivilegeWillExpire', 'onRequestToken'])(
      'handles a network failure in %s without rejoining',
      async (callback) => {
        const sample = await mountExample(path);
        sample.fetchMock.mockRejectedValueOnce(new Error('offline'));
        await act(async () => {
          sample.getHandler()[callback]({}, 'old-token');
        });
        await flush();
        expect(
          screen.getByText(/Failed to obtain token|获取 Token 失败/),
        ).toBeInTheDocument();
        expect(sample.engine.joinChannel).toHaveBeenCalledTimes(1);
        expect(sample.engine.renewToken).not.toHaveBeenCalled();
      },
    );

    it.each(['resolve', 'reject'])(
      'ignores a renewal that will %s after leaving and still allows an explicit rejoin',
      async (outcome) => {
        const sample = await mountExample(path);
        sample.fetchMock.mockImplementationOnce(() => {
          const response = deferred<Response>();
          sample.requests.push({ role: 1, token: 'late-token', response });
          return response.promise;
        });
        await act(async () => {
          sample.getHandler().onTokenPrivilegeWillExpire({}, 'old-token');
        });
        const renewal = sample.requests[sample.requests.length - 1];
        fireEvent.click(
          screen.getByRole('button', { name: /Leave Channel|离开频道/ }),
        );
        await flush();
        sample.engine.joinChannel.mockClear();
        await act(async () => {
          if (outcome === 'resolve')
            renewal.response.resolve(
              Response.json({ code: 200, token: renewal.token }),
            );
          else renewal.response.reject(new Error('late failure'));
        });
        await flush();
        expect(sample.engine.joinChannel).not.toHaveBeenCalled();
        expect(sample.engine.renewToken).not.toHaveBeenCalled();
        expect(
          screen.getByText(/Left the channel|已离开频道/),
        ).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: joinLabel }));
        await flush();
        expect(sample.engine.joinChannel).toHaveBeenCalledTimes(1);
        expect(sample.engine.joinChannel.mock.calls[0][0]).not.toBe(
          'late-token',
        );
      },
    );

    it('ignores a token response after switching away and back to the original role', async () => {
      const sample = await mountExample(path, { waitForToken: true });
      const stale = sample.requests[0];
      fireEvent.click(screen.getByRole('checkbox'));
      fireEvent.click(screen.getByRole('checkbox'));
      await flush();
      stale.response.resolve(Response.json({ code: 200, token: stale.token }));
      await flush();
      expect(sample.engine.joinChannel).not.toHaveBeenCalled();
      expect(sample.engine.renewToken).not.toHaveBeenCalled();
    });

    it('does not expose tokens in status messages', async () => {
      const sample = await mountExample(path);
      expect(sample.container.textContent).not.toContain(
        sample.requests[0].token,
      );
      await act(async () => {
        sample.getHandler().onTokenPrivilegeWillExpire({}, 'private-old-token');
      });
      await flush();
      expect(sample.container.textContent).not.toContain('private-old-token');
      expect(sample.container.textContent).not.toContain(
        sample.requests[sample.requests.length - 1].token,
      );
    });

    it('preserves the displayed remote user when a different user leaves', async () => {
      const sample = await mountExample(path);
      fireEvent.click(screen.getByRole('checkbox'));
      fireEvent.click(screen.getByRole('button', { name: joinLabel }));
      await flush();
      await act(async () => {
        sample.getHandler().onUserJoined({}, 42);
      });
      expect(screen.getByTestId('surface-42')).toBeInTheDocument();
      await act(async () => {
        sample.getHandler().onUserOffline({}, 7);
      });
      expect(screen.getByTestId('surface-42')).toBeInTheDocument();
      await act(async () => {
        sample.getHandler().onUserOffline({}, 42);
      });
      expect(screen.queryByTestId('surface-42')).not.toBeInTheDocument();
    });

    it('ignores expiry callbacks after leaving', async () => {
      const sample = await mountExample(path);
      fireEvent.click(
        screen.getByRole('button', { name: /Leave Channel|离开频道/ }),
      );
      await flush();
      const requests = sample.fetchMock.mock.calls.length;
      for (const callback of ['onTokenPrivilegeWillExpire', 'onRequestToken']) {
        await act(async () => {
          sample.getHandler()[callback]({}, 'private-token');
        });
      }
      await flush();
      expect(sample.fetchMock).toHaveBeenCalledTimes(requests);
      expect(
        screen.getByText(/Left the channel|已离开频道/),
      ).toBeInTheDocument();
    });

    it.each(['resolve', 'reject'])(
      'ignores a token request that will %s after unmount',
      async (outcome) => {
        const sample = await mountExample(path, { waitForToken: true });
        sample.unmount();
        vi.mocked(console.info).mockClear();
        const request = sample.requests[0];
        await act(async () => {
          if (outcome === 'resolve')
            request.response.resolve(
              Response.json({ code: 200, token: request.token }),
            );
          else request.response.reject(new Error('late failure'));
        });
        await flush();
        expect(console.info).not.toHaveBeenCalled();
        expect(sample.engine.joinChannel).not.toHaveBeenCalled();
        expect(sample.engine.renewToken).not.toHaveBeenCalled();
      },
    );

    it('uses only the latest response when renewal requests complete out of order', async () => {
      const sample = await mountExample(path, { waitForToken: true });
      const initial = sample.requests[0];
      initial.response.resolve(
        Response.json({ code: 200, token: initial.token }),
      );
      await flush();
      for (let index = 0; index < 2; index++) {
        await act(async () => {
          sample.getHandler().onRequestToken({});
        });
      }
      const older = sample.requests[1];
      const newer = sample.requests[2];
      newer.response.resolve(Response.json({ code: 200, token: newer.token }));
      await flush();
      older.response.resolve(Response.json({ code: 200, token: older.token }));
      await flush();
      expect(sample.engine.renewToken).toHaveBeenCalledExactlyOnceWith(
        newer.token,
      );
    });

    it('reports a negative renewal result', async () => {
      const sample = await mountExample(path);
      sample.engine.renewToken.mockReturnValue(-110);
      await act(async () => {
        sample.getHandler().onRequestToken({});
      });
      await flush();
      expect(sample.engine.renewToken).toHaveBeenLastCalledWith(
        sample.requests.at(-1)?.token,
      );
      expect(screen.getByText(/-110/)).toBeInTheDocument();
    });

    it('unregisters its handler before releasing the engine on unmount', async () => {
      const sample = await mountExample(path);
      const handler = sample.getHandler();
      sample.unmount();
      expect(
        sample.engine.unregisterEventHandler,
      ).toHaveBeenCalledExactlyOnceWith(handler);
      expect(sample.engine.release).toHaveBeenCalledTimes(1);
      expect(
        sample.engine.unregisterEventHandler.mock.invocationCallOrder[0],
      ).toBeLessThan(sample.engine.release.mock.invocationCallOrder[0]);
    });

    it('renews with fresh tokens for both expiry callbacks without rejoining', async () => {
      const sample = await mountExample(path);
      expect(sample.engine.joinChannel).toHaveBeenCalledTimes(1);
      for (const callback of ['onTokenPrivilegeWillExpire', 'onRequestToken']) {
        await act(async () => {
          sample.getHandler()[callback]({}, 'old-token');
        });
        await flush();
        expect(sample.engine.renewToken).toHaveBeenLastCalledWith(
          sample.requests.at(-1)?.token,
        );
      }
      expect(sample.engine.joinChannel).toHaveBeenCalledTimes(1);
    });
  },
);
