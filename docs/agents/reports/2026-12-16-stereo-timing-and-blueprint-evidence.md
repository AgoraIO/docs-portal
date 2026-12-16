# Stereo preprocessing timing and Blueprint options

This follow-up to #1678 separates platform API contracts and supplies the optional-value switches needed by Blueprint parameters. Sources were checked on December 16, 2026. These are documentation and source checks, not device capture tests.

## Published timing references

The linked `/4.x/` URL path is a documentation lane, not an exact SDK version. The page snapshots checked on December 16, 2026 identify Android and iOS as **4.7.1**, C++ as **4.7.0**, and Blueprint as **4.5.1**. Android/C++ expose these labels in the publication heading; the iOS method HTML identifies 4.7.1 in both its title and SDK-version element. These published references are not the historical Native 4.6.3 sources examined below.

| Platform and source | Published instruction | Guide change |
| --- | --- | --- |
| [Android 4.7.1 API](https://api-ref.agora.io/en/video-sdk/android/4.x/API/class_irtcengine.html#api_irtcengine_setadvancedaudiooptions) | Call before `joinChannel`, `enableAudio`, and `enableLocalAudio`. | Initialize the engine, then configure preprocessing before those calls. |
| [iOS 4.7.1 API](https://api-ref.agora.io/en/video-sdk/ios/4.x/documentation/agorartckit/agorartcenginekit/setadvancedaudiooptions(_:)) | Call before joining, `enableAudio`, and `enableLocalAudio`. | Same ordering, scoped to the published iOS reference. The DocC JSON contains the explicit note. |
| [C++ 4.7.0 API](https://api-ref.agora.io/en/video-sdk/cpp/4.x/API/class_irtcengine.html#api_irtcengine_setadvancedaudiooptions) | The page currently says **after** `joinChannel`, `enableAudio`, and `enableLocalAudio`. | Retain that C++ contract with a direct source link; do not describe it as a universal Native ordering. |
| [Blueprint 4.5.1 API](https://api-ref.agora.io/en/video-sdk/blueprint/4.x/API/class_irtcengine.html#api_irtcengine_setadvancedaudiooptions) | Call after `JoinChannelWithOptions`, `EnableAudio`, and `EnableLocalAudio`. | Identify the Blueprint node and its published ordering explicitly. |
| Electron and React Native 4.6.2 | The actual npm package declarations say **before** `joinChannel`, `enableAudio`, and `enableLocalAudio`. | Use each wrapper's own contract instead of borrowing a Native version claim. |
| Flutter 6.6.4 | The wrapper documents **before** those calls and accepts named `options:`. | Preserve this existing version-specific instruction and remove the comparison to a presumed Native 4.6.3 exception. |

The different API notes above come from references labeled with different versions; they do not prove opposite lifecycle constraints in the Android/iOS and C++ implementations of one Native binary. The fetched C++ and Blueprint references do not reproduce the reported claim that all three Native references require the same before-join order. The change follows the individually checked sources rather than imposing one order on every platform. The macOS and Unity notes refer to their installed SDK's method documentation instead of asserting an unverified 4.6.3 ordering.

## Platform scope of stereo prerequisites

- Android and iOS parameter references document media volume mode as a constraint. Device capabilities and the active input route also affect stereo operation.
- Electron SDK 4.6.2 supports Windows and macOS. Its stereo note must describe a compatible desktop input device/route, without iOS device requirements or a blanket media-volume-mode requirement.
- The macOS guide does not impose a mobile media-volume-mode requirement without matching desktop evidence.
- Flutter and Unity support multiple host platforms. Their media-volume-mode statement is explicitly limited to Android/iOS; iOS system/device requirements remain mobile-only. React Native's note names Android/iOS as well.
- Preprocessing channel count, hardware capture channels, and encoder channels are different configuration layers. A successful method return is not proof that two distinct input channels were captured and sent.

## Native 4.6.3 version evidence

Repository: the maintained `rte_sdk` checkout. Annotated tag `4.6.3` has tag-object SHA `676738887f4f5a36ad4166683b44839fe5fd1636` and resolves to commit `11e33e7324e7c3b09621f3f446e64005dd7153c7`.

| File in that tag | Relevant lines | Static evidence |
| --- | --- | --- |
| `proj.android/src/main/java/io/agora/rtc2/RtcEngine.java` | 8756–8757 | The old Java comment says after joining and enabling audio. |
| `interface/objc/AgoraRtcEngineKit.h` | 8337–8339 | The old Objective-C comment also says after. |
| `interface/cpp/rtc_engine/IAgoraRtcEngine.h` | 12141–12142 | The C++ comment says after. |
| `src/main/rtc_engine_impl.cpp` | 19484–19503 | The implementation requires initialization and forwards audio options asynchronously to the local user. |
| `src/main/core/audio/audio_stream_manager.cpp` | 1386–1395 | The microphone path forwards the preprocessing channel option to the audio-options manager. |

These versioned comments explain the earlier wording, but they conflict with the currently published Android/iOS API notes. A comment or a successful enqueue does not prove that stereo capture works with a particular order. This PR removes the blanket claim that Native 4.6.3 requires the same post-join order across platforms. It does not certify either timing against a Native 4.6.3 device binary; that compatibility question still requires SDK-owner or device validation.

## Blueprint parameter layouts

Two layouts must be distinguished. The currently published flat API should not be presented as the exact structure used by the official plugin 4.5.1 source tag.

### Flat API and plugin 4.4.0 source

- [Published `FAdvancedAudioOptions` reference](https://api-ref.agora.io/en/video-sdk/blueprint/4.x/API/class_advancedaudiooptions.html).
- [Plugin v4.4.0, fixed commit `8c28032683034517441c2df639b9353e0bbe5ac6`](https://github.com/AgoraIO-Extensions/Agora-Unreal-RTC-SDK/blob/8c28032683034517441c2df639b9353e0bbe5ac6/Agora-Unreal-SDK-CPP/AgoraPlugin/Source/AgoraPlugin/Public/AgoraBlueprintPlugin/AgoraBPuBaseDataTypes.h#L5732).
- Set `audioProcessingChannels = 2` and `audioProcessingChannels_SetValue = true`.
- The flag defaults to `false`; the conversion macro only writes the optional Native value when the flag is enabled.

### Plugin 4.5.1 source

- Official tag `v4.5.1`, fixed commit `803b38168184e6d6b69d412ffeb358c05a9f9ee8`.
- [`FUABT_Opt_int` and `FUABT_AdvancedAudioOptions`](https://github.com/AgoraIO-Extensions/Agora-Unreal-RTC-SDK/blob/803b38168184e6d6b69d412ffeb358c05a9f9ee8/Agora-Unreal-SDK-CPP/AgoraPlugin/Source/AgoraPlugin/Public/AgoraBlueprintPlugin/AgoraBPuDataTypes.h#L213).
- Expand `audioProcessingChannels`; set its `Value = 2` and `SetValue = true`.
- `SetValue` defaults to `false`. `CreateRawOptData()` returns an empty `agora::Optional<int>` when the switch is disabled; `FUABT_AdvancedAudioOptions::CreateRawData()` forwards that optional.
- [`SetAdvancedAudioOptions` is BlueprintCallable](https://github.com/AgoraIO-Extensions/Agora-Unreal-RTC-SDK/blob/803b38168184e6d6b69d412ffeb358c05a9f9ee8/Agora-Unreal-SDK-CPP/AgoraPlugin/Source/AgoraPlugin/Public/AgoraBlueprintPlugin/AgoraBPuRtcEngine.h#L763). The implementation forwards `options.CreateRawData()` to the Native engine. This proves parameter forwarding, not device behavior or a separate plugin-specific capture lifecycle.

The bilingual guide presents both layouts and directs the reader to select the one provided by the installed plugin. The ordering statement cites the published Blueprint method reference; no new runtime guarantee is inferred from the wrapper's forwarding code.

## Validation boundary

Validation covers complete-page production MDX compilation, site type checking, Markdown rendering regressions, link targets and fixed source/parameter checks. Unreal UHT compilation, Native 4.6.3 stereo device capture, and plugin binary lifecycle tests were not performed. Do not use these documentation checks as evidence that a legacy timing discrepancy is resolved at runtime.
