# 2026-12-09 搜索 100 条固定查询差分复测

本次重新执行原 50 条，并在查询前另行固定 50 条不同输入；补跑现有 34 条 REST/字段查询。所有 before/fixed 的原始 API 页均为本次新采集，没有把昨日结果冒充新运行。

新增集合是根据维护内容、SDK 定义和产品目录选出的**代表性样本**，不是新抽取的线上真实搜索日志。原 50 条仍保持历史来源标签：24 条历史关键词、2 条历史导航场景，其余代表性样本。新增集合在 `2026-12-09T02:49:27Z` 固定，之后未删除、替换失败用例或改变预期。

## 主要结论

| 集合 | 正向目标命中 before → fixed | 目标第 1 张 before → fixed | 分类约束失败 before → fixed |
| --- | --- | --- | --- |
| original-50 | 33/47 → 33/47 | 20 → 20 | 2 → 2 |
| expanded-50 | 50/50 → 50/50 | 47 → 47 | 0 → 0 |
| rest-34 | 26/34 → 34/34 | 18 → 30 | 3 → 0 |

原 100 条中的正向用例为 97 条，另 3 条是负向约束。before/fixed 均命中 83/97；新增 50 条中 47 条第 1 张、49 条前 3 张、50 条前 10 张。原 50 条仍有 14 条缺失及两条 #1594 约束失败，不能称 100/100 通过。

新增用例 `expanded-11-rtmp-gateway` 揭示 PR 初始版本的一条真实降排：`RTMP 网关 RESTful`，RTMP 网关 / 技术文档 / 全平台，指南「调用 RTMP 网关 RESTful API」从基线第 1 张降到第 3 张。内容记录完全相同，API 返回的章节排名也已下降，排除了内容变化和 UI 合并原因；解析器删除 `RESTful` 后扩大了查询范围（19 → 54 条）。

本轮补丁让技术文档、FAQ 保留 REST 主题词，API/全部分类继续识别 REST 语法；显式平台筛选和普通平台词解析保留。使用通用分类语义，没有查询词或页面特判。补丁提交 `1ffdf2a6199242d90a5f45a47f9a3cbcbcb8228f` 后，该指南恢复第 1 张。针对 resolver 和真实 API handler 的新测试先失败（4 项）再通过（连同既有测试，3 文件 202 项通过）。

在原 50、新增 50 和补测 REST 34 的冻结目标中，最终没有目标丢失或排名下降；该结论仅覆盖冻结目标、明确约束及已遍历窗口。**这不等于完整字段定位验收通过**：下面另列新发现的重复字段 ID，PR 仍应保持草稿。

## 版本与可比性

| 层 | before | PR 初始观测 | fixed |
| --- | --- | --- | --- |
| 查询代码 | `ee390a0c506c17a7abad8fe668e5c2885fb5262d` | `58c5b64717315a24fb6fd34b5424e86c3eb6de77` | `1ffdf2a6199242d90a5f45a47f9a3cbcbcb8228f` |
| 内容源 | 同一维护内容；基线与 PR 均未改内容 | 同左 | 同左 |
| 索引 revision | `ee390a0c506c17a7abad8fe668e5c2885fb5262d` | `0e1b47bf8d2aa7ee7e9b52e23b18127e50e00bf2` | 同 PR 初始索引 |
| 索引 checksum | `6bdad5d6abd090d3ec11c32cf6010f55fa873319029d14398526c896182f54ef` | `104619445a9ae77cc860ada006f2f31801c08a224f4d5d7479882c3c319592d9` | 同左 |
| 记录 / 页面 | 101217 / 6510 | 103523 / 6510 | 同左 |
| 记录文件 SHA-256 | `4550fc8df9c37a74671186feffaa6b72a4f7e6be39438dbf86205a8fa2a21328` | `aaccefbd4d25012983b0c326ff5a05048b59f81d6edf25cdda1f692be6def4a0` | 同左 |

本轮重启本地 Meilisearch 1.12.8，并读取实际 `_docs_release` revision/checksum/count，逐项匹配保存的 receipt；额外核对索引物理总数为 count + 1（内部版本记录）。复用经核对的隔离索引，没有重建或提升生产索引。补丁仅改变查询解释/文档卡片选择，不改变索引字段生成或内容。

运行时 Node 26.13.0 / Bun 1.4.4；before/fixed 分别绑定 3045/3047 独立端口，使用各自源码 handler。基线工作树只有既有生成时间清单差异，查询/内容文件无变更。此前错误的 3021 基线未使用。构建后的 Node 服务在 3048 再跑 84 + 50，目标排名、目标命中、分类约束、全部返回 URL、章节元数据和总数均与源码服务一致。

原 50 仍与修改前保存的集合逐项 deep-equal。本轮原 50 文件 SHA-256 `a61893a979abf1e177bdb78788131b28c2d44b15560b99f11c4959fd8c57c2a4`（增加来源说明的包装，case 未变）；新增 50 文件 SHA-256 `064d66977462f92d441ebaf5b92bb2dfa6a5c6d8dc4cd1a7037652f5a1af7c11`。

## 覆盖与口径

新增 50 条含 36 条技术文档、12 条 API、2 条 FAQ；包含概览/场景导航、快速开始、集成、鉴权、安全、优化、最佳实践、发版说明、计费、下载、开发工具、REST 操作、SDK 方法/函数/类型。补测 34 条覆盖 HTTP 路径、字段名和完整字段路径。

新增集合覆盖记录中全部 **40 个主产品/内容域**：37 个产品/方案域及 introduction/reference/overview 三个通用内容域。当前产品菜单 36 项中，35 项有本地内部记录，均已抽样；云市场（marketplace）没有本轮 CN 内部记录，标为未测，不能计为已覆盖。content-moderation 和历史 multi-usecase 记录也纳入；后者仍被独立覆盖审计认定为符合当前链接/发布契约。

introduction/reference/overview 是内容归属，不是有效产品筛选，服务会去掉这些旧参数。CSV 同时列出请求参数和归一化后的有效筛选，避免把它们误报为已验证的产品隔离。其余产品使用真实产品筛选。

合计 100 条明确筛选涉及 Android、iOS、macOS、Web、Windows、Unity、Flutter、React Native、客户端/服务端 C++、C、C#、Java、Python、Swift、REST 和控制台等 18 个值。HarmonyOS、React、设备端、Electron、Unreal、Blueprint、小程序、智能硬件分类没有独立固定查询，不能声明平台全覆盖；全量元数据审计不替代交互查询。英文/Global 和外部 IM 等站点也未纳入本轮 100 条。

每条按冻结的相关页面/SDK 定义判断主点击命中，排名来自真正 UI 的跨页合并和卡片函数，不使用章节序号代替卡片排名。字段要求主链接对应同页、同字段路径及范围；CSV 另列整页排名，基线整页可命中不等于字段定位命中。预期相关性说明来自维护的页面/定义，未给所有非目标结果逐条人工评分。

[100 条逐目标 CSV](2026-12-09-search-100-query-diff.csv) 包括查询、请求与有效筛选、目标及相关性、before / PR 初始 / fixed 排名、实际链接、返回分类元数据、约束明细、链接检查和索引版本。[REST 34 条补测 CSV](2026-12-09-rest-34-query-diff.csv) 为 35 个目标（maxIdleTime 有两个）。泛搜 `start` 仍触及 500 页窗口，只对该窗口声明结果。

## 链接、锚点与全量文档覆盖

before/fixed 的原 100 条分别检查 14142 条已返回主/折叠链接；补测 REST 34 分别检查 11029 / 11915 条。合计 51228 次路由、正文及 ID 存在性检查，没有缺页、缺正文或不存在的 anchor。另保留 PR 初始阶段检查，三阶段合计 65405 次。**ID 存在不代表唯一，也不替代展开和视口检查。**

独立全量覆盖审计：before/fixed 均为 7211 条 CN 构建路由、7204 条 sitemap 发布路由、6510 个索引页面。未索引归因均相同：7 条未发布、452 条不符合导航规则、203 条由平台变体替代、9 条产品排除、30 条空正文/纯目录；30 条均匹配明确的 non-text 例外，无未解释的 eligibleWithoutRecords。索引页不存在缺 HTML、未知路由、错误 ID、缺 TOC、平台元数据错误或错误发布版本。

覆盖审计仍有 **167 条跨平台重复 ID**，before/fixed 数组逐项相同。另有 legacy `<a id>` 与紧邻同名标题共用 ID，例如新增 `expanded-43-rtc` 的 `createMicrophoneAudioTrack`；这条主链接的两个节点在基线和候选都存在，应保留重复 ID 限制，不能称唯一锚点通过。

**新增字段定位缺陷（未修复，阻断相应字段的完整验收）**：

- `/api-reference/api-ref/cloud-transcoding/template-create`
- `/api-reference/api-ref/cloud-transcoding/template-query`

两个接口的成功响应和隐藏的“非 200”响应为 `status` 生成了相同 `response-200-application-json-field-…` ID。候选 HTML 每页同一字段 ID 出现两次，基线没有这些新字段 ID。`rest-05` 的新返回链接暴露此问题；不能把它归入既有 167 条债务。定位范围未区分响应面板，需在共享 OpenAPI 字段范围生成/渲染层修复，并补充成功/非成功响应的独立字段测试及双区渲染验收。未修改源 OpenAPI 的字段语义，也未通过删除用例、隐藏结果或放宽唯一 ID 检查消除报告。

`rest-14` 新返回的 PPT `ISlideConfig` ID 也是重复的，但 before HTML 中已有相同的紧邻空 anchor + 标题，属于新增暴露的历史问题；区别于上述新增字段 ID。

## 检查与交互

- `bun run test`：6 文件失败、473 文件通过、3 跳过；8 项失败、7798 项通过、94 跳过。失败身份与此前干净基线相同：3 项历史档案、API 标题、PR285 内容、RTM 小程序入口、SDK 目录、搜索工作流超时；不标绿。
- `bun run types:check`：通过。
- `bun run lint`：通过，仍有既有提示。
- 新增回归涉及的 3 文件 202 项：通过。
- CN `DOCS_BUILD_TARGET=service vite build`：通过；构建服务 134 条交叉回放一致。
- 本地 `agent-browser` 在保留的已验静态页面构建 + 当前 API 下确认 RTMP 目标为第一张，实际点击后 URL 和 h1 正确。CLI 的 URL 等待发生 daemon busy/read 重试失败；独立 get URL 和标题读取成功，不能当应用失败，也不将返回/刷新和移动端计为本轮通过。

此次未重建整站静态 HTML/JS，也未重跑双区 `all` 或 Safari/实机。静态链接/浏览器检查引用原验收的 renderer 检查点 `0e1b47bf8`，搜索服务为本轮 fixed 代码。新 presentation 单行使用分类语义的变化已通过纯函数/全量测试；尚无其全新静态前端构建交互证据。此前 CN 完整构建缺历史 Java HTML 的 INCOMPLETE 结论继续保留。

## 本地、预览、线上

本地是本次受控 before/fixed 对照；未把其它 PR 或未知线上部署当基线。

2026-12-09 重新只读访问生产：`/api/health` 仅返回 `status:ok`；6 条报告字段查询均重新采集，`indexRevision:null`。线上仍返回接口整页链接，没有本 PR 的字段 ID。无法识别线上应用或索引版本，不能声称本 PR 已在线修复。

PR #1621 先前预览作业成功，但本次稳定预览和不可变预览 URL 的访问均超时，未验证预览版本、区域和索引。本轮没有生产部署或索引提升。

原始 API 页、版本回执、覆盖/重复 ID 证据、日志和比较 JSON 保存在忽略目录 `.agent/artifacts/search-retest-20261209/`。本报告不替代 API 负责人、独立人工和发布负责人签字；重复字段 ID 及原 50 既有缺陷仍须处理。

## 原 50 条逐项结果

`—` 表示负向约束；“未命中”仅对冻结目标，非没有任何结果。排名列为主点击卡片排名。

| ID | 查询 | 产品 / 平台 / 类型 | before | fixed | 约束 |
| --- | --- | --- | --- | --- | --- |
| console-1 | 实名认证 | console / 全部 / docs | 未命中 | 未命中 | 通过 |
| console-2 | 管理成员和角色 | console / 全部 / docs | 未命中 | 未命中 | 通过 |
| console-3 | 管理鉴权方式 | console / 全部 / docs | 未命中 | 未命中 | 通过 |
| console-4 | Token 校验 | console / 全部 / docs | 未命中 | 未命中 | 通过 |
| console-5 | 查看用量 | console / 全部 / docs | 未命中 | 未命中 | 通过 |
| console-6 | 使用声网控制台 | console / 全部 / docs | 未命中 | 未命中 | 通过 |
| console-general | 实名认证 | 全部 / general / docs | 未命中 | 未命中 | 通过 |
| console-isolation | 产品简介 | console / 全部 / docs | — | — | 通过 |
| meeting-guide-symbol | FcrUISceneItem | meeting / ios / docs | 未命中 | 未命中 | 通过 |
| meeting-api-symbol | FcrUISceneItem | meeting / ios / api | 1 | 1 | 通过 |
| rtm-rn-quickstart | 快速开始 | rtm / rn / docs | 未命中 | 未命中 | 通过 |
| rtm-rn-login | login | rtm / rn / docs | 1 | 1 | 通过 |
| server-nav-cpp | API 概览 | rtc-server-sdk / cpp / api | 未命中 | 未命中 | 通过 |
| server-nav-java | API 概览 | rtc-server-sdk / java / api | 未命中 | 未命中 | 通过 |
| 1594-join-client-cpp | joinChannel | rtc / client-cpp / api | 1 | 1 | 通过 |
| 1594-join-cpp-all-platforms | joinChannel | rtc / cpp-all-platforms / api | 1 | 1 | 通过 |
| 1594-join-windows | joinChannel | rtc / windows / api | 1 | 1 | 通过 |
| 1594-rtm-client | RtmConfig | rtm / client-cpp / api | 1 | 1 | 通过 |
| 1594-server-isolation | RtmConfig | 全部 / cpp / api | — | — | 通过 |
| 1594-raw-audio | registerAudioFrameObserver | rtc / client-cpp / docs | 1 | 1 | 通过 |
| 1594-media-relay | startOrUpdateChannelMediaRelay | rtc / cpp-all-platforms / docs | 1 | 1 | 通过 |
| 1594-windows-enum | LOCAL_VIDEO_STREAM_REASON | rtc / windows / api | 1 | 1 | 失败（同基线） |
| 1594-windows-restriction | mediaProjection | rtc / windows / api | — | — | 失败（同基线） |
| 1594-mixed-cpp | 极速直播 | rtc / client-cpp / docs | 3 | 3 | 通过 |
| 1594-mixed-csharp | 极速直播 | rtc / csharp / docs | 未命中 | 未命中 | 通过 |
| 1594-server-positive | createAgoraService | rtc-server-sdk / cpp / api | 1 | 1 | 通过 |
| keyword-01 | 美颜 | 全部 / 全部 / docs | 1 | 1 | 通过 |
| keyword-02 | 屏幕共享 | 全部 / 全部 / docs | 1 | 1 | 通过 |
| keyword-03 | 降噪 | 全部 / 全部 / docs | 1 | 1 | 通过 |
| keyword-04 | 水印 | 全部 / 全部 / api | 308 | 308 | 通过 |
| keyword-05 | joinChannel | 全部 / 全部 / docs | 5 | 5 | 通过 |
| keyword-06 | token | 全部 / 全部 / docs | 1 | 1 | 通过 |
| keyword-07 | 大小流 | 全部 / 全部 / docs | 5 | 5 | 通过 |
| keyword-08 | 日志 | 全部 / 全部 / docs | 22 | 22 | 通过 |
| keyword-10 | 录制 | 全部 / 全部 / api | 未命中 | 未命中 | 通过 |
| keyword-11 | rtm | 全部 / 全部 / docs | 1 | 1 | 通过 |
| keyword-12 | startOrUpdateChannelMediaRelay | 全部 / 全部 / docs | 2 | 2 | 通过 |
| keyword-13 | 云端转码 | 全部 / 全部 / docs | 1 | 1 | 通过 |
| keyword-14 | simulcast | 全部 / 全部 / docs | 3 | 3 | 通过 |
| keyword-15 | 生成token | 全部 / 全部 / docs | 50 | 50 | 通过 |
| keyword-18 | audioScenario | 全部 / 全部 / api | 7 | 7 | 通过 |
| keyword-19 | onConnectionStateChanged | 全部 / 全部 / docs | 1 | 1 | 通过 |
| keyword-21 | 直播 | 全部 / 全部 / docs | 2 | 2 | 通过 |
| keyword-22 | createClient | 全部 / 全部 / api | 2 | 2 | 通过 |
| keyword-23 | enableAudioVolumeIndication | 全部 / 全部 / docs | 1 | 1 | 通过 |
| keyword-24 | onAudioVolumeIndication | 全部 / 全部 / api | 1 | 1 | 通过 |
| keyword-26 | setAudioProfile | 全部 / 全部 / docs | 2 | 2 | 通过 |
| keyword-27 | setupRemoteVideo | 全部 / 全部 / api | 4 | 4 | 通过 |
| keyword-28 | 屏幕共享 JavaScript | 全部 / 全部 / docs | 1 | 1 | 通过 |
| keyword-30 | RTC | 全部 / 全部 / docs | 未命中 | 未命中 | 通过 |

## 新增 50 条逐项结果

| ID | 查询 | 产品 / 平台 / 类型 | before | PR 初始 | fixed | 约束 |
| --- | --- | --- | --- | --- | --- | --- |
| expanded-01-conversational-ai | ASR 热词 | conversational-ai / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-02-device-kit | R1 Demo | device-kit / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-03-analytics | 数据洞察 Plus | analytics / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-04-cloud-recording | 停止云端录制 | cloud-recording / restful / api | 1 | 1 | 1 | 通过 |
| expanded-05-transcoding | 转码服务状态 | transcoding / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-06-console | 创建项目 | console / restful / api | 1 | 1 | 1 | 通过 |
| expanded-07-media-pull | 集成检查清单 | media-pull / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-08-media-push | SEI 信息 | media-push / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-09-ppt-transcoding | PPT 转码 | ppt-transcoding / 全部 / docs | 2 | 2 | 2 | 通过 |
| expanded-10-rtc | 媒体流加密 | rtc / macos / docs | 1 | 1 | 1 | 通过 |
| expanded-11-rtmp-gateway | RTMP 网关 RESTful | rtmp-gateway / 全部 / docs | 1 | 3 | 1 | 通过 |
| expanded-12-rtm | 收发消息 | rtm / swift / docs | 1 | 1 | 1 | 通过 |
| expanded-13-speech-to-text | 客户端 实时转录 | speech-to-text / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-14-voip-call | HTTP 基础认证 | voip-call / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-15-whiteboard | 服务端 API 生成 Token | whiteboard / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-16-local-server-recording | 单流录制 合流录制 | local-server-recording / java / docs | 1 | 1 | 1 | 通过 |
| expanded-17-meeting | HTTP Token 认证 | meeting / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-18-art-class | 明暗校正 | art-class / android / docs | 1 | 1 | 1 | 通过 |
| expanded-19-online-ktv | 歌词打分 | online-ktv / ios / docs | 1 | 1 | 1 | 通过 |
| expanded-20-online-music-class | 鱼眼镜头 | online-music-class / ios / docs | 1 | 1 | 1 | 通过 |
| expanded-21-one-to-one-live | 计费策略推荐 | one-to-one-live / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-22-rtc-server-sdk | 发版说明 | rtc-server-sdk / python / docs | 1 | 1 | 1 | 通过 |
| expanded-23-rtsa | RDT 通道 | rtsa / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-24-teleoperation | Linux 设备端 | teleoperation / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-25-introduction | 声网 CLI | introduction / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-26-content-moderation | 网易易盾 音频审核 | content-moderation / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-27-overview | 解决方案 | overview / 全部 / docs | 9 | 9 | 9 | 通过 |
| expanded-28-status-page | 健康看板 | status-page / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-29-reference | 账单 结算 账户冻结 | reference / 全部 / faq | 1 | 1 | 1 | 通过 |
| expanded-30-chatroom | 声动语聊 常见问题 | chatroom / 全部 / faq | 1 | 1 | 1 | 通过 |
| expanded-31-breakout-classroom | 集成注意事项 | breakout-classroom / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-32-digital-learning | 专递课堂 | digital-learning / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-33-game-voice | 优化游戏语音 | game-voice / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-34-multi-usecase | 下载 | multi-usecase / android / docs | 1 | 1 | 1 | 通过 |
| expanded-35-one-to-one-classroom | 方案介绍 | one-to-one-classroom / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-36-showroom | 字节火山美颜 | showroom / android / docs | 1 | 1 | 1 | 通过 |
| expanded-37-small-classroom | 小班课 | small-classroom / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-38-smart-camera | Amazon Alexa | smart-camera / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-39-smart-doorbell | Google Assistant | smart-doorbell / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-40-smart-watch | 构建智能手表 | smart-watch / 全部 / docs | 1 | 1 | 1 | 通过 |
| expanded-41-rtc | enableLocalVideo | rtc / android / api | 1 | 1 | 1 | 通过 |
| expanded-42-rtc | enableAudio | rtc / ios / api | 1 | 1 | 1 | 通过 |
| expanded-43-rtc | createMicrophoneAudioTrack | rtc / web / api | 2 | 2 | 2 | 通过 |
| expanded-44-rtc | CreateAgoraRtcEngine | rtc / unity / api | 1 | 1 | 1 | 通过 |
| expanded-45-rtc | RtcEngineEventHandler | rtc / flutter / api | 1 | 1 | 1 | 通过 |
| expanded-46-rtc | RtcEngineContext | rtc / react-native / api | 1 | 1 | 1 | 通过 |
| expanded-47-whiteboard | joinRoom | whiteboard / web / api | 1 | 1 | 1 | 通过 |
| expanded-48-rtm | logout | rtm / client-cpp / api | 1 | 1 | 1 | 通过 |
| expanded-49-rtsa | agora_rtc_init | rtsa / c / api | 1 | 1 | 1 | 通过 |
| expanded-50-rtc-server-sdk | AgoraService | rtc-server-sdk / python / api | 1 | 1 | 1 | 通过 |

## 产品/内容域覆盖矩阵

| 产品/内容域 | 记录 | 页面 | 本轮用例 |
| --- | --- | --- | --- |
| analytics | 403 | 30 | expanded-03-analytics |
| art-class | 419 | 23 | expanded-18-art-class |
| breakout-classroom | 57 | 4 | expanded-31-breakout-classroom |
| chatroom | 237 | 26 | expanded-30-chatroom |
| cloud-recording | 1279 | 71 | expanded-04-cloud-recording |
| console | 74 | 11 | console-1, console-2, console-3, console-4, console-5, console-6, console-isolation, expanded-06-console |
| content-moderation | 145 | 9 | expanded-26-content-moderation |
| conversational-ai | 1663 | 73 | expanded-01-conversational-ai |
| device-kit | 44 | 3 | expanded-02-device-kit |
| digital-learning | 59 | 6 | expanded-32-digital-learning |
| game-voice | 93 | 15 | expanded-33-game-voice |
| introduction | 300 | 22 | expanded-25-introduction |
| local-server-recording | 1633 | 140 | expanded-16-local-server-recording |
| media-pull | 188 | 20 | expanded-07-media-pull |
| media-push | 425 | 27 | expanded-08-media-push |
| meeting | 175 | 20 | meeting-guide-symbol, meeting-api-symbol, expanded-17-meeting |
| multi-usecase | 18 | 6 | expanded-34-multi-usecase |
| one-to-one-classroom | 54 | 4 | expanded-35-one-to-one-classroom |
| one-to-one-live | 554 | 47 | expanded-21-one-to-one-live |
| online-ktv | 1091 | 71 | expanded-19-online-ktv |
| online-music-class | 295 | 19 | expanded-20-online-music-class |
| overview | 9 | 2 | expanded-27-overview |
| ppt-transcoding | 139 | 14 | expanded-09-ppt-transcoding |
| reference | 121 | 12 | expanded-29-reference |
| rtc | 76053 | 4263 | 1594-join-client-cpp, 1594-join-cpp-all-platforms, 1594-join-windows, 1594-raw-audio, 1594-media-relay, 1594-windows-enum, 1594-windows-restriction, 1594-mixed-cpp, 1594-mixed-csharp, expanded-10-rtc, expanded-41-rtc, expanded-42-rtc, expanded-43-rtc, expanded-44-rtc, expanded-45-rtc, expanded-46-rtc |
| rtc-server-sdk | 3811 | 275 | server-nav-cpp, server-nav-java, 1594-server-positive, expanded-22-rtc-server-sdk, expanded-50-rtc-server-sdk |
| rtm | 4813 | 354 | rtm-rn-quickstart, rtm-rn-login, 1594-rtm-client, expanded-12-rtm, expanded-48-rtm |
| rtmp-gateway | 389 | 30 | expanded-11-rtmp-gateway |
| rtsa | 582 | 56 | expanded-23-rtsa, expanded-49-rtsa |
| showroom | 308 | 34 | expanded-36-showroom |
| small-classroom | 54 | 4 | expanded-37-small-classroom |
| smart-camera | 53 | 8 | expanded-38-smart-camera |
| smart-doorbell | 53 | 9 | expanded-39-smart-doorbell |
| smart-watch | 27 | 6 | expanded-40-smart-watch |
| speech-to-text | 277 | 26 | expanded-13-speech-to-text |
| status-page | 30 | 3 | expanded-28-status-page |
| teleoperation | 80 | 9 | expanded-24-teleoperation |
| transcoding | 414 | 21 | expanded-05-transcoding |
| voip-call | 199 | 14 | expanded-14-voip-call |
| whiteboard | 6943 | 723 | expanded-15-whiteboard, expanded-47-whiteboard |
| marketplace | 0 | 0 | 未覆盖（无 CN 内部记录） |
