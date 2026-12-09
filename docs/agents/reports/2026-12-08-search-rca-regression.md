# 中文搜索 RCA 与固定查询差分验收

本报告区分正式站只读复现、本地发布语料/索引差分和浏览器交互。正式站没有提供可核对的 release/index revision；本地修复通过不能证明正式站已部署。

## 复现与根因

| 问题 | 独立复现 | 根因和归类 | 修复层 |
| --- | --- | --- | --- |
| 控制台筛选遗漏 6 篇指南 | 6 个原词＋general 平台均零结果；浏览器确认空状态 | 指南已发布并可在全部产品找到；按 Introduction 路由只有 introduction 产品标签。属于适用关系缺失，并非内容缺失。 | 页面维护 `searchProducts`；schema → payload → 导出 → products，保留主产品；不把整个介绍栏目归为控制台。 |
| iOS 指南 FcrUISceneItem | 技术文档 0；API 5 条对照。线上用 scene / Nonnull 命中的同一指南记录，其返回 content 完整包含 FcrUISceneItem；本地真实引擎仍可重现该符号 0。 | Meilisearch 1.12.8 将 `id<FcrUISceneItem>` 的尖括号内容作为 HTML 标签跳过。`vector<OtherWidget>` 同样复现；转义/分隔文本对照均命中。属于引擎分词召回缺口。 | 在最终平台内容生成之后，索引一份分隔尖括号的纯文本字段，权重低于正常 content。保留返回正文、摘要、章节和 URL，不依赖查询/API 符号白名单。 |
| RTM RN 快速开始 | 原词＋RTM＋rn 为 0；login 的 RN 排错页仍命中；指南源没有 RN 平台块。 | 中文旧源也没有 RN 快速开始；属于发布内容缺失，不能将 Android/Web 误归 RN。 | 从权威私有英文源迁入 RN 平台内容，复用原生平台发布和索引链路。 |
| C++/Java API 概览 | 两种服务端筛选下均为 0，完整页面标题可命中 | `meta.json.sidebarLabels` 和实际发布 sidebar 均叫 API 概览，但页面完整标题不同；原索引不读取此标签。属于导航元数据召回缺口。 | 从发布 payload 的实际匹配侧栏节点提取 navigationTitle，加入页面入口检索字段；没有查询词或结果页面特判。 |

控制台适用关系只声明在 `quickstart` 和五篇 `user-guides` 指南上。关于、隐私、白皮书、术语页作为负向控制。`general` 继续使用既有控制台类别规则，不放宽为所有 Introduction 页面。

## 内容来源与同类影响

RN 来源：`AgoraIO/Doc-Source-Private` 提交 `b562d1a488eea2ed363b14cde997743413f324eb`，`shared/signaling/get-started-sdk/{setup,implementation,test,reference}/react-native.mdx`。迁入安装、完整示例、核心流程和双端测试说明；保留权威完整 TSX 示例，去除旧运行时 JSX，使用现有 `PlatformStructured` 和 Markdown 代码围栏。没有执行 SDK 真机/双端通话测试。具体源文件哈希保存在本地来源回执。

尖括号问题通过真实引擎最小对照和另一个 C++ 类型验证。基线有 9,725 条记录、2,001 页包含尖括号文字，这表示潜在同类影响范围，不表示它们此前都搜索失败。修复针对最终可见纯文本，而非修改 Objective-C 正文。字段在平台拆分之后生成，避免将同页 C# 面板中的符号带入 C++ 结果。导航测试使用独立任意路径和不同导航名称，证明不依赖这两个服务端页面。

## 固定查询与环境

固定文件：`scripts/search/fixtures/cn-rca-queries-20261208.json`。修改实现前固定 50 条，SHA-256：`c64919c35bbb7253843120eb20407f9eea44bc9b44a07c85f44200b55ad88aeb`。

24 个原词/PV 来自仓库保存的真实历史搜索样本，观察窗口为北京时间 2026-07-31 至 2026-10-29（不含结束时刻）；另 26 个为代表性样本，其中 2 个 API 导航查询结合历史热门页面标题与当前导航证据，24 个覆盖缺陷、边界和 #1594。页面热门标题不是实际观察到的搜索词。没有可用的实时分析连接器，不把旧样本称为当前热门，也不把历史到达页当作历史排名。筛选组合是本轮验收设计。

RN 冻结目标使用筛选别名 `/rn`；实际平台 URL 为 `/react-native`。重放器在修改前后采用相同的别名归一化规则，未修改冻结文件。

本地原始代码/内容基线：`9c0ba9c81631e54eb80d5b43aa095aa32bcbd515`。发布输入封存 6,190 个 payload、7,254 条路由及对应 Markdown，Markdown 聚合 SHA-256 为 `b2192dbdeab4b2d9322b64067e1b4fd395d08dff49bad10d4240732d406edb62`。基线提取、构建索引与查询模块从该提交保存并单独执行。静态应用在封存输入上构建，工作区当时已存在不改变正文的搜索/schema 元数据实现；不能将整个工作区称为原始代码 checkout。



最终内容/静态应用源为 `417e85652606c0e598ac44a2a785482545983f2a`。原始/候选索引都使用本机独立 Meilisearch 1.12.8、原仓库 prepare 逻辑与真实公开 API handler，无 mock 查询或手工插入结果；只 prepare 隔离索引，未 promote。原始索引使用保存的旧查询/索引模块，候选使用修复后的模块。

| 版本证据 | 原始基线 | 最终候选 |
| --- | --- | --- |
| 代码/内容源提交 | `9c0ba9c81631e54eb80d5b43aa095aa32bcbd515` | `417e85652606c0e598ac44a2a785482545983f2a` |
| 索引 UID | `rca_before__632ddb5095994ae4b6e105c416a43726` | `rca_after-final__acf0ab0ef74c46f7b669366964ac60c4` |
| 索引记录数 / 页面数 | 101217 / 6510 | 101223 / 6511 |
| prepare 校验和 | `6bdad5d6abd090d3ec11c32cf6010f55fa873319029d14398526c896182f54ef` | `e71ecbf155677772932fa92474b152b85bffdb52d3ab067a2b09eb74c40aa1ce` |
| 导出 JSON SHA-256 | `fd88710b20768d26be31acdacac05d019dee7dd291a60f695a0af68bae92b394` | `b9facce5de0c28cc1ea0c52ae2fc44d52b5e6785e5c6e80175217a17587a22f4` |

完整的 50 行机器可读结果、原始控制断言与 72 条深层章节位次变化见 [结果明细](2026-12-08-search-rca-regression-results.json)。原始逐页响应、构建日志和本地截图位于忽略目录 `.agent/artifacts/search-rca-20261208/`，未作为页面资源或 PR 图片上传。类型按 searchFamily/公开路由判断；MDX 源的 docType=docs 不表示 API 分类串类。

## 逐条对比

50 条查询/筛选/目标定义保持原文件与哈希。最终重放扩展至公开 API 允许的最多 500 页；本集所有返回页均已读取，无截断。历史候选匹配其 canonical 文档及平台变体，而非把整个产品子树都当作目标文档。排名复用 DocsSearchPage / SearchResultList 的 mergeSearchPageGroups 与 getCnSearchResultEntries；API 成员会独立成卡片，不能按 pageUrl 去重当作卡片排名。原始逐页响应保持不变，聚合卡片不写回原始响应；CLI 端到端测试约束这些行为。严格复审更正了三个旧位次：水印 55→308、大小流 6→5、日志 30→22；前后两边均已用实际 UI 算法重跑，未修改冻结查询或目标。

11 个原先缺失的目标均到第 1 个卡片。其余已有目标文档的卡片位次没有下降，既有目标章节没有丢失。以下表格仍保留旧目标/产品规则限制，不把它们涂成绿色，也不以结果数或平均排名代替判读。

| ID / 查询 | 产品 / 平台 / 类型 | 预期目标（冻结值） | 前→后目标卡片位次 | 相关性判读 | 归属 / 链接 |
| --- | --- | --- | --- | --- | --- |
| console-1 / 实名认证 | console / 全部 / docs | `/introduction/user-guides/user-identity-verification` | 未命中 → 1 | 直接指南/入口或代码使用相关 | introduction,console / 共享；`/introduction/user-guides/user-identity-verification`；4 个目标章节链接有效 |
| console-2 / 管理成员和角色 | console / 全部 / docs | `/introduction/user-guides/manage-member` | 未命中 → 1 | 直接指南/入口或代码使用相关 | introduction,console / 共享；`/introduction/user-guides/manage-member`；6 个目标章节链接有效 |
| console-3 / 管理鉴权方式 | console / 全部 / docs | `/introduction/user-guides/manage-authentication` | 未命中 → 1 | 直接指南/入口或代码使用相关 | introduction,console / 共享；`/introduction/user-guides/manage-authentication`；8 个目标章节链接有效 |
| console-4 / Token 校验 | console / 全部 / docs | `/introduction/user-guides/token-info` | 未命中 → 1 | 直接指南/入口或代码使用相关 | introduction,console / 共享；`/introduction/user-guides/token-info`；3 个目标章节链接有效 |
| console-5 / 查看用量 | console / 全部 / docs | `/introduction/user-guides/usage` | 未命中 → 1 | 直接指南/入口或代码使用相关 | introduction,console / 共享；`/introduction/user-guides/usage`；3 个目标章节链接有效 |
| console-6 / 使用声网控制台 | console / 全部 / docs | `/introduction/quickstart` | 未命中 → 1 | 直接指南/入口或代码使用相关 | introduction,console / 共享；`/introduction/quickstart`；13 个目标章节链接有效 |
| console-general / 实名认证 | 全部 / general / docs | `/introduction/user-guides/user-identity-verification` | 未命中 → 1 | 直接指南/入口或代码使用相关 | introduction,console / 共享；`/introduction/user-guides/user-identity-verification`；4 个目标章节链接有效 |
| console-isolation / 产品简介 | console / 全部 / docs | 负向控制 | 未命中 → 未命中 | 负向控制 | 无目标结果；无新增归属违反 |
| meeting-guide-symbol / FcrUISceneItem | meeting / ios / docs | `/realtime-media/meeting/get-started/integrate-meeting/ios` | 未命中 → 1 | 直接指南/入口或代码使用相关 | meeting / ios；`/realtime-media/meeting/get-started/integrate-meeting/ios#启动灵动会议-1`；1 个目标章节链接有效 |
| meeting-api-symbol / FcrUISceneItem | meeting / ios / api | `/api-reference/meeting/ios` | 1 → 1 | 直接指南/入口或代码使用相关 | meeting / ios；`/api-reference/meeting/ios#fcruisceneitem`；5 个目标章节链接有效 |
| rtm-rn-quickstart / 快速开始 | rtm / rn / docs | `/realtime-media/rtm/get-started/quick-start/rn` | 未命中 → 1 | 直接指南/入口或代码使用相关 | rtm / react-native；`/realtime-media/rtm/get-started/quick-start/react-native`；1 个目标章节链接有效 |
| rtm-rn-login / login | rtm / rn / docs | `/realtime-media/rtm` | 1 → 1 | 直接指南/入口或代码使用相关 | rtm / react-native；`/realtime-media/rtm/build/troubleshooting/react-native`；2 个目标章节链接有效 |
| server-nav-cpp / API 概览 | rtc-server-sdk / cpp / api | `/api-reference/rtc-server-sdk/cpp/overview` | 未命中 → 1 | 直接指南/入口或代码使用相关 | rtc-server-sdk / cpp；`/api-reference/rtc-server-sdk/cpp/overview`；1 个目标章节链接有效 |
| server-nav-java / API 概览 | rtc-server-sdk / java / api | `/api-reference/rtc-server-sdk/java/overview` | 未命中 → 1 | 直接指南/入口或代码使用相关 | rtc-server-sdk / java；`/api-reference/rtc-server-sdk/java/overview`；1 个目标章节链接有效 |
| 1594-join-client-cpp / joinChannel | rtc / client-cpp / api | `/api-reference/rtc/cpp-all-platforms` | 1 → 1 | 直接指南/入口或代码使用相关 | rtc / cpp-all-platforms,windows；`/api-reference/rtc/cpp-all-platforms/channel#joinchannel-12`；140 个目标章节链接有效 |
| 1594-join-cpp-all-platforms / joinChannel | rtc / cpp-all-platforms / api | `/api-reference/rtc/cpp-all-platforms` | 1 → 1 | 直接指南/入口或代码使用相关 | rtc / cpp-all-platforms,windows；`/api-reference/rtc/cpp-all-platforms/channel#joinchannel-12`；140 个目标章节链接有效 |
| 1594-join-windows / joinChannel | rtc / windows / api | `/api-reference/rtc/cpp-all-platforms` | 1 → 1 | 直接指南/入口或代码使用相关 | rtc / cpp-all-platforms,windows；`/api-reference/rtc/cpp-all-platforms/channel#joinchannel-12`；137 个目标章节链接有效 |
| 1594-rtm-client / RtmConfig | rtm / client-cpp / api | `/api-reference/rtm/cpp` | 1 → 1 | 直接指南/入口或代码使用相关 | rtm / client-cpp；`/api-reference/rtm/cpp/configuration#rtmconfig`；12 个目标章节链接有效 |
| 1594-server-isolation / RtmConfig | 全部 / cpp / api | 负向控制 | 未命中 → 未命中 | 负向控制 | 无目标结果；无新增归属违反 |
| 1594-raw-audio / registerAudioFrameObserver | rtc / client-cpp / docs | `/realtime-media/rtc/build/audio/raw-audio-data/windows` | 1 → 1 | 直接指南/入口或代码使用相关 | rtc / windows,cpp-all-platforms；`/realtime-media/rtc/build/audio/raw-audio-data/windows#实现方法-3`；2 个目标章节链接有效 |
| 1594-media-relay / startOrUpdateChannelMediaRelay | rtc / cpp-all-platforms / docs | `/realtime-media/rtc/build/advanced-channel/media-relay/windows` | 1 → 1 | 直接指南/入口或代码使用相关 | rtc / windows,cpp-all-platforms；`/realtime-media/rtc/build/advanced-channel/media-relay/windows#2-更新媒体流转发的频道`；4 个目标章节链接有效 |
| 1594-windows-enum / LOCAL_VIDEO_STREAM_REASON | rtc / windows / api | `/api-reference/rtc/cpp-all-platforms` | 1 → 1 | 直接指南/入口或代码使用相关 | rtc / cpp-all-platforms,windows；`/api-reference/rtc/cpp-all-platforms/enum-localvideostreamreason`；30 个目标章节链接有效；原始禁用词约束命中 2 条 C# 结果，见判读 |
| 1594-windows-restriction / mediaProjection | rtc / windows / api | 负向控制 | 未命中 → 未命中 | 原始 matcher 过宽；C# 源证据另述 | 无目标结果；保留原始 2 项 C# matcher 违反 |
| 1594-mixed-cpp / 极速直播 | rtc / client-cpp / docs | `/realtime-media/rtc/build/advanced-channel/ls-quick-start/windows` | 3 → 3 | 直接指南/入口或代码使用相关 | rtc / windows,cpp-all-platforms；`/realtime-media/rtc/build/advanced-channel/ls-quick-start/windows#rtc-ls-implementation-cpp`；1 个目标章节链接有效 |
| 1594-mixed-csharp / 极速直播 | rtc / csharp / docs | `/realtime-media/rtc/build/advanced-channel/ls-quick-start/windows` | 未命中 → 未命中 | 原有 C# / Windows 指南标签覆盖限制 | 无目标结果；无新增归属违反 |
| 1594-server-positive / createAgoraService | rtc-server-sdk / cpp / api | `/api-reference/rtc-server-sdk/cpp` | 1 → 1 | 直接指南/入口或代码使用相关 | rtc-server-sdk / cpp；`/api-reference/rtc-server-sdk/cpp/group-create-agora-service`；7 个目标章节链接有效 |
| keyword-01 / 美颜 | 全部 / 全部 / docs | `/realtime-media/rtc/build/video/advanced-beauty` | 1 → 1 | 历史点击候选，现行正文相关 | rtc / android；`/realtime-media/rtc/build/video/advanced-beauty/android`；59 个目标章节链接有效 |
| keyword-02 / 屏幕共享 | 全部 / 全部 / docs | `/realtime-media/rtc/build/video/screen-share` | 1 → 1 | 历史点击候选，现行正文相关 | rtc / android；`/realtime-media/rtc/build/video/screen-share/android`；159 个目标章节链接有效 |
| keyword-03 / 降噪 | 全部 / 全部 / docs | `/realtime-media/rtc/build/extensions/web/noise-reduction` | 1 → 1 | 历史点击候选，现行正文相关 | rtc / web；`/realtime-media/rtc/build/extensions/web/noise-reduction`；41 个目标章节链接有效 |
| keyword-04 / 水印 | 全部 / 全部 / api | `/api-reference/rtc/flutter/class-watermarkbuffer` | 308 → 308 | 历史点击候选，现行正文相关 | rtc / flutter；`/api-reference/rtc/flutter/class-watermarkbuffer#属性`；6 个目标章节链接有效 |
| keyword-05 / joinChannel | 全部 / 全部 / docs | `/realtime-media/rtc/build/audio/audio-stream-filter` | 5 → 5 | 历史点击候选，现行正文相关 | rtc / android；`/realtime-media/rtc/build/audio/audio-stream-filter/android#自定义设置是否参与音强选流`；6 个目标章节链接有效 |
| keyword-06 / token | 全部 / 全部 / docs | `/realtime-media/rtc/build/setup-and-access/token-authentication` | 1 → 1 | 历史点击候选，现行正文相关 | rtc / android；`/realtime-media/rtc/build/setup-and-access/token-authentication/android`；89 个目标章节链接有效 |
| keyword-07 / 大小流 | 全部 / 全部 / docs | `/realtime-media/rtc/build/optimize-and-operate/media-fallback` | 5 → 5 | 历史点击候选，现行正文相关 | rtc / web；`/realtime-media/rtc/build/optimize-and-operate/media-fallback#开发注意事项`；3 个目标章节链接有效 |
| keyword-08 / 日志 | 全部 / 全部 / docs | `/realtime-media/rtc/get-started/quick-start` | 22 → 22 | 历史点击候选，现行正文相关 | rtc / android；`/realtime-media/rtc/get-started/quick-start/android#常见问题`；9 个目标章节链接有效 |
| keyword-10 / 录制 | 全部 / 全部 / api | `/api-reference/cloud-recording/restful/landing-page` | 未命中 → 未命中 | 历史目标已迁移，原目标无效 | 无目标结果；无新增归属违反 |
| keyword-11 / rtm | 全部 / 全部 / docs | `/realtime-media/rtm` | 1 → 1 | 历史点击候选，现行正文相关 | rtm / 共享；`/realtime-media/rtm`；9 个目标章节链接有效 |
| keyword-12 / startOrUpdateChannelMediaRelay | 全部 / 全部 / docs | `/realtime-media/rtc/reference/release-notes` | 2 → 2 | 历史点击候选，现行正文相关 | rtc / android；`/realtime-media/rtc/reference/release-notes/android#新增-4`；43 个目标章节链接有效 |
| keyword-13 / 云端转码 | 全部 / 全部 / docs | `/realtime-media/transcoding` | 1 → 1 | 历史点击候选，现行正文相关 | transcoding / 共享；`/realtime-media/transcoding`；6 个目标章节链接有效 |
| keyword-14 / simulcast | 全部 / 全部 / docs | `/realtime-media/rtc/reference/release-notes` | 3 → 3 | 历史点击候选，现行正文相关 | rtc / android；`/realtime-media/rtc/reference/release-notes/android#双流模式`；31 个目标章节链接有效 |
| keyword-15 / 生成token | 全部 / 全部 / docs | `/realtime-media/rtc/get-started/quick-start` | 50 → 50 | 历史点击候选，现行正文相关 | rtc / android；`/realtime-media/rtc/get-started/quick-start/android#定义-app-id-和-token`；36 个目标章节链接有效 |
| keyword-18 / audioScenario | 全部 / 全部 / api | `/api-reference/rtc/electron/class-rtcengineconfig` | 7 → 7 | 历史点击候选，现行正文相关 | rtc / electron；`/api-reference/rtc/electron/class-rtcengineconfig#audioscenario`；3 个目标章节链接有效 |
| keyword-19 / onConnectionStateChanged | 全部 / 全部 / docs | `/realtime-media/rtc/build/initialize-and-channel/channel-connection` | 1 → 1 | 历史点击候选，现行正文相关 | rtc / android；`/realtime-media/rtc/build/initialize-and-channel/channel-connection/android#连接状态`；30 个目标章节链接有效 |
| keyword-21 / 直播 | 全部 / 全部 / docs | `/realtime-media/rtc/build/advanced-channel/ls-quick-start` | 2 → 2 | 历史点击候选，现行正文相关 | rtc / android；`/realtime-media/rtc/build/advanced-channel/ls-quick-start/android`；45 个目标章节链接有效 |
| keyword-22 / createClient | 全部 / 全部 / api | `/api-reference/rtc/web/interfaces/iagorartc` | 2 → 2 | 历史点击候选，现行正文相关 | rtc / web；`/api-reference/rtc/web/interfaces/iagorartc#createclient`；2 个目标章节链接有效 |
| keyword-23 / enableAudioVolumeIndication | 全部 / 全部 / docs | `/realtime-media/rtc/build/audio/volume` | 1 → 1 | 历史点击候选，现行正文相关 | rtc / blueprint；`/realtime-media/rtc/build/audio/volume/blueprint#获取用户音量回调-10`；9 个目标章节链接有效 |
| keyword-24 / onAudioVolumeIndication | 全部 / 全部 / api | `/api-reference/rtc/android/audio/audio-basic` | 1 → 1 | 历史点击候选，现行正文相关 | rtc / android；`/api-reference/rtc/android/audio/audio-basic#onaudiovolumeindication`；11 个目标章节链接有效 |
| keyword-26 / setAudioProfile | 全部 / 全部 / docs | `/realtime-media/rtc/build/audio/optimal-audio-quality` | 2 → 2 | 历史点击候选，现行正文相关 | rtc / android；`/realtime-media/rtc/build/audio/optimal-audio-quality/android#设置音频编码属性`；1 个目标章节链接有效 |
| keyword-27 / setupRemoteVideo | 全部 / 全部 / api | `/api-reference/rtc/electron/video/video-rendering` | 4 → 4 | 历史点击候选，现行正文相关 | rtc / electron；`/api-reference/rtc/electron/video/video-rendering#setupremotevideo`；9 个目标章节链接有效 |
| keyword-28 / 屏幕共享 JavaScript | 全部 / 全部 / docs | `/realtime-media/rtc/build/video/screen-share` | 1 → 1 | 历史点击候选，现行正文相关 | rtc / web；`/realtime-media/rtc/build/video/screen-share/web`；13 个目标章节链接有效 |
| keyword-30 / RTC | 全部 / 全部 / docs | `/realtime-media/usage-analytics/build/investigate-call-problems/overview` | 未命中 → 未命中 | 当前水晶球正文无 RTC 词；历史点击不作强相关判据 | 无目标结果；无新增归属违反 |

原始章节位次仍有两组变化，不能声称所有结果的每一个数值位次都不变：

- `token`：45 个原有目标章节从原始位次 556 起后移 3 位；前方插入的是 RN 指南的准备工作、双端测试和消息实现这三个真实 Token 使用章节（新位次 203、351、434）。四个因尖括号保护新增的其他代码命中排在 1178–1181，未挤占这些旧目标。Token 鉴权目标文档卡片保持第 1；全部原章节仍可访问。
- `生成token`：27 个原章节从原始位次 185 起后移 1 位；新 RN 准备工作明确说明服务端生成 Token 并链接鉴权指南，插在 172。原 RTC 快速开始候选卡片仍是第 50，已有章节全部保留。该历史点击候选本身不是生成器文档，不据它强行重排其他产品。

这些深层章节变化已按新条目内容与全部旧链接逐项核对，属于新增相关内容后的序列变化；没有用平均值掩盖。新的平台与字段约束检查也已对原始/最终相同响应执行，原生 C++ 与 C# 同名定义分开判读。严格“所有内部章节位次完全不变”的声明不成立。本报告的无下降范围限于冻结目标文档的可见卡片排名。

## 控制用例与历史目标的判读

冻结用例没有因结果不理想而删除或改写。以下情况必须保留在逐条结果中：

- `1594-windows-enum` 的禁用文字条件原先未执行，修正后两边均暴露两条 C# `CAPTURE_INBACKGROUND` 记录。当前 C# 源标注为“预留”，原生 C++ 同名值才有 iOS 限制；不能跨 SDK 套用同名值语义。保留冻结条件的两条原始告警，不修改索引或删除断言迎合该条件。
- `1594-windows-restriction` 的负向 matcher 过宽：原始结果有 C# `SetExternalMediaProjection` 与参数，源文件位于 `csharp-windows/(current)`，没有作者维护的平台排除。#1594 的限制验收是原生 C++ 成员/参数；不能为让该 matcher 绿色而无证据删除 C# 结果。原始违反数与限定原生检查分别记录。
- `1594-mixed-csharp` 在原始索引已无法用 C# 筛选召回 Windows 指南；这些片段有 Windows 路由标签，未标成 csharp。本轮不擅自扩大 C# 与 Windows 的产品规则；保留该覆盖限制，不称为本 PR 回退。
- `keyword-10` 的历史候选 `/api-reference/cloud-recording/restful/landing-page` 已不是当前源页面。现行 redirect 将旧云录制 landing page 指向 `/realtime-media/cloud-recording`，而冻结查询选择 API 分类。不能把旧目标缺失判为新搜索遗漏，也不能改目标后宣称该原始用例通过。
- 初次 50 页观察曾产生窗口边缘的假丢失；最终扩展到 API 允许的全部页后无截断、无目标章节丢失。`keyword-30` 当前水晶球正文不含 RTC，历史点击不能单独建立现行强相关目标。

## 验证与发布边界

- **针对性测试**：69 文件、1373 项全部通过，包含真实 Meilisearch、#1594 原生 Windows 限制/恢复参数/客户端与服务端隔离、元数据、发布审计、弹窗/整页状态与回放器。命令 `MEILI_INTEGRATION_URL=http://127.0.0.1:17778 MEILI_INTEGRATION_KEY=<local key> bun run test src/lib/search scripts/search src/components/search --testTimeout=30000`；放宽负载下的测试超时，没有削弱断言。新回归先红后绿；回放器七个端到端测试覆盖原始响应不可变、canonical 目标判定、真实 UI 成员卡片计数、平台污染和冻结字段约束；工作流契约测试确保新回归加入实际 Meili CI 步骤。
- **全仓测试**：`bun run test` 为 7765 通过、20 失败、92 跳过，不是绿色。修改前一轮为 7748 通过、22 失败、85 跳过；最终失败名称没有新增，包含归档/重定向、内容存量断言与 OpenAPI 组件断言。另从保存的旧代码重跑失败文件，确认已有失败；不以失败数量下降代替测试质量结论。
- **类型/lint**：`bun run types:check`、`bun run lint`、`git diff --check` 通过；lint 保留仓库警告。运行环境 Node 22.16.0、Bun 1.3.14。浏览器为 HeadlessChrome 157（实际 UA 已留证），不是 Safari。
- **完整构建**：`VITE_DOCS_REGION=cn bun run build` 已执行。静态 payload、Markdown、应用构建与 7283 条预渲染完成，但最终 route-html 门禁在 `/zh-CN/api-reference/local-server-recording/java/legacy/classio-1-1agora-1-1recording-1-1common-1-1-common` 报缺少正文；原始代码同一路径同样失败。未开启 SPA fallback 绕过，不称完整生产构建通过。
- **全量搜索覆盖审计**：对原始与最终快照分别运行 `audit-cn-coverage.mjs`。两边 missingHtml、unknownRoutes、invalidIndexedAnchors、brokenTocTargets、genuineMissingToc、platformMetadataMismatch、wrongPanelAnchors、版本/退役范围和成员遗漏均为 0。两边均有 167 项 duplicateIdsAcrossPanels，逐项一致，完整审计仍失败；没有删除规则或豁免它们以激活索引。
- **链接**：原始全部查询结果 9689 个不同页面/锚点，最终 9722 个，物理 HTML 正文与目标 ID 检查均通过。44 条有目标命中的最终用例另逐条发起本地 HTTP 落地检查，全部 200 且正文/目标 ID 存在。未命中和负向用例单独留在表中。
- **真实浏览器**：本地静态应用＋真实 API handler＋本机索引。检查控制台搜索后点击、iOS 搜索后点击并切 Objective-C（符号可见）、RN 搜索后进入 React Native 正文及展开完整代码、C++/Java 导航词搜索后点击、在实现步骤预先选中 C# 后，分别从客户端 C++ / C++（全平台）搜索跳到真实 C++ 稳定锚点、Cmd+K 同时显示 Fcr API 与指南、ArrowDown/Enter 跳转并关闭弹窗。手机 390×844 通过实际原生产品筛选及“查看结果”得到控制台用量指南；桌面 1440×1000 与手机关键视图未见整页横向溢出。本地图片已实际查看。没有冒充 Safari、真实手机、SDK 运行或跨地域测试。

本地预览为 `http://127.0.0.1:3020`，最终 health/index revision 均配置为候选提交并与本地 prepare 回执核对。远端 PR 预览工作流状态与“接入最终中文索引的功能验收”不同：本轮没有证明远端预览使用这套隔离索引，不能引用工作流成功代替中文搜索验收。

正式站目前 health 仅 `{status:ok}`，搜索 `indexRevision:null`，无法核对静态站点、API 和索引的准确 SHA。没有修改正式站索引，也没有执行正式部署。发布需要从同一候选版本重新生成中文发布输入、导出、prepare、验证和 promote 索引，并部署对应 API；仅部署前端不能新增这些元数据和字段。

## 严格复审补正

新增验收逻辑由 TypeScript 直接调用真实 UI 呈现算法；Python 入口仅兼容转发到同一工具。平台约束沿用实际查询的别名、共享文档、类别产品和客户端 C++ 聚合规则，新增断言执行 requiredHash 与 forbiddenText。冻结矩阵的 4 条原始文字/符号告警都在两边保留；这不等于新增平台污染，也不把原始无效/过宽条件称为通过。后续 RESTful 字段检索/排序与深链在独立 PR 实施。

requiredHash 还覆盖“错误主链接＋正确折叠次章节”的反例：约束校验首个实际目标卡片的主点击地址，不以任意隐藏章节存在目标锚点判通过。
