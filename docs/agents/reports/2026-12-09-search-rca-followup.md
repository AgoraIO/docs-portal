# 搜索 RCA：C# 指南分类与 100 条查询复测（2026-12-09）

本轮继续修复原固定集合中的 `1594-mixed-csharp`。既有 Windows 指南已包含作者明确的 C++ / C# 标签页和 `rtc-ls-implementation-csharp` 公开锚点；此前导出器给 C# 分支保留 Windows 却没有 C# 标签，选择 C# 时无法召回对应指南。这是分类遗漏，不是缺少指南。

## 通用修复与证据

根据真实 Tab 归属保留 Windows，并清理相反 SDK 标签后补所属 SDK：C++ 分支为 Windows + C++ 全平台，C# 分支为 Windows + C#。仍限定 RTC Windows 指南的已标识 SDK Tab，不按查询或页面特判，不给共享父章节一概加 C#。

修改点 `src/lib/search/cn-guide-platforms.mjs`；维护源 `content/docs/zh-CN/realtime-media/rtc/build/advanced-channel/ls-quick-start.mdx` 中存在真实 C# 标签页、代码及稳定锚点。两个有标题/无标题分支回归先失败（2 项），修复后连同独立平台审计 3 文件 34 项通过。独立 Standards / Spec 审查均没有剩余确认阻断。

本轮内容、标题、路径、正文均未改（维护内容 Git tree `ecd90b1b1b4cd384ac780a16f21eee0a92222f01` 与 before 相同）。重导出 101223 条记录；29 个真实 C# 分支记录补齐平台，3291 条记录的 availablePlatforms 聚合相应增加 C#。其它字段未变化；不是新增 3291 篇文档。

## 本次新采集差分

原 50 条和上一轮新固定的跨产品 50 条均重新通过真实 API 回放。集合保持不变，没有改期望、删除失败用例或拿旧结果冒充新运行。

| 集合 | 正向目标命中 before → after | 目标降排 | 已返回 URL 丢失 |
| --- | --- | --- | --- |
| 原 50（47 正向 + 3 负向） | 44/47 → 45/47 | 0 | 0 |
| 新增跨产品 50 | 50/50 → 50/50 | 0 | 0 |

只有 `1594-mixed-csharp` 的目标排名改变：未命中 → 第 3 张卡片，主链接为 `/realtime-media/rtc/build/advanced-channel/ls-quick-start/windows#rtc-ls-implementation-csharp`。其余 99 条目标排名和命中不变。统计不是章节序号或结果总数；使用实际 UI 合并/卡片算法。主点击和折叠章节分别保留原始页。

[100 条逐项 CSV](2026-12-09-search-rca-followup-100.csv) 包含查询/筛选、冻结目标、主链接与排名、返回分类、原始约束、索引 revision、URL 丢失检查及链接检查次数。合计 28448 次返回主/折叠链接的路由、正文和 ID 存在性检查，没有新增缺页或不存在的 ID；存在性不等于唯一锚点或全部内容的人工相关性评分。

新增 50 是维护内容/目录代表性样本，文件 `scripts/search/fixtures/cn-cross-product-20261209.json`，SHA-256 `064d66977462f92d441ebaf5b92bb2dfa6a5c6d8dc4cd1a7037652f5a1af7c11`，非新抽取线上日志。原 50 仍使用 `scripts/search/fixtures/cn-rca-queries-20261208.json`。覆盖边界与主报告相同：40 主产品/内容域，不代表每篇内容或所有平台逐条查询；外部站点/Global 未计入。

## 版本与交互

本轮应用/元数据提交为 `8322beb01c8354fc6395d60f6c6bdee78a59434b`；before/after 查询实现相同，隔离索引分别使用旧 RCA 最终导出和本轮新导出，因果比较只改变本轮元数据。

| 项目 | before | after |
| --- | --- | --- |
| 索引 revision | `417e85652606c0e598ac44a2a785482545983f2a` | `8322beb01c8354fc6395d60f6c6bdee78a59434b` |
| 索引 checksum | `e71ecbf155677772932fa92474b152b85bffdb52d3ab067a2b09eb74c40aa1ce` | `a0db6f155ef028d17dc4771106612ecebb5c15387c5384e174add0c9a81d7efa` |
| 记录 SHA-256 | `b9facce5de0c28cc1ea0c52ae2fc44d52b5e6785e5c6e80175217a17587a22f4` | `39ec36be46ef3c180f6d076fc58d5806d7ace70e924291ea779954eceb05485a` |
| 引擎 | Meilisearch 1.12.8 | 同版本、隔离临时索引 |
| 运行时 | Node 26.13.0 / Bun 1.4.4 | 相同 |

实际 index 元记录、revision/checksum/count 均核对；未提升生产 alias。原始ee390基线 → RCA 修复的完整差分仍见 [12/08 报告](2026-12-08-search-rca-regression.md)。本报告的 44→45 是既有 RCA 修复后的本轮增量，不是把原 33/47 基线偷换为 44/47。

本地真实浏览器在桌面 1440×900 和手机 CSS 视口 390×844 均点击第 3 张结果，正确打开 C# 标签页；锚点分别约 y=155/134，均在实测页头下方。刷新要求新 loader，字段所属标签和代码可见；返回后保留 csharp 筛选和目标卡片。两组点击/刷新/返回均通过。页面 renderer 为既有未修改的 RCA 构建检查点 d10a89c8b，API 和索引为本轮提交；仅元数据变化不冒充重新构建 renderer。

`bun run types:check` 通过。全量测试仍是相同 8 项既有失败（7785 项通过、92 跳过），没有新增失败身份；不把全量命令标绿。构建、渲染和字段的新变化在独立 REST PR #1621 完成，本轮不把那一分支的 14 条缺失当作 RCA 尚未修复。

## 保留的原始告警

- `keyword-10` 冻结历史路径 `/api-reference/cloud-recording/restful/landing-page` 已不存在。现行维护导航直接链接 `/api-reference/api-ref/cloud-recording/*` 操作及云录制指南；没有编造旧页面让原 matcher 变绿。
- `keyword-30` 的冻结历史水晶球目标在现行正文中缺少 RTC 词及足够直接相关性证据。仍记未命中，没有强塞关键词或别名。
- 两条 #1594 原始负向/文字约束继续保留四个 C# 告警。维护的 C# Windows 枚举把 CAPTURE_INBACKGROUND 写为“6：预留”；MediaProjection 参数的现行 C# 文档存在但没有本方法只适用 Android 的明确限制。原谓词将 Windows 中的 C# 声明也一概当作原生 C++ 污染；不能靠隐藏真实 C# 声明或修改 API 语义抹掉告警。原生 C++ 限制/隔离验证保持独立，告警未冒充通过。

这仍不是 50/50 或发布验收通过。无新增目标降排结论只覆盖冻结目标、指定筛选及返回窗口。正式站未核对代码/索引 revision，预览不作为本地 after；未部署生产。原始 wire、版本回执、record delta、浏览器报告和截图位于两工作树忽略目录，不提交截图或凭证。
