# 静态文档与搜索服务

文档页面和 API service 使用同一套 TanStack Start 源码，分别构建和发布。文档站由 CDN/静态托管提供页面，同域的 `/api/*` 由独立 Node 服务处理。中文搜索页与快捷搜索都请求 `GET /api/search`；浏览器不需要 Meilisearch 地址或密钥。AI 暂不启用。

本仓库提供构建、运行和索引更新能力。容器、Kubernetes、网关、密钥注入及发布流水线配置由其他项目维护。

## 构建与运行

```sh
# 静态站，输出 dist/client；不发布服务端函数
VITE_DOCS_REGION=cn bun run build:static

# 独立 Node 服务，输出 .output；不依赖预先生成的静态文档产物
VITE_DOCS_REGION=cn bun run build:service

# 运行整个 .output 产物，环境变量由运行平台注入
HOST=0.0.0.0 PORT=3000 bun run start:service
```

两种构建不会互相覆盖：服务构建预留 `dist/service` 为构建目录，Nitro 的最终可运行产物是整个 `.output`。服务入口收录同一份搜索、健康检查与认证 API 路由，不打包文档 UI/MDX，不进行页面预渲染。网关只需将 `/api/*` 转发给服务；页面流量继续走静态站。运行产物本身只需要 Node，也可以直接执行 `node .output/server/index.mjs`。`vite preview` 用于预览，不是生产服务命令。

运行服务需要以下私有环境变量，构建静态站不需要这些变量：

| 变量 | 用途 |
| --- | --- |
| `MEILI_HOST` | 服务可访问的 Meilisearch URL |
| `MEILI_INDEX_UID` | 稳定的中文索引名，例如 `docs_portal_cn` |
| `MEILI_SEARCH_API_KEY` | 只允许查询上述正式索引的搜索密钥 |

本地开发可把这些变量放入忽略的 `.env.local`，使用 `VITE_DOCS_REGION=cn bun --env-file=.env.local run dev`。生产平台在启动时注入变量。不要使用 `VITE_MEILI_*`、管理员密钥或写入密钥配置浏览器。

## API 合约

`GET /api/search?q=Token&product=rtc&platform=web&type=docs&page=1`

参数为 `q`、`product`、`platform`、`type`、`page` 和快捷搜索使用的 `tab`。关键词最多 500 个字符，页码为 1–500；`type` 为 `all`、`docs`、`api` 或 `faq`，兼容旧 `openapi` 类型链接。旧链接的 `version` 参数不产生过滤，API 最新版本由[发布配置](search-sdk-publication.md)控制。API 只接受规定参数，始终附加中文、公开、已发布条件，不接受 Meilisearch 原始过滤表达式。

响应使用 `CnSearchPageResponse`：`groups` 按文档聚合章节，`totalHits` 统计去重后的章节，`totalPages`、`page` 与 `facets` 用于分页及筛选。非空查询的 `all` 概览分别查询文档、API、FAQ 各五个章节；单类型每页二十个章节。分页发生在文档聚合之前，因此每页文档数量可以少于二十。响应不缓存；请求会在 10 秒后超时。参数错误返回 400，缺少服务配置返回 503，上游失败返回 502，均不暴露上游错误或凭据。

MCP 等调用方可显式传入可选参数 `pageSize`（整数 1–20），例如 `GET /api/search?q=Token&platform=web&type=all&page=1&pageSize=5`。此时按**文档分组**分页，每组仅返回最相关的一个章节：该示例的 `groups` 最多五组，`totalHits` 统计分组数，`totalPages` 按该大小计算，并返回 `pageSize` 和 `paginationUnit: "groups"`。后续请求保持筛选条件和 `pageSize`，递增 `page`；不通过裁剪已有章节页实现分页。`all` 在所有类别中统一排序，不再按类别分别查询，且不返回 `familyTotalHits`。不传 `pageSize` 的网站请求保持现有章节分页及分类候选窗口不变。分组计数受索引 `maxTotalHits: 10000` 和 API 最多 500 页的既有上限约束。

中文 API Reference 按声明原文区分标识符的大小写。综合搜索对驼峰名称、下划线标识符和带调用或选择器标点的完整名称应用同一规则。普通单词保留综合搜索原有排序。完整名称匹配的声明先于其他文本结果，文档分组和分页都沿用这个顺序。例如，字段和枚举只在首字母大小写上有区别时，每页 1 条和每页 20 条都会优先返回输入的拼写。中文索引在 `prepare` 时生成可筛选的 `apiMemberSpelling`。旧索引继续使用原有排序，切换到新索引后生效。

分组分页要求 Meilisearch 支持查询级 `distinct`（已按 1.12.8 接口实现），且索引包含新版 `canonicalPageGroupKey`、`platformPageGroupKey` 字段与筛选设置。索引准备阶段生成与响应分组身份一致的键：未筛选平台时按 canonical 文档合并；筛选平台或导航语言时保留实际平台页面；产品、文档类型、版本仍区分分组。请先用新代码对完整快照执行 `prepare`，连接临时索引验收分组翻页，再 `promote` 并发布 API，最后发布默认传 `pageSize=5` 的 MCP。旧索引没有这些键，不能只重启 API 或先发布 MCP；API 对上游错误仍返回 502。回滚 MCP 到不传该参数的版本后，才回滚 API/索引。

未选择平台时查询所有平台，选择后只查询该平台。索引准备阶段为文档入口、标题路径、正文及发布元数据相同的章节生成稳定 `distinctKey`，由 Meilisearch 在计数和分页前去重；同名但正文不同的章节分别保留。同一文档仍可命中多个不同章节，所以这不保证每批返回二十篇不同文档。

中文 API Reference 的平台筛选按 SDK 发布目录标注。RTM Android 对应 `android`，RTM 客户端的 C++ API、指南和适用的 FAQ 对应 `client-cpp`，指南链接仍使用发布路由中的 `/cpp`，服务端 SDK 继续使用 `java` 和 `cpp`，也接受旧链接里的 `server-java` 和 `server-cpp`。RTC C# Windows 同时匹配 `csharp` 和 `windows`。RTC React SDK 对应 `react`，其单独发布的配套 Web SDK 对应 `web`。修改这些标注时，从对应版本重新导出并准备中文索引，使用对应站点和 API 验收后切换索引。

平台文档的默认值仍来自同次静态构建的 `body.platformTabs.defaultPlatform`，保留 `defaultPlatform`、`isDefaultPlatform` 字段用于发布校验，不再用默认平台缩小搜索范围。结果按 canonical 文档聚合，卡片入口和章节链接保留实际命中平台；跨页加载使用相同的章节身份去重。

搜索带空格的英文名称时，优先保留与原词完整匹配的指南标题。若按照连写的名字识别 API，触发分类提前的成员应是用户看到的第一条。结果卡保留命中章节。默认平台上仅在正文提到该版本的章节不能替换直接命中的发版标题。

组合查询要求所有查询词参与匹配，避免无匹配时悄悄丢弃末尾的 API 名称。`headingPath` 与正文共同参与检索，支持“版本号＋功能/API”；索引与查询共用版本规范化规则。查询词仅为版本号时，带 `v` 和不带 `v` 的写法匹配同一个已发布版本，发版标题优先，后面保留正文明确提到该完整版本的指南、API 和 FAQ。筛选和分页都在同一结果集内执行。发布历史中的版本由真实标题层级保留在章节祖先路径中，不与 API 文档快照的 `version` 字段混用。

`GET /api/health` 返回 `{ "status": "ok" }`，用于进程存活检查，不表示 Meilisearch 可用。未配置或不可用的搜索服务会在搜索界面显示错误和重试入口。

带负号的整数按完整值检索。完整负数外的一对英文双引号可省略。当前产品、平台和文档类型中有匹配的定义时，结果展示这些定义。没有匹配定义时，搜索读取相同范围内正文对该带符号值的引用。摘要高亮原文中的完整值。代码块中的数字不参与这一回退。

## 索引发布合约

索引更新作为独立发布任务执行，不放在服务启动或用户请求中。Job 使用额外的 `MEILI_WRITE_API_KEY`，与服务搜索密钥分开；它需要 `indexes.create`、`indexes.get`、`indexes.swap`、`settings.update`、`documents.add`、`documents.get`、`stats.get`、`tasks.get` 权限，并覆盖正式索引及其 `__` 临时索引。无需给 API 服务写入权限。

Meilisearch 将 `indexSwap` 视为全局任务。在本地验证的 1.12.8 中，限定索引的写入密钥无法读取此任务，会返回 404。此时为 Job 额外注入 `MEILI_TASK_API_KEY`，只赋予 `tasks.get`、`indexes: ["*"]`；命令仅在查询任务时使用它。这样写入密钥仍可限定索引范围。参见 [Meilisearch 的索引交换规范](https://specs.meilisearch.dev/specifications/text/0191-swap-indexes-api.html)。

```sh
# 1. 构建同一次提交的 CN 静态站，再从其生成产物导出
VITE_DOCS_REGION=cn bun run build:static
bun run search:export:cn

# 2. 准备新索引，原正式索引继续提供服务
bun run search:prepare:cn --revision="$RELEASE_SHA"

# 3. 外部流水线发布对应的静态站，并完成检查
# 4. 发布成功后激活同一提交的索引
bun run search:promote:cn --revision="$RELEASE_SHA"
```

`search:export:cn` 默认读取对应构建的 `dist/client`：`__static/docs-routes.json`、`docs-search/zh-CN.json`、`sitemap.xml`、发布的 `.md` 与 HTML。文档导航名单（包括中文 FAQ 组件声明的公开页面）与真实发布页面的交集确定常规指南与 FAQ 的收录范围。中文 SDK 的收录规则见下文。普通文档按章节收录，校验锚点确实存在于 HTML，保留平台变体；OpenAPI 每个端点保留一条页面记录。导出器从该页面发布的 OpenAPI 定义读取操作名、HTTP 方法和路径，从同一次构建的 HTML 读取字段链接和说明。只有能定位到唯一已发布锚点的字段才提供直达链接。缺失文件、无法匹配的章节锚点或空导出会失败。默认写入 `dist/search/cn-records.json`，可通过 `--public`、`--out` 指定其他产物目录。不要混用不同提交的 public 缓存和构建结果。

中文 REST 响应模型的字段分享链接按响应状态和媒体类型区分。两个状态生成相同的模型锚点时，原链接仍打开原来的第一个响应，其他响应使用带状态标识的链接。

中文静态 HTML 同时保留所有公开响应状态和媒体类型的 schema，未选中的面板保持隐藏。每个响应 schema 的字段使用独立且稳定的锚点命名空间，搜索导出不再依赖初始选中的响应；同一字段名在多个响应中出现时保留各自位置。历史短别名仍由当前可见的 schema 提供，已有 `path` / `s-highlight` 分享格式保持兼容。切换这套字段索引需要重新构建、导出和准备同版本索引，不能只发布前端。

中文 SDK 使用站点地图和当前 SDK 发布元数据确定收录范围。即使发布页没有侧栏入口或正文入链，导出和覆盖检查也会处理该页。检查读取渲染正文来识别空声明，并报告常规指南中指向检索范围外页面的链接。每个报告条目保留来源页，便于区分历史资料与仍在使用的指南。

使用 `bun scripts/search/verify-cn-user-journeys.ts --origin=<搜索服务地址> --records=dist/search/cn-records.json` 检查中文搜索。检查读取弹窗与完整搜索页共用的展示逻辑，包含两组用例。第一组是 `fixtures/cn-user-journeys.json` 中的固定回归用例。第二组由 `cn-journey-cases.ts` 从 `--records` 指定的同次构建记录派生：发版说明路由上的版本标题（带 `v` 和不带 `v` 必须打开同一标题）、发版说明路由之外的编号大纲标题、同一页面的多个重载、各 SDK 的成员、多参数方法的子章节，以及与 API 名只差空格的文档标题；期望的 URL、标题、平台和版本直接取自记录。固定回归同时比较服务端的首个分类和界面上的首条链接。复测已部署站点且没有对应记录时，用 `--fixtures-only` 只跑固定用例。

版本查找只把两类标题当作版本：发版说明路由（路径中有 `release` 或 `release-*` 一段）上的版本标题，以及与该页发布元数据 `version` 相同的标题。其他以数字开头的标题按普通文本检索。

中文发布包的 CI（`cn-search-bundle.yml`）在隔离的 Meilisearch 实例上执行同一检查。工作流的 `scope` 步骤用 Git 比对 PR 变更和中文构建的输入路径，命中时构建并验证候选包。

`prepare` 在上传前校验所有记录，使用确定的章节 ID，设置检索/筛选字段，批量上传到独立临时索引并等待任务成功，再校验数量。默认回执为 `dist/search/cn-release.json`；`--records` 和 `--receipt` 可改路径。回执包含提交号、派生记录与检索设置的共同摘要、数量、索引名和上一次发布标记，不包含密钥。需要把 records 和 receipt 与同一次提交的静态站作为发布产物保存。

### 中文检索策略与元数据

生产策略由 `src/lib/search/cn-search-strategy.ts` 和 `buildPublishedCnSearchSettings()` 固化，每次 `prepare` 自动应用；不依赖人工改 Meilisearch 控制台。基础设置与生产中文排序策略分层维护。

- FAQ 保留主要 `product`，新增 `products` 表达多个产品归属。产品筛选匹配任一归属；平台按 FAQ 数据集映射，界面的“全部产品/平台”不是通配归属。未知标签使导出失败。
- 手写 REST 参考页按已发布的中文 API Reference 路由和服务端平台归属收录。平台来自目录元数据 `searchPlatforms`、已有导航范围的 `navScope.searchPlatforms`，或已登记的平台目录名。普通指南链接、已排除产品、历史和隐藏目录不扩大收录范围。覆盖审计检查收录和服务端筛选。
- API 原名保留，另外生成 `nameSplit`、`groupNameSplit`，支持 camelCase、缩写及下划线拆词。仅 API 文档生成这些派生字段。
- 选择 API Reference 并用空格拆开英文成员名时，搜索先返回已发布的同名声明，再返回相关章节。索引从声明标题生成可筛选的 `apiMember`。连写和下划线拼写都属于完整名称，同一次查询优先显示连写拼写。两组结果在分页前去重，显式选择的平台和产品同时约束两组。查询词里推断的平台只约束相关章节。旧索引沿用原检索逻辑。
- 搜索完整 HTTP 方法和路径、路径模板或具有标识符特征的操作名时，中文搜索优先返回声明该操作的端点。选择服务端平台后，单个普通英文词也可以匹配操作名。选择 API Reference 时，单个字段名可以命中声明该字段的端点；完整字段路径可以直接定位字段。同一端点有多个同名字段时，结果同时提供其他位置的链接。
- 检索字段优先级和 Meilisearch 相关性规则共同决定排名，并非“标题乘十”的加权公式。有限同义词与技术词容错配置来自旧中文站；产品、平台顺序仅作为相关性之后的排序规则。未有可靠来源的 API 类别顺序统一为 1000，不猜测方法/类/枚举。
- 产品入口使用独立 `entryTitle`（保留显示标题），帮助“云端录制”等宽泛查询找到概览。章节精确查询仍需用查询集验证。SDK/API/RTC 等泛词暂不承诺唯一标准首条。

这些字段和设置变更需要重新 `prepare`、验收并 `promote` 整个快照；升级 API 代码也要同步，以支持 FAQ 多产品筛选。用户每次搜索只查询现有索引，不重新构建。

全平台去重需要重新准备索引的 `distinctKey` 和 `distinctAttribute`；版本检索需要重新构建并导出正确的标题路径。先用新代码连接同提交临时索引验收，再协调静态站、后端及索引切换，回滚也必须成套恢复。单纯更新设置、重启服务或部署前端，不能补齐旧记录的去重键和版本祖先。

本地真实引擎回归：启动隔离的 Meilisearch 后，运行 `MEILI_INTEGRATION_URL=http://127.0.0.1:7700 bun run test src/lib/search/cn-search.integration.test.ts`；需要鉴权时另传 `MEILI_INTEGRATION_KEY`。测试只允许回环地址，创建并清理独立临时索引，覆盖非默认平台召回、平台筛选、分页前去重、同名不同正文以及版本与标识符组合查询。

覆盖审计命令：`node scripts/search/audit-cn-coverage.mjs --records=dist/search/cn-records.json`。它同时检查导航到发布路由的覆盖，新增无记录页必须审查；审计逐次检查目录组件源码和 SDK 渲染正文。目录页新增指南文字或空 SDK 声明新增正文后，须有对应搜索记录。部署输入和完整发布检查见 [中文搜索部署交接](./cn-search-deployment-handoff.md)。

`promote` 校验回执、目标服务和提交号，通过 Meilisearch 的原子交换激活。它会先保存交换任务 ID，再等待成功；使用同一回执重试会恢复等待或报告已激活，不会再次交换。索引里有一个仅供 Job 使用的内部发布标记，公开查询始终排除它。完整快照替换使删除的页面自然退出搜索。

外部流水线必须串行执行同一个正式索引的发布；这里的发布标记检查不替代分布式锁。出现未知请求结果、网络断开且没有保存任务 ID 时，先检查 Meilisearch 任务和索引标记，再决定是否重试。不要同时运行多个 `promote`。

交换后临时索引保留上一版内容。回滚时，外部发布系统需同时恢复匹配的静态站和搜索索引；不要直接重复运行已成功的 `promote`。历史索引的保留数量与清理策略也由外部发布系统负责。首次发布正式索引尚不存在时，激活命令会先创建它。

目前中文接入 Meilisearch API，全球站继续使用既有 Algolia/Orama 配置。本次交付不包含 AI demo 和实验问答服务；章节记录与索引契约供后续独立接入复用。
