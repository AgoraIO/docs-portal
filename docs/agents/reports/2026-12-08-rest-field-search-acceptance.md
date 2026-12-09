# RESTful API 字段搜索：根因与差分验收

本变更独立于 [#1614](https://github.com/AgoraIO/docs-portal/pull/1614)，从 `ee390a0c506c17a7abad8fe668e5c2885fb5262d` 开始。修复 OpenAPI 字段精确检索与字段定位，不修改指南、SDK 参考内容或 OpenAPI 参数语义。

## 根因证据

| 链路 | 结论与证据 |
| --- | --- |
| 内容源 | 字段已存在：`content/openapi/conversational-ai/rest-api.zh-CN.yaml` 的 `properties.avatar`、`properties.avatar.enable`；`content/openapi/cloud-recording/cloud-recording.zh-CN.yaml` 的两处 `maxIdleTime`。不是内容缺失。 |
| 元数据和平台 | 目标接口已属于对应产品、`restful` 平台和 API 分类。全部平台时 SDK 结果同时出现是正常筛选范围，原问题主要是匹配粒度和排序。 |
| 提取和索引 | 基线 `extractPublishedCnSections` 对 OpenAPI 只返回整页记录。字段只在大段正文中，完整名称/路径没有独立定义记录和定位信息。 |
| 查询与排序 | SDK 方法标题等属性优先于正文匹配，因此 `with_avatar` 等相关名称会压过 REST 参数说明。字段、操作和 SDK 完整声明进入统一精确匹配层；再接普通文本结果，在分页前排除重复的已匹配对象。 |
| 点击和展开 | 原主链接只有接口页面地址。字段目标目录现在由实际 schema view 与响应 Header 行输出；索引读取同份目录并校验实际 ID。定位恢复祖先、分支、响应状态和媒体类型。 |
| 视口定位 | 补充长字段暴露旧居中逻辑：1878px 高的行把字段名滚到视口上方（实测约 -415px）。字段使用共用布局等待控制器和实测页头偏移，保留公开字段 URL。 |
| 部署 | 旧索引缺少新 distinct/filter 属性时，单 API 与全部分类的 multi-search 均定向回退；真实 Meilisearch 和构建后服务验证搜索仍可用。未切换生产索引。 |

没有按 `avatar`、`maxIdleTime`、查询词或目标页面写特判。操作名来自维护的 operationId、HTTP 方法/路径及静态 URI 末段；模板参数不作为操作名。示例 JSON 不作为字段定义。数组、复用 schema、联合分支、非默认请求/响应媒体、响应状态和 Header 有回归覆盖。

固定回放曾发现三条真实降排：开始/获取资源操作被其他接口的 `resourceid` 说明引用挤后。补齐由真实路径推导的操作名键后，`start`、`acquire` 均进入定义层；原回退已在最终同集回放消除。

## 固定集合与口径

修改前固定 **84 条**：原 50 条逐项保持不变，另加 28 条 REST 代表性查询和 6 条用户报告字段查询。24 条来自已有历史真实关键词和点击观察，2 条为历史标题/导航场景，其余 52 条明确为代表性样本，6 条来自本次用户报告；没有声称重新抽取线上分析数据。

- 集合 SHA-256：`718a8268bffcbf12a7eeb7ea9f993ae8a7bcc22c981f1c93223e67f5ed51e03d`。
- 原 50 条原文件摘要：`c64919c35bbb7253843120eb20407f9eea44bc9b44a07c85f44200b55ad88aeb`。
- 使用真正 UI 的跨页合并和卡片算法；不是章节序号或分组数。完整字段路径要求主点击链接对应同页、同请求体路径和实际字段 anchor，折叠次章节不能替代错误主链接。
- `start` 触及服务的 500 页窗口，明确标为有界；不声明窗口外召回或排序无回退。
- 泛搜样本的目录前缀表示该 REST 文档域内的相关文档，不等同于验证某个唯一最佳答案。其余按冻结文档/字段目标验收。

[完整 85 行逐目标 CSV](2026-12-08-rest-field-query-diff.csv) 包括 84 条输入及 `maxIdleTime` 的两个目标：查询/筛选、预期相关文档、字段与所属页面排名、主链接、分类约束、链接/锚点有效性、相关性依据和窗口限制。字段基线的“目标未命中”表示没有字段定位主链接；所属接口页面可能已命中，CSV 单列记录页面排名。

## 版本与环境

实现检查点为 `0e1b47bf8d2aa7ee7e9b52e23b18127e50e00bf2`；最终应用源码与该检查点逐字节一致。之后的验收工具收紧了冷文档和页头测量判定；两轮由无效 DOM 等待谓词误判而产生的额外状态改动已撤回。提交 `0e3d52a01` 的 Git 树与 `991aedea6` 相同；之后仅补充本验收报告和 CSV。

| 层 | 基线 | 候选证据 |
| --- | --- | --- |
| 内容 | `ee390a0c5` | 同一内容；未改动 docs/OpenAPI 源 |
| 运行时 | Node 26.13.0 / Bun 1.4.4 | 相同 |
| 引擎 | Meilisearch 1.12.8 | 相同独立临时索引 |
| 查询/渲染实现 | `ee390a0c5` | `0e1b47bf8`；最终应用文件一致 |
| 验收工具 | 同一 UI 合并/卡片算法 | 冷文档、非零真实页头和唯一字段 ID 均为硬断言 |
| 索引 revision | `ee390a0c506c17a7abad8fe668e5c2885fb5262d` | `0e1b47bf8d2aa7ee7e9b52e23b18127e50e00bf2` |
| 索引 checksum | `6bdad5d6abd090d3ec11c32cf6010f55fa873319029d14398526c896182f54ef` | `104619445a9ae77cc860ada006f2f31801c08a224f4d5d7479882c3c319592d9` |

临时 UID、完整源快照摘要与导出回执位于原始验收文件；没有提升为生产 alias。所有原始 wire 页、索引回执、字体摘要、浏览器报告和截图均保留在忽略目录 `.agent/artifacts/rest-fields-20261208/`，不提交截图或原始数据。

基线来自新建干净工作树 `rest-fields-baseline`，提交 `ee390a0c506c17a7abad8fe668e5c2885fb5262d`，独立端口 3025。先前本地端口 3021 被其他服务占用，该轮 before 结果已弃用。最终基线不是另一 PR 的服务快照。

基线与候选均使用 Node 26.13.0、Bun 1.4.4、Meilisearch 1.12.8 和同一内容版本。正确运行时重建的基线记录与旧导出逐字节相同：101217 条、6510 页，文件摘要 `4550fc8df9c37a74671186feffaa6b72a4f7e6be39438dbf86205a8fa2a21328`。候选仍为 6510 页，103523 条记录，增加 2306 个实际字段定义；没有新增或编造指南。

候选内容记录摘要 `aaccefbd4d25012983b0c326ff5a05048b59f81d6edf25cdda1f692be6def4a0`；重建字段滚动实现后再次导出，记录摘要保持完全相同。索引版本与应用版本分别记录，不用应用 SHA 代替实际索引回执。

## 验证结果及边界

固定集合的 82 个正向文档/字段目标（另有 3 条负向约束，合计 85 行）没有新增目标丢失或降排。基线 23696 个、候选 24582 个已返回主链接/折叠链接经过静态 HTML 和 ID 存在性检查，共 48278 次，均有效。该检查验证路由及锚点，不替代字段可见性或内容语义审阅。

| 字段/查询 | 基线实际卡片 | 候选目标卡片 |
| --- | --- | --- |
| `avatar`，对话式 AI / API / 全平台 | 接口第 15 张（API 章节第 20），仅整页 | 字段定义第 1 张 |
| `avatar`，RESTful | 整页第 1 张，无字段定位 | 字段第 1 张 |
| `properties.avatar.enable` | 整页第 1 张，无字段定位 | 字段第 1 张 |
| `maxIdleTime`，云录制 RESTful | acquire 第 1、start 第 2，仅整页 | 对应字段保持第 1、第 2 |
| 完整 start/acquire 字段路径 | 整页可命中，无字段定位 | 各自字段第 1 张 |
| `start`，全产品 / 云录制 | 1121 / 19 | 1 / 1 |
| `acquire`，全产品 / RESTful 云录制 | 34 / 1 | 1 / 1 |

构建后的 Node 搜索服务重放同一 84 条，与测试入口的目标排名及分类约束完全一致。旧 schema 的单 API、全部分类与弹窗 API 预览仍返回成功；旧 schema 不被误报为具备字段定位能力。

字段浏览器检查通过：中文 24 个状态、英文 20 个状态（桌面 1440×900、手机 CSS 视口 390×844；首次直达与刷新）。首次直达均确认新的文档 loader：中文 12 次、英文 10 次；测量基准要求真实可见且非零的页头。CN 独有 analytics 字段在英文明确记为 N/A，长 LLM 字段在两区均覆盖。

实际中文搜索页面经由构建后的 Node 服务检索：7 个字段目标 × 2 个视口，**14/14** 鼠标卡片点击、随后刷新和返回均通过。主链接带正确字段 ID，名称及说明起点在页头下方，返回保留原查询和目标卡片。验收脚本使用可序列化的布尔等待状态；此前返回 DOM 节点的无效等待回放未计入结果。

本地截图已人工查看桌面 `avatar` 和手机 `enable` 的落点。字体为与前后检查摘要一致的固定字节；这些是浏览器 CSS 视口模拟，不是实机触摸认证。

原 50 条在基线已有 14 条目标未命中和两条 #1594 约束失败，候选保持相同。这包括控制台、会议指南标识符、RTM RN、服务端导航等 #1614 范围，以及既有代表性/历史目标缺口；不能据此称 84 条全部通过。该 PR 的 34 条新增 REST/字段样本均找到目标。

仓库全量测试仍有与干净主分支完全相同的 8 个失败：3 个对话式 AI 历史档案预期、API 页面标题、PR285 内容占位回归、RTM 小程序首页链接、SDK 目录内容，以及搜索工作流夹具超时。逐项比较失败身份，没有新增单元测试失败；不把该全量命令标绿。

CN 完整构建和 `all` 门禁被基线同样存在的历史 Java 页面缺失预渲染 HTML 阻断：

`/zh-CN/api-reference/local-server-recording/java/legacy/classio-1-1agora-1-1recording-1-1common-1-1-common`

保留 `INCOMPLETE`，未开启 SPA 空壳回退、修改质量基线或省略该页面。共享文件比较通过；双区 `test:api-quality` 已通过（应用检查点为 61 文件、908 项），Global 全量 API 浏览器检查为 **443 页 / 3416 个状态 PASS**。CN 完整门禁仍为 INCOMPLETE；局部通过不等于 CN 全站通过。

这是草稿 PR 的实现验收，不是发布决定。独立代码审查和真实浏览器检查已经执行；API 负责人语义签字、独立人工 14 场景、真实触摸及 Safari 未验收，不虚报为通过。

## 本地、预览与线上

本地证据来自隔离索引、真实搜索 API/构建后服务、实际结果卡片和 Chrome。字体使用记录摘要一致的固定字节，通过 CDP 提供；不把它当作生产 CDN/CORS 验证。

线上只读复现：`avatar` 的创建接口是 API 返回的第 20 个章节、页面第 15 张卡片，仍是整页链接；两个完整字段路径/`maxIdleTime` 的主链接也没有字段 anchor。生产健康响应只有 `status:ok`，搜索响应 `indexRevision:null`，无法核对线上代码或索引版本。线上不作为受控 before；本 PR 未部署或切换线上索引。

没有已验证的 PR 预览证据。部署后需用同一构建导出并切换索引，再复跑该集合和字段浏览器门禁，才可声明线上已修复。先发布包含字段锚点的站点，索引需与其字段目录匹配；旧索引兼容不代表旧页面能消费新字段链接。

可复跑入口（使用本地隔离 Meilisearch 密钥，不是生产密钥）：

```sh
bun run search:export:cn --out .agent/artifacts/search/records.json
bun scripts/search/replay-cn-query-set.ts \
  --records .agent/artifacts/search/records.json \
  --fixture scripts/search/fixtures/cn-rest-fields-20261208.json \
  --label local_review --out .agent/artifacts/search/replay.json
bun run qa:api:fields --region cn
bun run qa:api:fields --region global
bun run qa:api:shared --against /path/to/companion-checkout
```

回放器要求配置本地 `MEILI_HOST`、`MEILI_VERIFY_API_KEY`，并记录真实临时索引回执。前后工作树分别执行；构建与依赖生成测试须串行，避免 Fumadocs 生成集合互相覆盖。

无回退结论仅适用于冻结目标、明确筛选/约束、已遍历窗口和记录的浏览器状态，不扩展到所有可能查询或未核对的线上版本。
