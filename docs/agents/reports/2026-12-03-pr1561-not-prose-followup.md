# PR #1561：嵌套 not-prose 修复与待验收事项

日期：2026-12-03。跟踪入口：[PR #1561](https://github.com/AgoraIO/docs-portal/pull/1561)。工作文件验证对象为 `0eaee2db9cd4ccb05f17f115ee18f8239c37f789` 加本轮修复；原审核比较基线为 `62e04fea1ca8fd91a1e81a03041c1fb07041ad52`。PR 的原审核结果仍属于原提交。本记录不代表发布负责人接受遗留风险。

## 修复及回归范围

`src/styles/docs-composition-spacing.css` 的嵌套容器没有排除 `.not-prose`。Chrome 最小复现确认，自定义表格的中间段落上下 margin 从 0px 被改成 12px，首尾段落也受到间距及边界规则影响。

为八处嵌套容器选择器补上 `:not(:where(.not-prose, .not-prose *))`，覆盖内部间距、首尾段落/列表、列表项及图片。排除条件不增加选择器权重，普通表格、步骤、参数、返回值、页签与提示框继续使用既有组合间距。

回归包含：

- 使用实际生产 CSS 选择器匹配自定义表格、单元格、`.prose-no-margin`、步骤、参数、返回值、页签、提示框和折叠区域；保留普通表格作为正向对照。
- 中英文生产 MDX registry 各增加两个永久样例，覆盖自定义表格、步骤、单元格，以及组件自行设置的段落/列表首尾间距。
- Chrome 计算样式对照：旧规则的自定义中段为 `12px/12px`；修复后全部三段为 `0px/0px`；普通表格依次保持 `0/12px`、`12/12px`、`12/0px`。
- 对每种语言全部 41 个生产组合样例比较修改前后的规则匹配：八条规则只减少两个新增自定义 UI 样例中的匹配，原有 39 个样例的匹配集合不变，没有扩大命中范围。
- 新鲜编译的 CN/Global 样式下，中英文各在 390、1366、1440px、明暗两主题检查，共 12 个状态；自定义段落为 0px，组件自有段落/列表间距为 8px，页面无横向溢出。此静态样例不验证线上 hydration。

## 本轮验证

两个区域本轮构建准备记录的源码指纹一致：`b5a2ff7f833afa18d910c7d6875c8ad433210790d5e2036b20cc2705ccd3291f`。这与原提交历史报告的 `4287e35a…` 不同；旧报告不能认证本轮工作文件。

工具链：Node 26.13.0、Bun 1.4.4。最小复现使用本机 Chrome 158；本轮 Global 全量审计为 Chrome 158.0.8127.107。截图及原始数据只保存在忽略的 `.agent/artifacts/` 中。

| 检查 | 状态及限制 |
| --- | --- |
| 新增回归红绿验证 | 修复前因生产选择器命中自定义内容而失败；修复后专项 1 文件 / 3 项通过 |
| 双区域共享文件比较 | PASS，77 项文件/命令；比较了实际工作文件，包括 companion 原有本地修改 |
| 两个 checkout 的 `types:check` | PASS |
| 修改文件 Biome / `git diff --check` | PASS；不代表整个原 PR 的基线差异没有历史空格问题 |
| 双区域完整 `test:api-quality --testTimeout=30000` | 两个 checkout 均 FAIL（exit 1）：57 文件，866 项通过、2 项超时失败；失败为端点响应状态页签集成检查及中文代码页签内容扫描，未完成精确基线归因 |
| 中文标准 `qa:api --region cn --scope all` | INCOMPLETE：源码门禁 PASS，静态正文生成阶段主动停止，未取得本轮严格构建判定或浏览器结果；需先落实 24 页的内容/发布策略。原提交的标准构建 FAIL 仍仅作为历史证据 |
| Global 标准 `qa:api --region global --scope all` | PASS，exit 0：标准生产构建生成 2,131 份路由 HTML；all 浏览器门禁完成 442/442 页、3,414/3,414 状态，页面错误、探针问题及跨页代码框一致性问题均为 0。与原审核 inventory 相比，新增/删除均为 0 |
| 实际线上预览 | 本轮 HTTPS 连接在 15 秒超时；未验证真实资源交付与 hydration |

本轮证据位置：主 checkout 的 `.agent/artifacts/pr1561-review/not-prose-*`，companion 的 `.agent/artifacts/pr1561-not-prose/`。验证时主 checkout HEAD 为 `0eaee2db9`，companion HEAD 为 `c5b5f3edc`。companion 附带先前共享层修改和本轮三个共享文件的更新；验证身份同时包含上述源码指纹。修复提交后的 CI 与团队验收另行记录在 PR。

## 原审核中的 24 页内容清单

以下清单来自原提交 `0eaee2db9` 与基线 `62e04fea1` 的逐页对照。本轮中文标准预检未完成。19 页已有 `empty-source-body` 迁移声明，1 页未声明但源正文为空，4 页仅含历史锚点。内容/迁移负责人需要逐页确认应保留、补全还是停止发布；Portal 维护者据此落实校验，具名负责人均待指定。

| 分类 | 原审核路由 | 源文件 |
| --- | --- | --- |
| 已声明空源 | `/zh-CN/api-reference/local-server-recording/java/legacy/classio-1-1agora-1-1recording-1-1common-1-1-common` | [源文件](<../../../content/docs/zh-CN/api-reference/local-server-recording/java/legacy/(current)/classio-1-1agora-1-1recording-1-1common-1-1-common.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/local-server-recording/java/legacy/namespaceio-1-1agora-1-1recording-1-1common` | [源文件](<../../../content/docs/zh-CN/api-reference/local-server-recording/java/legacy/(current)/namespaceio-1-1agora-1-1recording-1-1common.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/rtc-server-sdk/cpp/classagora-1-1-optional` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc-server-sdk/cpp/(current)/classagora-1-1-optional.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/rtc-server-sdk/cpp/namespaceagora-1-1commons-1-1cjson` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc-server-sdk/cpp/(current)/namespaceagora-1-1commons-1-1cjson.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/rtc-server-sdk/cpp/namespaceagora-1-1internal` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc-server-sdk/cpp/(current)/namespaceagora-1-1internal.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/rtc-server-sdk/cpp/namespaceagora-1-1internal-1-1swappable-impl` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc-server-sdk/cpp/(current)/namespaceagora-1-1internal-1-1swappable-impl.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/rtc-server-sdk/cpp/namespaceagora-1-1media` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc-server-sdk/cpp/(current)/namespaceagora-1-1media.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/rtc-server-sdk/cpp/namespaceagora-1-1signaling` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc-server-sdk/cpp/(current)/namespaceagora-1-1signaling.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/rtc-server-sdk/cpp/namespacestd` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc-server-sdk/cpp/(current)/namespacestd.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/rtc-server-sdk/cpp/structagora-1-1in-place-t` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc-server-sdk/cpp/(current)/structagora-1-1in-place-t.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/rtc-server-sdk/cpp/structagora-1-1internal-1-1-copy-assignable` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc-server-sdk/cpp/(current)/structagora-1-1internal-1-1-copy-assignable.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/rtc-server-sdk/cpp/structagora-1-1internal-1-1-copy-constructible` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc-server-sdk/cpp/(current)/structagora-1-1internal-1-1-copy-constructible.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/rtc-server-sdk/cpp/structagora-1-1internal-1-1-move-assignable` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc-server-sdk/cpp/(current)/structagora-1-1internal-1-1-move-assignable.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/rtc-server-sdk/cpp/structagora-1-1internal-1-1-move-constructible` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc-server-sdk/cpp/(current)/structagora-1-1internal-1-1-move-constructible.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/rtc-server-sdk/java/namespaceio-1-1agora-1-1rtc` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc-server-sdk/java/(current)/namespaceio-1-1agora-1-1rtc.mdx>) |
| 仅历史锚点 | `/zh-CN/api-reference/rtc/csharp-windows/device-management/mobile-camera` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc/csharp-windows/(current)/device-management/mobile-camera.mdx>) |
| 仅历史锚点 | `/zh-CN/api-reference/rtc/csharp-windows/play/rhythmplayer` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc/csharp-windows/(current)/play/rhythmplayer.mdx>) |
| 仅历史锚点 | `/zh-CN/api-reference/rtc/csharp-windows/video/video-prenpro/face-detection` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc/csharp-windows/(current)/video/video-prenpro/face-detection.mdx>) |
| 仅历史锚点 | `/zh-CN/api-reference/rtc/harmonyos/class-musiccollection` | [源文件](<../../../content/docs/zh-CN/api-reference/rtc/harmonyos/(current)/class-musiccollection.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/whiteboard/whiteboard-sdk/android/dir-243a4ba6b4f893d71afbb5a3e90552fa` | [源文件](<../../../content/docs/zh-CN/api-reference/whiteboard/whiteboard-sdk/android/(current)/dir-243a4ba6b4f893d71afbb5a3e90552fa.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/whiteboard/whiteboard-sdk/android/dir-340c0ffa940b473f799cd5b0c256e868` | [源文件](<../../../content/docs/zh-CN/api-reference/whiteboard/whiteboard-sdk/android/(current)/dir-340c0ffa940b473f799cd5b0c256e868.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/whiteboard/whiteboard-sdk/android/dir-4e254d624c24658fbc5d27800386d172` | [源文件](<../../../content/docs/zh-CN/api-reference/whiteboard/whiteboard-sdk/android/(current)/dir-4e254d624c24658fbc5d27800386d172.mdx>) |
| 已声明空源 | `/zh-CN/api-reference/whiteboard/whiteboard-sdk/android/dir-b8989817a9fe3fd6f75fb81e8578f096` | [源文件](<../../../content/docs/zh-CN/api-reference/whiteboard/whiteboard-sdk/android/(current)/dir-b8989817a9fe3fd6f75fb81e8578f096.mdx>) |
| 未声明空源 | `/zh-CN/realtime-media/danmaku/reference/release-notes` | [源文件](<../../../content/docs/zh-CN/realtime-media/danmaku/reference/release-notes.mdx>) |

对仅含历史锚点的页面，迁移决定需要保留已有入站链接目标；停止发布或改为跳转前，应明确具体目标。这里没有替内容负责人改变源语义或添加构建豁免。

## 遗留项归属与放行条件

以下列出 [API reference quality 合同](../../api-reference-quality.md)中的责任角色。查询时 PR #1561 的 Assignees 与 Review requests 均为空，仓库未提供 CODEOWNERS；实际具名负责人尚待团队指定。

历史迁移问题 [#727](https://github.com/AgoraIO/docs-portal/issues/727)、[#835](https://github.com/AgoraIO/docs-portal/issues/835) 和锚点兼容问题 [#708](https://github.com/AgoraIO/docs-portal/issues/708) 曾指派给 `@shczhen`，目前均已关闭。#727 曾采用省略真正无正文页面并清理导航的处理；#708 则保留必要的历史锚点。它们提供源策略与历史责任联系，不代表该人员已经认领本轮 24 页或放行决定。当前统一跟踪入口仍为 PR #1561，后续具体 Issue 与认领待团队确认。

| 遗留项 | 责任角色 / 具名状态 | 放行条件 |
| --- | --- | --- |
| 中文 24 个空正文页及标准构建 | API 内容/迁移负责人决定源内容与发布语义，Portal 维护者落实严格构建校验；历史迁移联系为 `@shczhen`（#727/#835），本轮认领待确认 | 明确逐页保留、补全或停止发布策略，恢复标准构建；不能用假正文、全局 fallback 或浏览器诊断 PASS 替代 |
| POST badge 异步测试竞态 | Portal 测试维护者；待指定 | 采用可复现的等待方式且保留方法、颜色和位置断言，取得新候选真实 CI 结果；原记录中的补丁仅为本地建议 |
| 本轮完整回归的超时/失败 | Portal 测试维护者；待指定 | 对具体失败给出修复或精确基线对照；未经对照不标记为基线问题 |
| 历史命名锚点首屏原生滚动偏移的基线缺口 | Portal 维护者与独立验收人；历史锚点兼容联系为 `@shczhen`（#708），本轮认领待确认 | 对 name/id 旧锚点保留真实首屏进入和 sticky 导航偏移的基线/候选对照 |
| Safari、真实触屏、实际预览 hydration | 与实现者不同的人工验收人；待指定 | 按 API reference quality 合同记录用例、版本、视口、主题、实际交互结果；不可用项需由发布负责人明确处理 |
| 内容语义及最终发布决定 | API 内容负责人 / 发布负责人；均待指定 | 具名记录 ACCEPT、REQUEST CHANGES 或 ACCEPT WITH EXPLICIT DEFERRALS，并逐项说明延期影响与理由 |

**当前建议维持暂缓合并（HOLD_MERGE / REQUEST CHANGES）。** P2 的本地修复不等于发布验收完成。此前中文 5,301 页 / 52,342 状态的浏览器诊断、Global 442 页 / 3,414 状态的 CI 仅保留为原提交的历史证据。尚无独立人工验收或发布负责人的具名放行决定。
