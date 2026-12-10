# 首批对话式 AI 修订记录

来源：[中英文文档差异处理计划](https://rcnxnwjad4la.feishu.cn/docx/VZRHd91npo4496xmg00ciOuSneg)，revision 68，附件《首批差异范围-2026-12-01校准版》。

基线：`027f4e779b83ba265d6fdef0dd6362e83b43e367`。本次仅处理 3 项已有依据的问题，保留免费额度、leave 终态与签名凭据的待确认边界。

| ID | 修订与直接依据 |
| --- | --- |
| AIFAMILY-MEDIA-005 | `en/ai/build/build-server-client.mdx` 与 `en/ai/platform/build/build-server-client.mdx` 的 TypeScript/Python 示例直接接收 `session.start()` 返回的 ID 字符串，并将该值写入 `agentId` 响应字段。依据为现行 `en/ai/build/start-stop-agent.mdx` 同语言的返回值用法，及清单中的 SDK 返回类型复核。 |
| AIFAMILY-EVENT-009 | `en/ai/build/handle-runtime-events/webhooks.mdx` 示例改为 `productId: 17`，保留 `eventType: 101`。依据为现行 `en/ai/reference/event-types.mdx` 公共事件结构和 JSON。 |
| AIFAMILY-MEDIA-016 | `en/ai/build/start-stop-agent.mdx` 使用修订后的英文 SVG。仅将 `msg7` 的 End conversation 目标从 SDRTN 改为 Business server，并居中文字；RTC 加入、交互、离开及其余 10 条消息不变。依据为本页业务服务器调用 stop 的流程、后续 POST 的发起方和清单对原图的核验。 |

## 图资产

- 原图：`https://assets-docs.agora.io/images/conversational-ai/ai-agent-tech.svg`。
- 新图：`https://assets-docs.agora.io/images/conversational-ai/ai-agent-tech-business-stop-20261210.svg`。
- 使用仓库上传脚本上传到新的对象键，未覆盖原图。重新下载 CDN 内容并与本地修改文件字节比较一致。
- 原图 SHA-256：`d53b4cbf7f7006086611cfbc0a89084ddb9407bc8262d251fd2b8b961354448a`。
- 新图 SHA-256：`9414cd2c8c5577f4b15d8456c18c9cf1aa77b2f5ef7281d84cb8d476f563ef60`。

## 检查记录

- 从两份教程提取修订后的 TypeScript 语句，使用返回字符串的 session 替身执行：两份 `agentId` 响应字段均保持完整字符串。
- 从两份教程提取 Python 语句，AST 解析并用字符串返回替身执行：两份响应均为预期 `agentId` 与 `agentUid`。
- Webhook 示例按严格 JSON 解析，确认 `productId=17`、`eventType=101`。
- 对 SVG 逐条消息比较：只有 `msg7` 修改；目标 `part2`，线段终点 `x2=243.6733`，其余消息字节结构一致。`rsvg-convert` 渲染后人工查看，结束对话箭头指向 Business server，离开 RTC 箭头仍指向 SDRTN。PNG 保存在 ignored `.agent/artifacts/`，未提交。
- 4 个受影响 MDX 页面语法扫描均为 0 项。整个 `en/ai` 目录扫描另外报告未修改的 `platform/get-started/quickstart.mdx` 原有 8 项缩进 Tabs 提示；与本次修改无关。
- 基线与修订后 `bun run types:check` 均退出 0。
- 基线与修订后 `bun run test --maxWorkers=2` 已启动。两者均已出现仓库原有失败（包括中文 OpenAPI 集成）；本记录提交时全量运行尚未收尾，不能据此宣称测试通过。最终计数需由 PR 验证结果补充。

上述替身验证只核验教程对返回值的处理；未启动真实智能体、未对生产 Webhook 发请求、未运行完整客户端应用。

## 全量测试最终记录

基线观察到 3 个失败文件、5 个失败用例；改后观察到 4 个失败文件、7 个失败用例。这些是部分运行期间观测到的失败数量，不是完整套件总数。全量检查未完成，不能视为通过，也不据此宣称排除了全部回归。跨产品和 AI 的长测在已出现失败后由执行者停止；其他产品的全量日志同样没有完整汇总。

已知失败涉及现行 main 的中文 OpenAPI、搜索、文档内容等区域。改动中涉及的专项验证与类型检查结果见上文。PR 保持草稿，由内容与 SDK 负责人结合真实环境验证后评审。
