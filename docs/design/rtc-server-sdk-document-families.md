# RTC server SDK document families - 2026-12-07

This follow-up is Chinese-only. English content and the English branch are unchanged. Pages without an existing sidebar/platform control retain their original layout.

## Legacy baseline

The former public domain now redirects to the new site, so live legacy interaction was checked against archive deployment **0.0.546**. The separately inspected local source snapshot is **847cc38783**; it is not asserted to be that deployment commit. `ApiPlatformSelectorV2.handleChange` replaces the platform segment of the current document ID and looks for that ID. If absent, it uses the target platform landing page. It has no cross-generator class-name mapping and does not retain method hashes.

From the Python AudioEncodedFrameSender document, actual legacy clicks produced:

| Choice | Legacy target | New target |
| --- | --- | --- |
| Go | rtc-server-sdk/go/go-api/overview | Go AudioEncodedFrameSender class |
| Java | rtc-server-sdk/java/overview | Java AgoraAudioEncodedFrameSender class |
| C++ | rtc-server-sdk/cpp/overview | C++ IAudioEncodedFrameSender class |

Legacy Cloud Recording Go structures also opens the Java overview. The user explicitly permitted improvements beyond legacy behavior, so existing new-site structure/category shortcuts are preserved.

Legacy starting pages: [RTC Python](https://doc-archive.shengwang.cn/archive/0.0.546/api-ref/rtc-server-sdk/python/python-api/audioencodedframesender) and [Cloud Recording Go structures](https://doc-archive.shengwang.cn/archive/0.0.546/api-ref/cloud-recording/go/go-api/struct). Local raw evidence: legacy-rtc-server-python-to-{go,java,cpp}.json and legacy-cloud-go-to-java.json under ignored artifacts.

## Explicit document families

`content/api-correspondence/page-groups.zh-cn.json` pins **15 families / 60 documents** to their actual URLs, independent SDK versions, compiler fingerprints, source files and type declarations. It covers every current standalone Go/Python class or module document, with the inspected C++/Java peers. These are document navigation relationships, not approvals of method signatures, overloads, return contracts or lifecycle equivalence. Links open the destination document without copying a source method fragment.

The implementation does not strip I/Agora prefixes or use title similarity at runtime. Factories, RTMP local users, default observer implementations and native-handle wrappers remain separate.

| Family | C++ / Java / Python / Go declarations |
| --- | --- |
| agoraservice | agora::base::IAgoraService类 参考 / io.agora.rtc.AgoraService类 参考 / AgoraService 类 / agoraservice 包 |
| audioencodedframesender | agora::rtc::IAudioEncodedFrameSender类 参考 / io.agora.rtc.AgoraAudioEncodedFrameSender类 参考 / AudioEncodedFrameSender 类 / AudioEncodedFrameSender 类 |
| audiopcmdatasender | agora::rtc::IAudioPcmDataSender类 参考 / io.agora.rtc.AgoraAudioPcmDataSender类 参考 / AudioPcmDataSender 类 / AudioPcmDataSender 类 |
| audioframeobserver | IAudioFrameObserver类 参考 / io.agora.rtc.IAudioFrameObserver接口 参考 / IAudioFrameObserver 类 / AudioFrameObserver 类 |
| localaudiotrack | agora::rtc::ILocalAudioTrack类 参考 / io.agora.rtc.AgoraLocalAudioTrack类 参考 / LocalAudioTrack 类 / LocalAudioTrack 类 |
| localuser | agora::rtc::ILocalUser类 参考 / io.agora.rtc.AgoraLocalUser类 参考 / LocalUser 类 / LocalUser 类 |
| localuserobserver | agora::rtc::ILocalUserObserver类 参考 / io.agora.rtc.ILocalUserObserver接口 参考 / LocalUserObserver 类 / LocalUserObserver 类 |
| localvideotrack | agora::rtc::ILocalVideoTrack类 参考 / io.agora.rtc.AgoraLocalVideoTrack类 参考 / LocalVideoTrack 类 / LocalVideoTrack 类 |
| medianodefactory | agora::rtc::IMediaNodeFactory类 参考 / io.agora.rtc.AgoraMediaNodeFactory类 参考 / MediaNodeFactory 类 / MediaNodeFactory 类 |
| rtcconnection | agora::rtc::IRtcConnection类 参考 / io.agora.rtc.AgoraRtcConn类 参考 / RTCConnection 类 / RtcConnection 类 |
| rtcconnectionobserver | agora::rtc::IRtcConnectionObserver类 参考 / io.agora.rtc.IRtcConnObserver接口 参考 / IRTCConnectionObserver 类 / RtcConnectionObserver 类 |
| videoencodedframeobserver | IVideoEncodedFrameObserver类 参考 / io.agora.rtc.IVideoEncodedFrameObserver接口 参考 / IVideoEncodedFrameObserver 类 / VideoEncodedFrameObserver 类 |
| videoencodedimagesender | agora::rtc::IVideoEncodedImageSender类 参考 / io.agora.rtc.AgoraVideoEncodedImageSender类 参考 / VideoEncodedImageSender 类 / VideoEncodedImageSender 类 |
| videoframeobserver | IVideoFrameObserver类 参考 / io.agora.rtc.IVideoFrameObserver接口 参考 / IVideoFrameObserver 类 / VideoFrameObserver 类 |
| videoframesender | agora::rtc::IVideoFrameSender类 参考 / io.agora.rtc.AgoraVideoFrameSender类 参考 / VideoFrameSender 类 / VideoFrameSender 类 |

The generator requires each registered document to be published, in the same product, unique within its catalog/family, and identical to its pinned version, fingerprint, source path and declaration. Duplicate, removed, stale or cross-product records fail generation. Only 60 server-index records gain a documentGroup field; every original page field remains unchanged.

Explicit families precede structural document matching. An unregistered class does not acquire a relationship from a similar name. Current publication/version validation still applies, and production method approvals remain zero.

## Verification

- Complete generator: **342.0 seconds**, 4,495 page records; member data remains 885 pages / 2,077 members / 3,520 unconfirmed candidates / zero approved production relations.
- All 15 family fixtures failed before the implementation. The final selection passes **652 tests across 26 files**, including all language directions, actual generated-index/server wiring, stale fingerprints/versions, removed pages, duplicate/cross-product records, preserved prior destinations and detection of omitted standalone Go/Python documents.
- Real Chrome loops Python -> Java -> C++ -> Go -> Python for every family: **60 transitions passed**, checking actual rendered content paths, headings, menu closure and cleared stale hashes.
- All-product current-publication audit: 4,495 sources / 62,775 choices, with **33,155 document destinations / 29,620 catalog fallbacks** and zero invalid targets. This adds 158 direct destinations while preserving existing ones.
- Typecheck, lint, generated-index Biome and diff checks pass. Lint retains 82 warnings / 11 informational diagnostics. No second independent generation-check or new full-suite pass is claimed; historical baseline failures and release acceptance remain separately tracked.
- Logs, raw data and screenshots stay under ignored .agent/artifacts/api-sidebar-design/server-page-groups-*. QA images are not committed or uploaded.
