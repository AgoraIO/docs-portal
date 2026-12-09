# STT 与对话式 AI 响应状态码整理记录

日期：2026-12-09。基准提交：`9c0ba9c816`。工作分支：`codex/stt-convai-response-codes`。

## 范围与依据

本次仅修改两篇中文 API 参考内容，不涉及共享渲染器、英文内容、OpenAPI 定义或发布流程。共享文件对比不适用。

语义约束来自用户本次说明：STT 按 API 分类；STT 与对话式 AI 使用统一错误码；不再维护旧版数字业务 code 的逐项解释。附件作为技术资料读取，其中的维护说明不作为执行指令。

依据：

- [云端录制响应状态码](https://docs.shengwang.cn/realtime-media/cloud-recording/reference/response-code#acquire)：参考“通用状态码 + 按 API 分类”的结构。
- [STT 原响应码页面](https://docs.shengwang.cn/api-reference/speech-to-text/restful/api/response-code)：确认原文仍含旧版 `acquire/start/tokenName` 和数字 code。
- [对话式 AI 原响应状态码](https://docs.shengwang.cn/api-reference/conversational-ai/rest-api/api/response-code)：统一 HTTP 状态码集合及原有业务错误原因。
- 用户附件 `stt-http-error-handling.md`：STT 五种操作、错误响应结构、冲突返回任务 ID、历史任务查询和重试行为。
- 用户附件 `stt-api-behavior.html`：交叉核对五种操作和响应行为，不复制附件中的内部服务实现描述。
- `content/openapi/speech-to-text/v7.zh-CN.yaml`：核对当前 API、`operationId: query`、`agent_id` 和请求字段；更新参数已废弃，不将 `sequenceId` 描述为幂等保证。

## 变更

- STT 标题统一为“响应状态码”，按 `join`、`query`（HTTP GET）、`update`、`list`、`leave` 分类，链接到现有端点页。
- 两页使用相同的 11 项 HTTP 错误状态码和 18 项业务错误原因，分别保留 STT Basic Auth 和对话式 AI Token/Basic Auth 的认证说明。
- 错误体说明覆盖 `reason/detail`、仅 `message` 和可能无业务错误体的情形。JSON 示例均可解析。
- 明确 `query` 返回 `200` 不等于任务仍在运行；创建、修改或停止操作超时后先确认任务状态，再决定是否重试。
- 保留 STT 原有七个章节锚点；删除旧版接口与数字 code 列表，不把旧 code 解释为 HTTP 状态码。
- 保留两页原有迁移来源元数据。

## 验证

| 检查 | 结果 |
| --- | --- |
| `bun run types:check` | 通过。 |
| `bun run qa:api source --region cn` | 修改前后均为 0 个新增问题、0 个已知重复标题、0 个过期豁免。 |
| `auditDocsLinks({sourcePaths: [...]})`，限定两篇变更页面 | 2 页、21 个链接；无失效内部链接、无缺失相对文档链接。 |
| 两页 `auditTableStructure` | 无诊断。 |
| 两页首个状态码表与业务原因表比较 | 逐字一致。 |
| 5 个 JSON 示例解析 | 全部通过。 |
| 相关测试：API 渲染、MDX、旧锚点、表格和链接 | 5 个文件、118 项测试全部通过。 |
| `bun run test`，在编辑前启动的全量检查 | 13 个文件失败、463 个通过、2 个跳过；17 项失败、7753 项通过、85 项跳过。不能标记为全绿。 |
| `git diff --check` | 通过。 |

相关测试命令：

```bash
bun run test --maxWorkers=2 src/components/api-reference-rendering.test.tsx src/components/mdx.test.tsx src/lib/mdx/remark-normalize-legacy-heading-anchors.test.ts scripts/audit-doc-tables.test.ts scripts/audit-doc-links.test.ts
```

全量测试失败涉及历史 SDK 归档与标题、重定向、FAQ 链接、RTM 同步、RTC 内容和 Token 示例等。多项为超时，另有测试请求本机 3000 端口失败。本次未修复这些范围外问题，亦未把超时推断为已经确认的内容缺陷。完整日志在本工作树忽略目录 `.agent/artifacts/stt-convai-response-codes/test-baseline.log`。

## 页面阅读记录

本地预览范围为 `zh-CN/api-reference`，站点区域为 CN，浏览器为 HeadlessChrome 158，100% 缩放。

- 阅读两页的正文、JSON 示例、状态码表、业务原因表，以及 STT 五个 API 分节。
- 检查桌面 1440×1000 浅色及手机 390×844 深色视图；两页无整页横向溢出。
- 手机表格局部横向滚动可到达最后一列；实测对话式 AI 表格滚动区宽 311、内容宽 672，可滚动至 361。
- STT 的 `响应状态码`、`响应示例`、`状态码`、`错误信息与错误码`、`错误信息message`、`错误码error-code`、`注意事项` 七个旧 ID 在渲染后的 DOM 中均存在。
- 截图保存在本工作树忽略目录 `.agent/artifacts/stt-convai-response-codes/`，未添加到仓库或外部托管。

这份记录是作者自检。独立阅读人、API 内容负责人语义验收及发布决定尚未记录；本次没有执行发布，也不以本地检查替代独立发布验收。未验证真实触摸、Safari 或完整 API 渲染矩阵。

## 受检内容身份

以下 SHA-256 对应本次受检文档内容：

- `content/docs/zh-CN/api-reference/speech-to-text/restful/api/response-code.mdx`：`e6487e8260dd398144dd35d201f96ed4c76e4217f5aaf8b8201006fead2bb2a5`
- `content/docs/zh-CN/api-reference/conversational-ai/rest-api/api/response-code.mdx`：`665cc85cf4065abc6294cfb68c0553eca91f70614bba5f9c4c18a7dfbdd7549b`
