# 内容审核产品全部文档迁移复核

## 结论

继计费页排查后，重新展开内容审核全部旧文档、共享片段并逐项复核，新增确认两处：

1. **视频审核 Web SDK 要求漏同步**：旧源 #2017 已将“特殊版本”改为“支持视频审核能力的 RTC Web SDK 版本”，新站仍保留旧限制。本次恢复已合入旧源的说明，保留 4.19.0 及以上的版本表。
2. **最佳实践“数据类型限制”小标题缺失**：限制正文仍在，但独立小节及其目录/锚点丢失。本次恢复原 H3；不将其描述为整段限制正文丢失。

本轮未确认其他整页、完整操作步骤、参数行、完整代码块或图片引用丢失。此前已补的八模型标题及四处 mode 解释继续保留。计费二维码额外系数的争议仍是独立待确认项。

## 固定来源与范围

- 新站检查起点：PR #1750 的 `5690ec5d0b29826de8466582bdb9e25e5d715749`；本报告包含在该分支上继续完成的修复。
- 旧源：`AgoraIO/shengwang-doc-source@f328f578ea06233d096a79431d2bd956821b65f1`，开始本轮时通过 GitHub API 确认的 master。
- 与已用于 12-02 复核的已发布旧源 `b9aa4166a265ad2693ced2ce36ea4a7d5e21e826`（0.0.546）相比，相关产品文档、四份视频共享片段及四份登录/项目/Token 共享片段无差异。
- 旧导航 8 种入口（文档指引、产品概述、计费、开通、配置、视频、音频、最佳实践）对应新站 7 页；指引和概述已合并，并非漏掉一整页。
- 共 9 份旧产品 MDX、8 份被引用的共享 MDX：登录/创建项目/App ID/临时 Token 各一份，视频正文与 FAQ 的 Native/Web 版本各一份。额外读取两个平台侧栏和平台元数据校对入口。
- 视频按 Android/iOS/Web 分别展开；其他共用正文逐页核对，形成 10 组静态比较（含 landing 和 product-overview 分别对同一新概览页）。[逐组清单](./2026-12-18-moderation-product-parity.csv)。自动 missing/changed 是人工审阅候选，不是确定缺陷数量。

## 逐页结果

| 新站页面 | 重点核对 | 结果 |
| --- | --- | --- |
| 概览 | 旧 landing 链接及描述、三段技术链路、架构图、五类场景、五项优势、五步接入路径、透传入口 | 两个旧页面合并为一个；导语存在改写，具体操作和能力仍在。架构图、两张表及对应内容保留。 |
| 快速开始 | 共享登录/项目/App ID/Token 全展开；控制台开通、测试期、邮箱限制、模型/名单、问题反馈；六张图片 | 先前 #1559 漏步骤修复已于 12-02 合并。临时 Token 五步、24 小时/生产服务端要求、007/AccessToken2、音视频计费配置及六图均在。标题层级合并和图片 alt 改写不算丢图。 |
| 配置说明 | 音/视频透传字段、JSON、回调要求、三步配置顺序 | 32 个规范化单元全部匹配；1 个 JSON 代码块保留。 |
| 最佳实践 | extraInfo、对象类型限制、回调检查、音频复核三步/两图、故障排查 | 恢复“数据类型限制”小节。其余差异为菜单 `>` 转义；#2144 有意删除的验签检查项不恢复。1 个 JSON 块、2 图保留。 |
| 音频审核 API | 五个接口、全部参数表、默认值/范围、有效期/QPS/订阅限制、错误码、鉴权、回调、单流/合流示例 | 18 个代码块全部保留；三处变化分别是两份 start curl 补 Token、两份 JSON 示例 dataId 脱敏，无代码块删除。12 张表、源表的所有行名和 57 个行内字段标识在浏览器正文/代码中均存在。resourceExpiredHour 和 clientRequest 的详细说明移到表外，未丢失。 |
| 视频审核 Android | SDK ≥ 4.2.3、AccessToken2、三步操作、模块类型/间隔/extraInfo、服务端要求、FAQ | 1 个 Java 块及流程图保留；代码仅注释中云市场名改为内容审核。业务服务器要求虽在前提段简写，仍在同平台 info 中，未全页丢失。 |
| 视频审核 iOS | SDK ≥ 4.2.3、AccessToken2、三步操作、模块类型/间隔/extraInfo、服务端要求、FAQ | 1 个 Swift 块及流程图保留；与 Android 相同的正文重组。 |
| 视频审核 Web | SDK 支持范围、4.19.0、AccessToken2、play 前提、interval/extraInfo 限制、三步操作及 FAQ | 修复遗留的“特殊版本”限制；1 个 JavaScript 块、2 行属性表、流程图保留，示例与旧源一致。 |
| 计费说明 | 套餐、语言和模型枚举、拓展能力、三个示例及关联费用 | 四张表和完整枚举保留；需求三八项标题修复仍在；公式争议见前次报告，不改价格。 |

## 新发现的来源证据

- [旧源 #2017](https://github.com/AgoraIO/shengwang-doc-source/pull/2017) 的合入提交 [01aa8d823f](https://github.com/AgoraIO/shengwang-doc-source/commit/01aa8d823fb1bf06105972af5b7a34356aed9211) 在 `docs/shared/marketplace/video-moderation-2.mdx` 明确删除“特殊版本”并换为支持视频审核能力的 RTC Web SDK；新站首次编写提交 `f8d3ce1bd` 仍沿用更旧句子。来源链证明这是漏同步，不能归因于 #2106：#2106 只更新开通服务前提，没有改这句。
- [最佳实践固定旧源](https://github.com/AgoraIO/shengwang-doc-source/blob/f328f578ea06233d096a79431d2bd956821b65f1/docs/content-moderation/integrate-extensions/best-practices.mdx) 在 JSON 示例后单列 `### 数据类型限制`；新站把正文并入 extraInfo 小节。本次恢复该标题和其自动目录/锚点。

## 差异判定和验证

- 使用仓库 `auditSingleDocContentFidelity`，递归展开共享文件并按三个视频平台投影；逐项人工审阅 missing/changed/unsupported。旧审计器不认识 DocsImage/OverviewActions、Token 共享片段动态属性、表格移出等情况另作核对，不把自动计数直接当结论。
- 图片逐项按引用路径对应：概览 1、开通 6、最佳实践 2、音频 1、视频各平台 1；静态块数、图片引用路径与实际页面 DOM 交叉检查。
- 浏览器遍历七个页面，视频切换 Android/iOS/Web；核对字段/参数表行名、SDK 版本和 Token 限制、图片及代码节点。此项验证实际呈现，不等于运行生产审核 API 或校验商务收费。
- Web SDK 回归断言在修复前 1 失败/5 通过，失败内容正是旧的“特殊版本”；修复后三套相关测试合计 **19 项通过**。
- `bun run types:check`、`bunx biome check src/lib/content-moderation-pr2106-sync.test.ts`、`git diff --check` 通过。
- 本轮两处内容修订后未重复运行全套测试；同一 PR 前轮完整套件的 22 项失败及基线复核情况仍在 PR 描述中保留。本地展开源、逐单元比较和 DOM 记录位于忽略目录 `.agent/artifacts/moderation-product-audit/`。
