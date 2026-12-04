# 中文 SDK 搜索与历史归档发布

关联：[#1281](https://github.com/AgoraIO/docs-portal/issues/1281)。本文说明搜索代码的发布合约，不表示归档服务已经发布了未来版本。

## 收录来源

`content/docs/zh-CN/api-reference/**/meta.json` 的 `navScope.versions` 是各产品、平台的发布配置。搜索使用 `defaultVersion` 指定的版本，未指定时使用 `current`；实际版本取该项的数字 `label`。`versionOverrides` 的子路径独立解析，最深路径优先，例如 React SDK 与其 Web SDK 参考使用不同版本。

`(current)` 是不出现在 URL 中的路由组，`.` 表示当前目录。历史版本即使还保留本地正文，也不进入中文搜索导出。归档外链不作为正文索引。没有声明真实数字版本的“当前版本”标签不会被猜测成某个 SDK 版本；元数据回归检查会阻止维护者将已声明版本重新改回占位名称。

本次补齐原有 11 项占位标签：RTC Electron/Unity 4.6.2、HarmonyOS 4.4.2、C# Windows 4.2.0、Unreal C++/Blueprint 4.5.1；RTC Server C++/Java 4.4.32；Whiteboard Android 2.16.100、iOS 2.16.112、Web 2.16.53。依据是迁移来源固定提交 `697ee0110bb05d4fdc6b3f44dd3979afd7a6c981` 的 [`rtc`](https://github.com/AgoraIO/shengwang-doc-source/blob/697ee0110bb05d4fdc6b3f44dd3979afd7a6c981/docs-api-reference/rtc/_platforms_.meta.js)、[`rtc-server-sdk`](https://github.com/AgoraIO/shengwang-doc-source/blob/697ee0110bb05d4fdc6b3f44dd3979afd7a6c981/docs-api-reference/rtc-server-sdk/_platforms_.meta.js)、[`whiteboard`](https://github.com/AgoraIO/shengwang-doc-source/blob/697ee0110bb05d4fdc6b3f44dd3979afd7a6c981/docs-api-reference/whiteboard/_platforms_.meta.js) 中 `siteVersion: current` 的标签，并与 [已有版本盘点](migration/api-reference-historical-archive-inventory-20261020.md) 交叉核对；不是按其他平台版本或最大版本号推断。

上述版本是修复时核对的迁移来源记录。后续发版以维护中的 `navScope` 配置为准：合入中文分支时，HarmonyOS 当前版本已更新为 4.6.3，4.4.2 保留为历史归档外链，不再作为当前版本收录。

快捷搜索和完整搜索都查询同一个 `/api/search` 与正式 Meilisearch 索引。版本元数据来自索引内记录；应按既有全量快照流程 prepare、验收、promote，不能向正式索引只追加新记录，否则旧记录仍会残留。

搜索产品别名、排除名单及路由归属共用 `src/lib/search/cn-product-policy.mjs`。导出器按这份规则过滤，覆盖审计将明确排除的无记录页面列在 `exclusions.excludedProducts` 中；其他应收录页面缺记录仍阻止发布。排除产品反而混入索引时，`findings.excludedProductRecords` 也阻止验收。此规则保留既有 Danmaku 搜索排除，不表示该产品已经下线。

## 平台筛选标注

搜索平台由发布目录的 `meta.json` 标注，代码中没有按路径写死的平台表。

- `navScope.searchPlatforms`：该 SDK 参考目录下所有页面的搜索平台，例如 RTC C# Windows 为 `["csharp", "windows"]`，RTM C++ 客户端为 `["client-cpp"]`。历史版本子目录继承同一标注。
- `navScope.versionOverrides[].searchPlatforms`：嵌套 SDK 的搜索平台，例如 React SDK 目录为 `["react"]`，其中的 Web SDK 为 `["web"]`。
- `navScope.searchPlatformOverrides`：单个页面的搜索平台，`path` 是相对该目录的页面路径，只对这一页生效，不影响同目录其他页面和历史版本子目录。目前只有一条：RTC C++（全平台）目录标注 `["cpp-all-platforms"]`，其中 `video/video-prenpro/watermark` 一页标注 `["cpp-all-platforms", "windows"]`。这条单页规则来自 #1560，原先写在 `cn-records.server.ts` 里，依据是该页承接了旧站 Windows API 的水印接口和重载（来源：https://doc.shengwang.cn/api-ref/rtc/windows/API/toc_watermark）。C++ 目录其余页面的旧站来源路径同样含 `/windows/`，但这不是把它们标为 Windows 的依据，不要据此扩大标注。
- `navScope.searchPlatformAliases`：指南的平台路由名与搜索平台不同时的对应关系。RTM 指南目录标注 `{"cpp": "client-cpp"}`，因为 RTM 在 `/cpp` 路由发布客户端 C++ 指南，而搜索中的 `cpp` 表示服务端 C++。

没有标注的目录沿用 API 入口目录和平台路由得出的平台。最深的已标注目录优先。客户端与服务端 C++ 不根据目录名推断，新增此类 SDK 时必须写明标注。标注值必须是搜索提供的平台，`cn-search-platform-scopes.test.ts` 会检查。

`search:export:cn` 和覆盖审计在运行时直接读取这些 `meta.json`（`src/lib/search/cn-route-platform.mjs`），路由清单格式不变。修改标注后需要重新导出并准备中文索引。全球站的构建不读取这些标注。

## 搜索交互约定

- 快捷与完整搜索共用发布目录中的平台候选；关键词或当前筛选不应移除用户下一步要选择的平台。目录读取失败时保留平台注册表作为可操作的回退，不将失败标为零命中。
- SDK 结果的名称来自 API 入口目录（`src/lib/api-reference-cards-data.zh-cn.json`）。同一产品有多个 SDK 系列时，指南结果显示该目录中的系列名称，例如 Fastboard SDK 与 Whiteboard SDK。
- `versionOverrides` 声明的嵌套 SDK 显示为“父 SDK 配套 子目录标题”，子目录标题取自该目录的 `meta.json`。中文站构建时 `vite.config.ts` 调用 `readCnSdkNestedPublications()` 读取这些 `meta.json` 并把嵌套 SDK 清单注入前端和服务端产物，仓库中没有需要手工维护的清单；新增 `versionOverrides` 后重新构建即可生效，缺少子目录标题会使构建失败。
- SDK API 结果在 SDK 名称后显示适用的 SDK 版本，例如“Android SDK 4.7.0”。版本只取自索引记录的 `version` 字段，该字段来自上文的 `navScope` 发布配置。没有声明真实数字版本的记录不显示版本，界面不猜测版本。指南、发版说明、FAQ 和 RESTful API 结果不显示这个版本，因为发版说明的章节版本与 SDK 的发布版本不是同一概念。
- API 入口目录没有登记、但记录带有发布版本的 SDK，用命中的 SDK 系列和平台名称命名，例如“Swift SDK 2.3.1”。没有发布版本的记录只显示平台，不显示 SDK 名称和版本。
- 搜索不提供版本选择器，旧链接的 `version` 参数也不产生过滤。搜索只收录当前发布版本，所以显示的版本就是当前发布版本。
- 不自动把正在阅读的产品、平台变成硬过滤。产品菜单按旧站的产品／解决方案清单去重，不包含导航分组或描述；文档与 API 的旧产品 ID 通过兼容别名合并过滤。REST 平台两种写法归为一个“服务端”选项。
- 数字、负错误码与 JSON 字面量形式的关键词在原始 URL 中仍按搜索文本读取，兼容路由生成的带引号字符串链接。公开搜索忽略旧链接的版本条件，不提供版本切换或“当前发布文档”提示；最新 API 收录仍由发布配置控制。
- 中文快捷搜索的输入状态下 Enter 进入完整搜索；主动用方向键选择结果后 Enter 打开对应章节。输入法组词期间的候选按键不触发导航。
- 中文搜索会话按文档路径保存在当前标签页，最多保留八项、三十分钟；离开完整搜索后返回原文档可继续，进入另一文档不会携带来源页的隐藏条件。桌面和手机入口同步会话；存储受限不阻断搜索。
- 手机筛选以“查看结果”确认草稿；关闭抽屉取消草稿。“全部文档”概览独立检索技术文档、API 和 FAQ 各五个章节，依次展示，可进入各类型查看全部；单类型仍以二十个章节分页。API 类型涵盖 SDK 与 REST，兼容旧 openapi 类型链接。

开发套件 `/ai/device-kit/**` 使用独立的 `device-kit` 产品归属；发布此分类调整时须一并重新导出和更新索引，不能只部署新菜单。

## 下一次 SDK 发版

每次正式发布可通过[统一发布入口](cn-search-release-pipeline.md)自动执行 CN 构建、全量导出、覆盖审计和发布包一致性检查。新入口复用本节的当前版本策略；需由实际中文部署平台接入 prepare、部署与 promote 才能保证发版后更新正式索引。

以 Android 4.7.0 → 4.7.1 为例；这只是未来验收场景，不表示 4.7.1 已上线：

1. 在修改当前正文前，保存上一版发布 SHA、完整站点构建产物与依赖资源。由归档发布负责人生成不可变站点快照，取得真实可访问的 archive URL。SDK 版本号与整站 archive 快照号不是同一概念。
2. 在 Android 的 `meta.json` 中为上一版增加历史版本选项，`href` 填入经验证的归档正文地址。保留已有历史外链。不要用 `/archive/current`、猜测的快照号或仍指向最新正文的链接代替。
3. 更新当前目录中的真实文档正文及 `current.label`，一起提交。只改标签不能证明正文已升级；发布者必须核对 SDK 对应的来源版本。其他产品、平台的配置不随之修改。
4. 按 [中文搜索部署交接](cn-search-deployment-handoff.md) 对同一个合入 SHA 构建静态站、导出并审计索引、prepare 临时索引、部署前后端、验收并 promote。
5. 查询 `joinChannel` 及另一个 API，通过后台版本元数据核对两种搜索均命中新版正文和锚点；搜索界面不显示版本标签或筛选，旧 API 正文不能混入。检查重载 `[1/2]`、`[2/2]` 和浏览器返回后的关键词、平台过滤。
6. 从版本菜单打开上一版归档，检查正文仍是旧版本，以及样式、侧栏、图片和内部锚点；复查既有历史外链。

## 当前边界

本仓库已有历史版本的外链配置和回归测试，但尚未找到负责生成、上传未来站点 archive 快照的流水线。搜索修复不会创建归档站，也不会改动现有存档地址。首次采用上述发版流程前，需由文档与部署负责人确认快照产物位置、发布任务和真实 URL，再完成实际归档验收；这部分不能仅用搜索单元测试代替。
