# STT 响应状态码整理记录

日期：2026-12-09。基准提交：`9c0ba9c816`。工作分支：`codex/stt-convai-response-codes`。

## 范围与依据

本次仅修改中文 STT 响应状态码页面及本检查记录。对话式 AI 页面仅作为参考，不作修改。不涉及共享渲染器、英文内容、OpenAPI 定义或发布流程。共享文件对比不适用。

语义约束来自用户本次说明：只改 STT，按 API 分类并参考对话式 AI 的统一错误码；不再维护旧版数字业务 code 的逐项解释。附件作为技术资料读取，其中的维护说明不作为执行指令。

依据：

- 用户提供的[网关状态码说明](https://confluence.agoralab.co/pages/viewpage.action?pageId=2073002572)，版本 5：本次仅采用其中 `499` 的含义及可见范围，即客户端主动断开连接、Nginx 私有码、仅在网关日志中记录。

- [云端录制响应状态码](https://docs.shengwang.cn/realtime-media/cloud-recording/reference/response-code#acquire)：参考“通用状态码 + 按 API 分类”的结构。
- [STT 原响应码页面](https://docs.shengwang.cn/api-reference/speech-to-text/restful/api/response-code)：确认原文仍含旧版 `acquire/start/tokenName` 和数字 code。
- [对话式 AI 原响应状态码](https://docs.shengwang.cn/api-reference/conversational-ai/rest-api/api/response-code)：统一 HTTP 状态码集合及原有业务错误原因。
- 用户附件 `stt-http-error-handling.md`：STT 五种操作、错误响应结构、冲突返回任务 ID、历史任务查询和重试行为。
- 用户附件 `stt-api-behavior.html`：交叉核对五种操作和响应行为，不复制附件中的内部服务实现描述。
- `content/openapi/speech-to-text/v7.zh-CN.yaml`：核对当前 API、`operationId: query`、`agent_id` 和请求字段；更新参数已废弃，不将 `sequenceId` 描述为幂等保证。

## 变更

- STT 标题统一为“响应状态码”，按 `join`、`query`（HTTP GET）、`update`、`list`、`leave` 分类，链接到现有端点页。
- STT 补充 11 项 HTTP 错误状态码、18 项业务错误原因及 Basic Auth 认证说明；参考对话式 AI 原页面及 STT 附件资料。
- 错误体说明覆盖 `reason/detail`、仅 `message` 和可能无业务错误体的情形。JSON 示例均可解析。
- 明确 `query` 返回 `200` 不等于任务仍在运行；创建、修改或停止操作超时后先确认任务状态，再决定是否重试。
- 保留 STT 其余六个历史章节锚点；删除旧版接口与数字 code 列表，不把旧 code 解释为 HTTP 状态码。
- 保留 STT 原有迁移来源元数据。
- 删除“注意事项”标题及其五条内容，页面以业务错误原因表结束。
- 根据用户截图，将导语精简为“本文介绍你在调用实时转录翻译 RESTful API 过程中可能会收到的错误码及其含义。”，删除原开头两段。
- 将业务错误原因表移到所有 API 分节之后，标题合并为二级“业务错误原因（reason）”；保留旧“错误信息与错误码”和“错误码error-code”锚点。

- 在通用状态码表后补充一段 `499` 日志说明，明确客户端不会收到该响应状态码。

## 验证

| 检查 | 结果 |
| --- | --- |
| `bun run types:check` | 本次收窄范围后重新运行通过。 |
| `bun run qa:api source --region cn` | 本次重新运行通过：0 个新增问题、0 个已知重复标题、0 个过期豁免。 |
| STT 链接审计 | 499 补充后重新检查：1 页、11 个链接；无失效内部链接或缺失相对文档。 |
| STT `auditTableStructure`、3 个 JSON 示例解析 | 本次重新检查通过，无表格诊断；3 个 JSON 示例均可解析。 |
| 对话式 AI 页面与基准提交比较 | 撤回改动，内容与 `9c0ba9c816` 完全一致。 |
| 相关测试：API 渲染、MDX、旧锚点、表格和链接 | 前次收窄范围后：5 个文件、118 项通过。本次章节调整后：旧锚点回归测试 1 个文件、14 项通过；类型、源码、链接及表格检查重新通过。 |
| 前次 `bun run test`，在编辑前启动的全量检查 | 13 个文件失败、463 个通过、2 个跳过；17 项失败、7753 项通过、85 项跳过。不能标记为全绿。 |
| 导语与用户截图比较 | 文案完全一致。 |
| 删除注意事项 | 标题和五条内容全部删除；其余正文与前一提交逐字一致。 |
| `499` 补充范围 | 除新增的一段普通正文外，STT 页面与补充前逐字一致，状态码表、示例和 API 分节均未变。 |
| `git diff --check` | 通过。 |

`499` 本次仅补充普通正文，未重复运行类型检查、源码门禁或渲染测试；重新核对正文差异和链接，以上其他检查保留为此前记录。未重新生成浏览器截图。

相关测试命令：

```bash
bun run test --maxWorkers=2 src/components/api-reference-rendering.test.tsx src/components/mdx.test.tsx src/lib/mdx/remark-normalize-legacy-heading-anchors.test.ts scripts/audit-doc-tables.test.ts scripts/audit-doc-links.test.ts
```

全量测试失败涉及历史 SDK 归档与标题、重定向、FAQ 链接、RTM 同步、RTC 内容和 Token 示例等。多项为超时，另有测试请求本机 3000 端口失败。本次未修复这些范围外问题，亦未把超时推断为已经确认的内容缺陷。完整日志在本工作树忽略目录 `.agent/artifacts/stt-convai-response-codes/test-baseline.log`。

## 页面阅读记录

本地预览范围为 `zh-CN/api-reference`，站点区域为 CN，浏览器为 HeadlessChrome 158，100% 缩放。

- 阅读 STT 正文、JSON 示例、状态码表、业务原因表及五个 API 分节。此前调整业务错误原因章节的顺序及标题；后续按截图精简导语并删除注意事项，所有表格和 JSON 示例内容均未改变；这两次文字删减未重新生成浏览器截图。
- 前次检查 STT 桌面 1440×1000 浅色及手机 390×844 深色视图，无整页横向溢出。后续章节调整已在本地页面复核：业务错误原因位于 Leave 分节之后，两个旧锚点仍存在；新截图为忽略目录下的 `reason-after-apis.png`。
- 前次渲染检查已确认 `响应状态码`、`响应示例`、`状态码`、`错误信息与错误码`、`错误信息message`、`错误码error-code` 六个旧 ID；`注意事项` 随整节内容按要求移除。
- 截图保存在本工作树忽略目录 `.agent/artifacts/stt-convai-response-codes/`，未添加到仓库或外部托管。

这份记录是作者自检。独立阅读人、API 内容负责人语义验收及发布决定尚未记录；本次没有执行发布，也不以本地检查替代独立发布验收。未验证真实触摸、Safari 或完整 API 渲染矩阵。

## 受检内容身份

以下 SHA-256 对应本次受检文档内容：

- `content/docs/zh-CN/api-reference/speech-to-text/restful/api/response-code.mdx`：`eb311cc7056fdbbe5ec30ead5120e1c6d2087083a2bc2fd7bf35e118e73cb474`
