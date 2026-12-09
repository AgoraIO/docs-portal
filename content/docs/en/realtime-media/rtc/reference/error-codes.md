---
title: 'SDK error codes'
searchErrorCodeSign: magnitude
description: 'List common Video Calling SDK error codes, their causes, and suggested resolutions.'
---

When interacting with the Agora API, the RTC SDK may return an error code. Receiving an error code indicates that the SDK has encountered an unrecoverable error that requires intervention from your app.

This page provides descriptions for common error codes, their causes, and suggested solutions. For error codes without predefined solutions, [contact technical support](https://agora-ticket.agora.io/).

For Web SDK integrations, error delivery differs from native SDK behavior.

The error codes listed in this section apply to Agora RTC v4.x SDK on the following platforms:

- Native platforms: Android, iOS, macOS, Windows
- Third-party frameworks based on native platforms: Electron, Unity, React Native, Flutter

During SDK operation, error codes may be returned in the following ways:

- For Web SDK integrations:
  - Asynchronous methods return a Promise, and the SDK throws the corresponding error when the Promise is rejected.
  - Synchronous method failures throw an error directly.
  - Some network-related errors may also be thrown during internal SDK operation.
- For native SDK integrations:
  - In the return value of a failed method call
  - Through the `onError` callback

:::note
- When the SDK returns an error code, it may return a negative number. This negative number corresponds to the positive integer in the error code. For example, `-2` corresponds to `2`.
- The API names in this article are based on the C++ API. API names for other platforms may differ. Refer to the API documentation for the corresponding platform.
:::

## Common error codes

| Error code | Description |
| :---: | --- |
| `1` | General error with no clearly categorized cause. Call the method again. |
| `2` | An invalid parameter was set in the method. For example, the channel name contains illegal characters. Reset the parameters. |
| `3` | The SDK is not ready yet. Common reasons include failed `RtcEngine` initialization, calling methods before joining a channel, calling `rate` or `complain` before leaving a channel, audio module disabled, or incomplete assembly. |
| `4` | The current `RtcEngine` state does not support this operation. For example, an incorrect encryption mode was set or an external encryption library failed to load. |
| `5` | The method call is rejected. Common reasons include failed `RtcEngine` initialization, empty channel name, or duplicated channel name in multi-channel scenarios. |
| `6` | The buffer size is not large enough to hold the returned data. |
| `7` | The method is called before `RtcEngine` is initialized. |
| `8` | The current state is invalid. Check SDK callback logs to identify the exact reason. |
| `9` | There is no permission to operate. Check whether the app has permission to use audio or video devices. |
| `10` | Method call timed out. |
| `17` | Joining a channel is rejected. Common reasons include already being in the channel or trying to join before ending an echo test. |
| `18` | Failed to leave the channel. Common reasons include calling leave twice or calling leave before joining. |
| `19` | The resource is occupied and cannot be reused. |
| `20` | The SDK abandons the request, possibly due to too many requests. |
| `21` | Specific firewall settings on Windows cause `RtcEngine` initialization to fail and then crash. |
| `22` | The SDK failed to allocate resources, possibly because the app or system has exhausted them. |
| `101` | Invalid App ID. Rejoin the channel with a valid App ID. |
| `102` | Invalid channel name. |
| `103` | Cannot get server resources for the current region. Try a different region when initializing `RtcEngine`. |
| `109` | The current token has expired and is no longer valid. Generate a new token on the server and call `renewToken`. |
| `110` | Token is invalid. Common reasons include App Certificate enabled without token auth, or token UID mismatch. |
| `111` | The network connection is interrupted for more than 4 seconds after the SDK established a connection with the server. |
| `112` | Network connection lost. The SDK could not reconnect to the server within 10 seconds. |
| `119` | User failed to switch roles. Try to rejoin the channel. |
| `120` | Decryption failed. The user may have used the wrong password when joining the channel. |
| `121` | Invalid user ID. |
| `123` | The user has been banned by the server. |
| `134` | Invalid user account, possibly because invalid parameters are set. |

:::info
`109` and `110` are deprecated as standalone signals. The SDK now reports equivalent token issues through `onConnectionStateChanged`.
:::

## Audio-related error codes

| Error code | Description |
| :---: | --- |
| `1005` | An unspecified audio device error occurred. Check if the audio device is occupied by another application or re-enter the channel. |
| `1008` | Failed to initialize the playback device. |
| `1009` | Failed to start the playback device. |
| `1010` | Failed to stop the playback device. |
| `1011` | Failed to initialize the recording device. |
| `1012` | Failed to start the recording device. |
| `1013` | Failed to stop the recording device. |

## Data stream-related error codes

| Error code | Description |
| :---: | --- |
| `113` | The user was not in the channel when `sendStreamMessage` was called. |
| `114` | The data sent with `sendStreamMessage` exceeded 1024 bytes. |
| `115` | The sending frequency of `sendStreamMessage` exceeded the limit of 6 KB/s. |
| `116` | Too many data streams were created. The limit is 5. |
| `117` | Data stream send timeout. |

## Other error codes

| Error code | Description |
| :---: | --- |
| `130` | The SDK does not support pushing encrypted streams to a CDN. |
| `1001` | Failed to load the media engine. |
| `1501` | There is no permission to use the camera. Check camera permissions. |
