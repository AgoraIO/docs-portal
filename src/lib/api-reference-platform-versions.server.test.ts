import { describe, expect, it } from 'vitest';
import { getApiReferencePlatformVersions } from './api-reference-platform-versions.server';

describe('product SDK versions independent of page correspondence', () => {
  it('provides Conversational AI SDK versions even when the caller reads REST API', () => {
    expect(getApiReferencePlatformVersions('conversational-ai')).toMatchObject({
      '/zh-CN/api-reference/conversational-ai/android/overview': 'v2.11.0',
      '/zh-CN/api-reference/conversational-ai/ios/overview': 'v2.11.0',
      '/zh-CN/api-reference/conversational-ai/web/overview': 'v2.11.0',
    });
  });
  it('does not invent versions for unversioned references or leak other products', () => {
    const versions = getApiReferencePlatformVersions('conversational-ai');
    expect(
      versions['/zh-CN/api-reference/api-ref/conversational-ai'],
    ).toBeUndefined();
    expect(
      versions['/zh-CN/api-reference/conversational-ai/agent-go'],
    ).toBeUndefined();
    expect(
      versions['/zh-CN/api-reference/rtc/android/rtc-api-overview'],
    ).toBeUndefined();
    expect(getApiReferencePlatformVersions('unknown-product')).toEqual({});
  });
});
