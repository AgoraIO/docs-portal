# 首批跨产品鉴权修订记录

来源：[中英文文档差异处理计划](https://rcnxnwjad4la.feishu.cn/docx/VZRHd91npo4496xmg00ciOuSneg)，revision 68，附件《首批差异范围-2026-12-01校准版》。

基线：`027f4e779b83ba265d6fdef0dd6362e83b43e367`。

## FAQTOKSHARED001

已删除中英文 9 页的 178 条 App Certificate 值输出语句。只删除向 stdout/日志传入证书变量的语句；证书读取、Token 构建、App ID 输出及缺少环境变量时的状态提示保持原样。环境变量名称属于提示文字，不是证书值。

| 页面 | 删除条数 |
| --- | ---: |
| `content/docs/en/api-reference/faq/integration/rtc_rtm_token.mdx` | 7 |
| `content/docs/en/api-reference/faq/integration/token_cohost.mdx` | 1 |
| `content/docs/en/realtime-media/cloud-recording/build/set-up-authentication/authentication-workflow.mdx` | 12 |
| `content/docs/en/realtime-media/on-premise-recording/build/set-up-authentication/authentication-workflow.mdx` | 12 |
| `content/docs/en/realtime-media/rtc/build/authenticate-users/deploy-token-server.mdx` | 12 |
| `content/docs/zh-CN/realtime-media/local-server-recording/build/recording-preparation/generate-token.mdx` | 7 |
| `content/docs/zh-CN/realtime-media/rtc/build/setup-and-access/token-authentication.mdx` | 119 |
| `content/docs/zh-CN/reference/faq/integration/rtc_rtm_token.mdx` | 7 |
| `content/docs/zh-CN/reference/faq/integration/token_cohost.mdx` | 1 |

## 检查记录

- 逐页与基线比较：修改结果严格等于从原文件删除命中的 178 行，无其他示例逻辑变更。
- 全部 `content/docs/**/*.md{,x}` 重新扫描：`std::cout`、`fmt.Println`、`System.out.printf`、`console.log`、`echo`、`print` 向输出传入 `appCertificate` / `app_certificate` / `$appCertificate` 的语句为 0。
- 缺少环境变量状态提示在每个受影响文件中的数量与基线一致。
- 受影响 9 页 MDX 语法检查与基线逐项比较（忽略删除导致的行号移动）：0 项新增。已有 12 项缩进 JSX 提示保留在 2 个英文 Token 指南中；本次未改变这些结构。
- 基线与修订后 `bun run types:check` 均退出 0。
- 基线 `bun run test` 与修订后 `bun run test --maxWorkers=2` 已启动。两者均已出现仓库原有失败（包括中文 OpenAPI 集成）；本记录提交时全量运行尚未收尾，不能据此宣称测试通过。最终计数需由 PR 验证结果补充。

没有使用真实凭据，没有调用 Token 服务或实际 SDK；本条验收采用清单允许的静态检查，不声称完成各语言 SDK 端到端运行验证。其余 6 项共用规则待确认事项不在本 PR 范围。

## 全量测试最终记录

基线观察到 22 个失败文件、61 个失败用例；改后观察到 3 个失败文件、6 个失败用例。这些是部分运行期间观测到的失败数量，不是完整套件总数。全量检查未完成，不能视为通过，也不据此宣称排除了全部回归。跨产品和 AI 的长测在已出现失败后由执行者停止；其他产品的全量日志同样没有完整汇总。

已知失败涉及现行 main 的中文 OpenAPI、搜索、文档内容等区域。改动中涉及的专项验证与类型检查结果见上文。PR 保持草稿，由内容与 SDK 负责人结合真实环境验证后评审。
