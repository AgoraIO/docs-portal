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
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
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

const RtcSurfaceView = () => null;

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
