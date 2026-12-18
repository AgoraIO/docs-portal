# 云端录制首批文档修订

复核基线为 `027f4e779b83ba265d6fdef0dd6362e83b43e367`。依据是 [首批反馈与修订范围](https://rcnxnwjad4la.feishu.cn/docx/VZRHd91npo4496xmg00ciOuSneg)（修订版 68）中云端录制的 9 项记录，以及该基线上的功能指南和 API 定义。

| 反馈 ID | 处理结果 | 依据信息 |
| --- | --- | --- |
| CLOUD-116 | Go 示例的 `calcSignatureV1` 和 `verify` 注释改为 HMAC/SHA1，并指明 `Agora-Signature` 请求头。 | [Webhook 指南](../../../content/docs/en/realtime-media/cloud-recording/build/handle-events/receive-notifications.mdx)的请求头表、Go 实现使用的 `crypto/sha1`，以及[中文验签步骤](../../../content/docs/zh-CN/realtime-media/cloud-recording/build/monitor-events/enable-ncs.mdx)。 |
| CLOUD-004 | 英文快速开始的 `stop` URL 与 `curl --request POST` 在同一行，后续参数用续行符连接。 | [英文 REST 快速开始](../../../content/docs/en/realtime-media/cloud-recording/rest-quickstart.mdx)中的 `stop` 示例。 |
| CLOUD-022 | v1 单流不转码示例的 `stop` 请求体改用 `async_stop: false`，说明同步响应、20 秒上传超时和异步响应。请求路径保留 `mode/individual`。 | [v1 单流不转码指南](../../../content/docs/en/realtime-media/cloud-recording/v1/individual-nontranscoding.mdx)和[英文 OpenAPI](../../../content/openapi/cloud-recording/cloud-recording.en.yaml)的 `stop-request.clientRequest.async_stop`。 |
| CLOUD-142 | 在共享计费页限定 RTC 人分钟公式的适用范围，并链接到按录制实例时长和视频集合分辨率计费的云录制定价说明。 | [共享计费政策](../../../content/docs/en/introduction/billing/billing-policies.md)和[云端录制定价](../../../content/docs/en/realtime-media/cloud-recording/reference/pricing.mdx)的「Service minutes」「Video category」。 |
| CLOUD-003 | 将英文快速开始的 `acquire`、`start`、`query`、`stop` 的占位符说明移到正文。三个 POST 请求体为严格 JSON，GET 请求无请求体。开始录制样例使用已列出的 Amazon S3 `vendor: 1`、`region: 0`，并指引读者填写实际配置。 | [英文 REST 快速开始](../../../content/docs/en/realtime-media/cloud-recording/rest-quickstart.mdx)、[英文 OpenAPI](../../../content/openapi/cloud-recording/cloud-recording.en.yaml)的 `storageConfig` 和[存储厂商及区域表](../../../content/docs/en/realtime-media/cloud-recording/reference/region-vendor.mdx)。 |
| CLOUD-033 | 增加同项目 RTC 发流前置和 RTC Web 快速开始入口，要求由第二个客户端确认能看到和听到发布者。 | [中文 REST 快速开始](../../../content/docs/zh-CN/realtime-media/cloud-recording/get-started/quick-start/restful-api.mdx)的「模拟音视频互动场景」和[英文 RTC 快速开始](../../../content/docs/en/realtime-media/rtc/get-started-sdk.mdx)的 Web 步骤。 |
| CLOUD-042 | 音频订阅表改为 `recordingConfig.streamTypes`，值 `0` 表示只订阅音频。 | [订阅指南](../../../content/docs/en/realtime-media/cloud-recording/build/customize-the-recording/subscription.mdx)的注意事项、[英文 OpenAPI](../../../content/openapi/cloud-recording/cloud-recording.en.yaml)和[中文订阅示例](../../../content/docs/zh-CN/realtime-media/cloud-recording/reference/api-reference.mdx)。 |
| CLOUD-110 | Go 示例解码 `cname`、字符串 `uid`、`sid` 和 `sequence`。使用 `productId: 3` 的 `recorder_started` 事件测试，在终端显示解码结果并返回 JSON 确认。 | [Webhook 指南](../../../content/docs/en/realtime-media/cloud-recording/build/handle-events/receive-notifications.mdx)的 Cloud Recording 产品编号、payload 字段、事件 40 定义及 JSON 响应要求。 |
| FAQREC006 | 英文停止录制 FAQ 分别说明直播频道无主播、通信频道无用户两种空闲条件，保留 30 秒默认值、`maxIdleTime` 配置和主动调用 `stop`，并链接到当前端点。 | [停止录制 FAQ](../../../content/docs/en/api-reference/faq/integration/stop_cloud_recording.mdx)原先仅写「no user」。[#1604](https://github.com/AgoraIO/docs-portal/pull/1604) 已更新英文 OpenAPI 的 `recordingConfig.maxIdleTime`，该提交未更新 FAQ。首批清单的「无发流用户」按 12 月 8 日合入的定义细化。 |

## 验证

- `bun install --frozen-lockfile` 安装成功，锁文件无差异。
- 基线 `bun run types:check` 通过。`bun run test` 在修改前已报告 7 个测试文件共 23 项失败。为避免后续文档变更混入基线结果，停止了仍在运行的基线测试（退出码 130）。
- 改后 `bun run types:check` 通过。`bun run test --maxWorkers=2 src/lib/cloud-recording-audit-regressions.test.ts` 的 5 项测试全部通过。改后全量 `bun run test --maxWorkers=2` 已启动，提交时仍在运行。
- 使用 Global Fumadocs MDX 配置编译 6 个变更页面。抽取并渲染了 4 个 REST curl，运行 `bash -n`，用本地替身捕获参数。确认 4 个方法和路径、3 个 POST 请求体的严格 JSON，以及 `query` 无请求体。解析了 v1 `stop` JSON 并与 OpenAPI 核对 `async_stop`。
- 抽取 Go 示例和文档中的合成事件，用 Go 1.26.0 实际运行 JSON 解码和处理器测试。核对 `productId: 3`、事件 40、字符串 UID、频道名、录制 ID 和非零序号。用独立计算的 HMAC/SHA1 签名校验请求，确认错误签名和篡改请求返回 401，合法签名的无效 JSON 返回 400。
- 用仓库链接审计器比对 6 个变更页面。新增及更新的 4 个链接均通过静态检查。前后各报告 40 处相同的既有锚点问题，分布于 Webhook 指南（29）、v1 单流不转码指南（10）和 REST 快速开始（1）。
- `git diff --check` 通过。

验证使用本地合成事件和请求替身。未连接真实 Agora 项目，也未运行 RTC SDK 发流、第三方存储上传、通知投递、控制台健康检查或计费结算。

## 全量测试最终记录

基线观察到 7 个失败文件、23 个失败用例后中断；改后全量运行未取得任何终态汇总。这些是部分运行期间观测到的失败数量，不是完整套件总数。全量检查未完成，不能视为通过，也不据此宣称排除了全部回归。跨产品和 AI 的长测在已出现失败后由执行者停止；其他产品的全量日志同样没有完整汇总。

已知失败涉及现行 main 的中文 OpenAPI、搜索、文档内容等区域。改动中涉及的专项验证与类型检查结果见上文。PR 保持草稿，由内容与 SDK 负责人结合真实环境验证后评审。
