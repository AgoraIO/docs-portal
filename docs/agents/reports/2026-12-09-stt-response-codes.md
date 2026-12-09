# STT 响应状态码整理记录

日期：2026-12-09。基准提交：`9c0ba9c816`。工作分支：`codex/stt-convai-response-codes`。

## 范围与依据

本次仅修改中文 STT 响应状态码页面及本检查记录。对话式 AI 页面保持与基准提交一致。未修改共享渲染器、英文内容或 OpenAPI 定义，共享文件对比不适用。

依据：

- 用户提供的[网关状态码说明](https://confluence.agoralab.co/pages/viewpage.action?pageId=2073002572)，版本 5：用户明确要求以本次贴出的完整正文为准。用于网关认证、权限、路由、限流、内部异常及上游通信错误的说明；未访问内部日志或执行正文中的排障操作。
- [云端录制响应状态码](https://docs.shengwang.cn/realtime-media/cloud-recording/reference/response-code#acquire)：参考“通用状态码 + 按 API 分类”的结构。
- [STT 原响应码页面](https://docs.shengwang.cn/api-reference/speech-to-text/restful/api/response-code)：原文仍描述旧版 `acquire/start/tokenName` 和数字 code。
- [对话式 AI 原响应状态码](https://docs.shengwang.cn/api-reference/conversational-ai/rest-api/api/response-code)：参考 HTTP 状态码和业务错误原因，不修改该页面。
- 用户附件 `stt-http-error-handling.md`、`stt-api-behavior.html`：STT 五种操作、业务错误体、冲突任务 ID、历史任务查询和重试行为；附件仅作为技术资料。
- `content/openapi/speech-to-text/v7.zh-CN.yaml`：核对当前 API、`operationId: query`、`agent_id` 和请求字段。未将已废弃的 `sequenceId` 描述为幂等保证。

## 最终变更

- 按 `join`、`query`（HTTP GET）、`update`、`list`、`leave` 分类；业务错误原因表放在所有 API 分节之后。
- 保留用户指定的简短导语；移除“注意事项”整节。保留其余六个历史章节锚点和原有迁移来源元数据。
- 通用表覆盖 11 项 HTTP 错误状态码。补充 App ID 与认证凭据归属、认证方式、资源权限与 IP 限制、路由和区域错误、限流响应头、网关内部异常及上游通信失败。
- `400` 的 `Auth Information incomplete, please contact agora support` 单独解释为网关内部鉴权配置异常，需要联系技术支持；不归入客户端参数修正场景。
- 认证示例采用网关的 `Unauthorized` 文案，增加路由 `404` 与业务 `TaskNotFound` 两个示例。相同 HTTP 状态码需要结合 `message` 或 `reason/detail` 区分来源。
- 同步调整 Query、Update、Leave 的 `404` 建议：先排除请求地址或区域错误，确认业务任务不存在后才结束本地跟踪或将任务视为停止。
- 保留业务侧 `409`、`422` 和 18 项 `reason`，以及创建、更新、停止任务结果不明确时先查询的建议。

本次网关资料用于补充 STT 对外错误解释。内部团队分流、Kibana 查询、插件源码、其他产品的认证链路及日志专用状态码未加入用户页面。

## 本次验证

| 检查 | 结果 |
| --- | --- |
| `bun run types:check` | 通过。 |
| `bun run qa:api source --region cn` | PASS；0 个新增问题、0 个已知重复标题、0 个过期豁免。 |
| STT 链接审计 | 1 页、9 个链接；无失效内部链接或缺失相对文档。 |
| STT `auditTableStructure` | 无诊断。 |
| 5 个 JSON 示例解析 | 全部通过。 |
| 对话式 AI 页面与基准提交比较 | 与 `9c0ba9c816` 逐字一致。 |
| 导语及章节范围 | 导语与指定截图一致，“注意事项”未恢复。 |
| API/MDX 渲染、旧锚点、表格及链接测试 | 5 个文件、118 项通过。 |
| `git diff --check` | 通过。 |

相关测试命令：

```bash
bun run test --maxWorkers=2 src/components/api-reference-rendering.test.tsx src/components/mdx.test.tsx src/lib/mdx/remark-normalize-legacy-heading-anchors.test.ts scripts/audit-doc-tables.test.ts scripts/audit-doc-links.test.ts
```

前次全量 `bun run test` 为 13 个文件失败、463 个通过、2 个跳过；17 项失败、7753 项通过、85 项跳过。本次未重复全量测试，不将其标记为通过。失败涉及历史归档、重定向、FAQ、RTC/RTM 内容、超时及本机 3000 端口请求等，未在此 PR 扩大修复范围。完整旧日志为忽略目录中的 `test-baseline.log`；本次结果为 `types-gateway.log`、`test-gateway.log`、`gateway-checks.json` 和 `source-gateway/source.json`。

## 页面阅读与验收记录

本次通过本地 CN 预览读取新增的响应示例和通用状态码表。浏览器为 HeadlessChrome 158，100% 缩放。

- 桌面 1440×1000 浅色及手机 390×844 深色视图均无整页横向溢出。
- 手机表格可局部滚动至最后一列：滚动区宽 311，内容宽 672，`scrollLeft` 为 361。
- 渲染后页面含两个不同来源的 `404` 示例、7 张表格，以及 `响应状态码`、`响应示例`、`状态码`、`错误信息与错误码`、`错误信息message`、`错误码error-code` 六个历史锚点；不含“注意事项”。
- 本次截图为忽略目录下的 `gateway-desktop.png`、`gateway-phone-dark.png`，均已目视检查；未提交或外部托管。

所有本地 QA 产物位于 `.agent/artifacts/stt-convai-response-codes/`。这份记录是作者自检；API 内容负责人语义验收、独立阅读人和发布决定尚未记录。未验证真实触摸、Safari 或完整 API 渲染矩阵，本地检查不替代发布验收。

## 受检内容身份

以下 SHA-256 对应本次受检文档内容：

- `content/docs/zh-CN/api-reference/speech-to-text/restful/api/response-code.mdx`：`381164064f678258d9967c6c55d970d7f32365357c7f1fbf8d40fdbd77d19a3b`
