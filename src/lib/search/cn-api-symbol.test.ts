import { describe, expect, it } from 'vitest';
import { normalizeCnApiSymbol } from './cn-api-symbol';

const base = '/zh-CN/api-reference';

describe('Chinese API symbol recognition', () => {
  it.each([
    ['joinChannel', 'joinchannel'],
    ['<mark>joinChannel</mark>() [1/2]', 'joinchannel'],
    ['`CLIENT_ROLE_TYPE`', 'client_role_type'],
    ['DEGRADATION_PREFERENCE', 'degradation_preference'],
  ])('reads the plain member title %s', (title, symbol) => {
    expect(normalizeCnApiSymbol(title)).toBe(symbol);
  });

  // Objective-C member headings as RTC and Whiteboard publish them. A selector
  // keeps every keyword, so methods that share a prefix stay distinct.
  it.each([
    ['setClientRole:', 'setclientrole'],
    ['setClientRole:options:', 'setclientrole:options'],
    [
      'playEffect:filePath:loopCount:pitch:pan:gain:publish:',
      'playeffect:filepath:loopcount:pitch:pan:gain:publish',
    ],
    [
      'playEffect:filePath:loopCount:pitch:pan:gain:publish:startPos:',
      'playeffect:filepath:loopcount:pitch:pan:gain:publish:startpos',
    ],
    [
      'rtcEngine:remoteAudioStateChangedOfUid:state:reason:elapsed:',
      'rtcengine:remoteaudiostatechangedofuid:state:reason:elapsed',
    ],
    ['<mark>setClientRole</mark>:options:', 'setclientrole:options'],
    ['`initWithSize:frameRate:`', 'initwithsize:framerate'],
    // AppleDoc marks instance (–) and class (+) methods.
    ['– initWithUUID:roomToken:uid:', 'initwithuuid:roomtoken:uid'],
    [
      '– initWithUUID:roomToken:uid:userPayload:',
      'initwithuuid:roomtoken:uid:userpayload',
    ],
    ['+ createSlideApp:scenes:title:', 'createslideapp:scenes:title'],
    ['– isPlayable:result:', 'isplayable:result'],
    ['– receiveCommand:', 'receivecommand'],
    ['- receiveCommand:', 'receivecommand'],
    ['– undo', 'undo'],
    ['+ version', 'version'],
  ])('reads the Objective-C member %s', (title, symbol) => {
    expect(normalizeCnApiSymbol(title)).toBe(symbol);
  });

  it('keeps one-part and multi-part selectors of a method distinct', () => {
    const names = [
      'setClientRole:',
      'setClientRole:options:',
      'playEffect:filePath:loopCount:pitch:pan:gain:publish:',
      'playEffect:filePath:loopCount:pitch:pan:gain:publish:startPos:',
    ].map((title) => normalizeCnApiSymbol(title));
    expect(new Set(names).size).toBe(names.length);
    // Query and heading spellings of one selector agree.
    expect(normalizeCnApiSymbol('SETCLIENTROLE:OPTIONS:')).toBe(names[1]);
  });

  it.each([
    // Doxygen alphabetical index headings.
    '- a -',
    '- _ -',
    // Prose with a colon is not a selector.
    'RTSA C API 参考: 全局定义',
    '弃用：',
    'insertDocs：结构化参数',
    '方式一：使用 CDN 添加 SDK',
    'mode:auto',
    'setClientRole:options',
    '10:30:',
    'https://example.com:',
    // Qualified names are not Objective-C selectors.
    'std::',
    'agora::rtc::',
    // A leading minus is an exclusion in a query, not an AppleDoc marker.
    '-joinChannel',
    '+',
  ])('does not read %s as an Objective-C member', (title) => {
    expect(normalizeCnApiSymbol(title)).toBeUndefined();
  });

  // Published titles and routes of generated declaration pages. The kind
  // labels differ by generator and language; none of them is listed in code.
  it.each([
    [
      'io.agora.rtc.IAudioFrameObserver接口 参考',
      `${base}/rtc-server-sdk/java/interfaceio-1-1agora-1-1rtc-1-1-i-audio-frame-observer`,
      'iaudioframeobserver',
    ],
    [
      'io.agora.rtc.IVideoFrameObserver2接口 参考',
      `${base}/rtc-server-sdk/java/interfaceio-1-1agora-1-1rtc-1-1-i-video-frame-observer2#成员函数说明`,
      'ivideoframeobserver2',
    ],
    [
      'agora::rtc::LocalVideoTrackStats结构体 参考',
      `${base}/rtc-server-sdk/cpp/structagora-1-1rtc-1-1-local-video-track-stats`,
      'localvideotrackstats',
    ],
    [
      'com.herewhite.sdk.RoomParams类 参考',
      `${base}/whiteboard/whiteboard-sdk/android/classcom-1-1herewhite-1-1sdk-1-1-room-params`,
      'roomparams',
    ],
    [
      'video_frame_info_t结构体 参考',
      `${base}/rtsa/c/structvideo-frame-info-t`,
      'video_frame_info_t',
    ],
    [
      'WhiteRoomConfig Class Reference',
      `${base}/whiteboard/whiteboard-sdk/ios/classes/white-room-config/`,
      'whiteroomconfig',
    ],
    [
      'CallAPI 参考',
      `${base}/private-room/android/custom-signaling/api/call-api`,
      'callapi',
    ],
  ])('recognizes the declaration %s from its route', (title, url, symbol) => {
    expect(normalizeCnApiSymbol(title, url)).toBe(symbol);
    expect(normalizeCnApiSymbol(title)).toBeUndefined();
  });

  // Kinds and labels that no published SDK uses today.
  it.each([
    [
      'agora::rtc::FrameTiming联合体 参考',
      'unionagora-1-1rtc-1-1-frame-timing',
      'frametiming',
    ],
    [
      'io.agora.rtc.RetryPolicy注解 参考',
      'annotationio-1-1agora-1-1rtc-1-1-retry-policy',
      'retrypolicy',
    ],
    [
      'Agora.Rtc.RetryPolicy Record Reference',
      'recordagora-1-1rtc-1-1-retry-policy',
      'retrypolicy',
    ],
    ['RetryPolicy Actor Reference', 'actors/retry-policy', 'retrypolicy'],
  ])('recognizes an unseen declaration kind: %s', (title, page, symbol) => {
    expect(
      normalizeCnApiSymbol(title, `${base}/rtc-server-sdk/next/${page}`),
    ).toBe(symbol);
  });

  it.each([
    // A file page: Doxygen encodes "." as "_8", so the route is not a type.
    ['agora_rtc_api.h 文件参考', `${base}/rtsa/c/agora-rtc-api-8h`],
    // Landing pages that describe an SDK, not one declaration.
    ['RTSA C API 参考', `${base}/rtsa/c/overview`],
    ['Fastboard Web SDK API 参考', `${base}/whiteboard/fastboard/web`],
    [
      'Agora Interactive Whiteboard Java API Reference',
      `${base}/whiteboard/whiteboard-sdk/android/overview`,
    ],
    ['会议 Android SDK Kotlin API 参考', `${base}/meeting/android`],
    // A title that names a different type than the page declares.
    [
      'io.agora.rtc.AgoraService类 参考',
      `${base}/rtc-server-sdk/java/classio-1-1agora-1-1rtc-1-1-agora-local-user`,
    ],
    // Generator section headings.
    ['Parameters', `${base}/rtc/web/interfaces/iagorartcclient#parameters`],
    [
      '成员函数说明',
      `${base}/rtc-server-sdk/java/classio-1-1agora-1-1rtc-1-1-agora-service`,
    ],
  ])('does not treat %s as a symbol', (title, url) => {
    expect(normalizeCnApiSymbol(title, url)).toBeUndefined();
  });
});
