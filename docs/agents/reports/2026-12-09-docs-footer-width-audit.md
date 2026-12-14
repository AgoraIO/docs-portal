# PR #1561 后的正文与页尾宽度排查

日期：2026-12-09。检查基点：`dbb95d0a0180cff32a5b964942d30ebafa37854c`，最新 `origin/main`，包含已合并的 [PR #1561](https://github.com/AgoraIO/docs-portal/pull/1561)（合并提交 `9c0ba9c81631e54eb80d5b43aa095aa32bcbd515`）。工作分支：`codex/docs-width-audit`。

最初完成诊断，用户随后要求修订。以下排查数据为修复前基线；修复与验证记录见文末。文档正文没有修改。

## 现象和已确认原因

用户截图的 FAQ 占满正文画布，下方分隔线、反馈框及上一篇／下一篇卡片却提前结束。它们与正文左侧对齐，右侧留下明显空白。

1920px 视口下，中英文计费说明均实测：正文左边界 490.5px、右边界 1450.5px、宽 960px；页尾左边界相同、右边界 1290.5px、宽 800px；右侧差 160px。反馈框和翻页区都继承这 800px 的父容器。

原因是同一文档页面同时使用了两个不同的宽度变量：

- `src/components/docs-shell/DocsContent.tsx:311` 已使用 `--docs-content-max`。
- `src/styles/docs-layout.css:2` 将该变量设为 800px，1400px 起改为 960px。
- `src/components/docs-shell/DocsMainColumn.tsx:91` 的普通页尾仍使用 `--content-max`。
- `src/styles/app.css:211` 和 `src/styles/app.zh-cn.css:218` 中，旧变量仍固定为 800px。

对比 #1561 合并前的实现，页尾原本就使用旧变量；该 PR 扩宽正文时遗漏了页尾，并非计费说明的内容或 Accordion 引入了额外列。

因果验证：在浏览器中仅临时把页尾的 `max-width` 改为 `var(--docs-content-max)`，立即得到正文 960px、页尾 960px、右边界差 0；重新加载后恢复 960px／800px／160px。没有修改父容器、内边距或内容。临时修改未写入源码。

## 全局源码排查

检查共享布局、两套地区样式、正文渲染入口、页尾及反馈组件，并扫描中英文全部 8,095 个 `.md`／`.mdx` 文件的限宽声明。

生产源码中对旧变量的引用只剩两套样式的变量定义和 `.prose` 默认宽度，以及普通页尾。正文两个 `.prose` 入口都显式使用 `max-w-none`，实测计算值为 `none`，没有再被旧 800px 上限限制。

排除代码围栏中的示例后，内容限宽扫描得到 15 条候选：8 条为图片的指定尺寸及 `maxWidth: '100%'`，7 条为 API 参数或正文中的 `maxWidth` 名称；未发现内容中复制旧画布变量的另一处遗漏。该扫描用于发现可疑声明，不等同于逐页浏览所有内容。

另检查了页头标题组的 `max-w-4xl`、摘要及目录组件说明文字的 `max-w-2xl/3xl`、搜索弹窗、OpenAPI 示例栏和自定义 `not-prose` 组件。这些是局部文本或独立界面的限宽，没有证据表明它们与本次页尾容器遗漏相同，不建议统一批量放宽。

## 浏览器测量

使用本地最新 main 的真实页面与生产组件：Global 服务 `127.0.0.1:3107`，CN 服务 `127.0.0.1:3108`；Chrome 158 无头浏览器、浅色、DPR 1。宽度为 390、768、1024、1280、1366、1399、1400、1440、1536、1920px，高度均为 1080px。

18 个代表页面完成 180 个状态。12 个普通布局页面在 1400px 起发生右边界差异，共 48 个失配状态；6 个全宽页面没有此差异。所有完成状态均未测得整页横向溢出。

下表宽度为 1920px 视口下的测量结果；路径使用各站实际可访问的本地路径。

| 地区 | 页面路径 | 正文／页尾宽度 | 结论 |
| --- | --- | --- | --- |
| Global | `/en/ai/reference/pricing` | 960／800px | 同类遗漏 |
| Global | `/en/ai/get-started/quickstart` | 960／800px | 同类遗漏 |
| Global | `/en/introduction/projects` | 960／800px | 同类遗漏 |
| Global | `/en/ai/release-notes` | 960／800px | 同类遗漏 |
| Global | `/en/api-reference/api-ref/signaling/android` | 960／800px | 同类遗漏 |
| Global | `/en/introduction` | 960／800px | 同类遗漏；英文介绍入口使用普通布局 |
| Global | `/en/api-reference/api-ref/conversational-ai/join` | 1180／1180px | OpenAPI 全宽布局对齐 |
| Global | `/en/api-reference` | 1180／1180px | 隐藏目录的全宽布局对齐 |
| Global | `/en/api-reference/faq` | 1180／1180px | 隐藏目录的全宽布局对齐 |
| CN | `/ai/reference/pricing` | 960／800px | 与用户截图相同 |
| CN | `/ai/get-started/quick-start` | 960／800px | 同类遗漏 |
| CN | `/introduction/quickstart` | 960／800px | 同类遗漏 |
| CN | `/ai/release-notes` | 960／800px | 同类遗漏 |
| CN | `/api-reference/rtc/electron/class-rtcengineconfig` | 960／800px | 生成式 API 声明页同样受影响 |
| CN | `/realtime-media/rtc/reference/downloads` | 960／800px | 平台下载页同样受影响 |
| CN | `/api-reference/api-ref/conversational-ai/join` | 1180／1180px | OpenAPI 全宽布局对齐 |
| CN | `/reference/faq` | 1180／1180px | 隐藏目录的全宽布局对齐 |
| CN | `/introduction` | 1180／1180px | 中文首页专用全宽布局对齐 |

普通页面在小于 1400px 时，两侧上限都是 800px，所测状态没有差异。1400px、1440px 视口下实际右边界差分别为 29px、69px；1536px 和 1920px 时达到 160px。数值包含浏览器 15px 纵向滚动条占位，不能把 1400px 断点解释为正文立即达到 960px。

中文计费说明首次自动等待超时，随后独立会话重试完成全部 10 种宽度；初选的 `/realtime-media/rtc/api-ref?platform=android` 未取得正文 H1，未计入完成数，以可访问的 Electron 生成式声明页替代。原始失败保留在日志中。

## 测试缺口与修复边界

已执行 `bun run test src/components/docs-shell/DocsContent.test.tsx src/components/docs-shell/DocsShell.test.tsx`：2 文件、107 项通过。它们已有 OpenAPI／全宽页尾的类名断言，但缺少普通页正文与页尾在宽屏下的实际几何对齐验证；因此通过不能证明此问题不存在。

建议修复归属为共享 `DocsPageFooter`：普通页尾与正文使用同一响应式画布上限，继续保留 OpenAPI、`hideToc` 和中文首页的全宽分支。无需逐篇修改计费说明、FAQ 或 SDK 文档，也不需要去掉全部局部宽度限制。回归应检查普通页 1399／1400px 断点和宽屏的正文／页尾边界，并保留全宽负对照。

当前确认一个共享根因及其多个受影响区域，抽查范围内未确认第二个独立同类根因。本轮是全局源码扫描与代表页面测量，不是全站逐页浏览，也不是 API 发布验收；未进行生产构建、Safari、真实触屏或全部主题的验收。

证据保存在忽略目录 `.agent/artifacts/docs-width-audit-2026-12-09/`：`audit.py`、`audit.log`、`supplement.py`、`supplement.log`、`all-measurements.json` 及 `cn-pricing-1920.png`。线上 `docs.shengwang.cn` 本轮连接超时，线上现象以用户截图为据，本地复现和源码证据单独记录。

## 修订记录（2026-12-09）

采用上文确定的共享容器修复方案。实施顺序为：新增中英文关联回归，确认旧实现失败，替换共享页尾宽度变量，再对原 180 个浏览器状态做前后比较。

`DocsMainColumn.tsx` 的普通页尾改用 `max-w-[var(--docs-content-max)]`，与 `DocsContent` 使用同一个响应式上限。`contentFillsWidth` 和 OpenAPI 分支继续使用 `max-w-none`。生产实现仅改这一处宽度引用，没有修改 `.prose`、字号、间距、路由或内容。

在现有 `DocsContent.test.tsx` 中新增两种语言的组合回归，实际组合 `DocsContent` 与 `DocsMainColumn`，验证页尾与正文共享画布约束，反馈及翻页控件位于该页尾内。修复前两个用例均在旧 `--content-max` 类名处失败；修复后相关两文件 109 项全部通过。这是组件契约回归，实际 CSS 几何结果另由下述浏览器测量确认。

修复后的浏览器检查复用全部 18 个基线页面及 10 种视口：180／180 状态通过，右边界失配从 48 个降至 0。检查同时要求正文宽度与各自基线相同、正文及页尾左右边界对齐、反馈与翻页区右边界对齐、没有整页横向溢出。1920px 下普通页变为正文 960px／页尾 960px；全宽页维持 1180px／1180px。

`bun run types:check` 和两个修改文件的 Biome 检查通过。中英文 API source gate 均通过，新增／已知重复标题及失效豁免均为 0。

完整执行 `bun run test --maxWorkers=2`：481 个文件中 474 通过、5 失败、2 跳过；7,837 项通过、7 项失败、85 项跳过，耗时 430.64s。7 项失败涉及对话式 AI 历史归档 3 项、SDK 页面版本标题 1 项、RTM 下载内容 1 项、小程序卡片标签 1 项和 SDK 目录 Markdown 下载链接 1 项。随后在未修改的 main 检出（`9c0ba9c8`）对这 5 个文件定向复跑，同名 7 项均复现失败；对照结果为 40 通过、7 失败、143 跳过。这是失败用例的定向基线对照，不是 main 全量测试记录。本轮没有修改这些内容、测试或断言。

测试环境为本机 Node v22.22.2、Bun v1.3.9；这与仓库声明的 Node >=26.13.0、Bun 1.4.4 不同。本机结果按该环境记录，没有据此宣称 CI 或生产发布门禁通过。

只读共享比较对照 `/Users/yejiayi/Documents/docs-portal`（`9c0ba9c81631e54eb80d5b43aa095aa32bcbd515`）返回 FAIL，86 项中有 10 项差异：本轮新增测试所在文件 1 项，两个检出版本之间原有的 manifest、静态内容编译和测试命令差异 9 项。没有把本轮改动写入原 main 工作区，也不将这次对照称为地区共享实现验收通过。

修复证据位于 `.agent/artifacts/docs-footer-width-fix-2026-12-09/`，包括 `verify.py`、`verify.log`、`measurements.json`、`cn-pricing-1920.png`、`tests.log`、`baseline-failures.log`、API source 结果及共享比较原始报告。浏览器仍为 Chrome 158／浅色／DPR 1；本轮修复验证不替代双地区生产构建后的 `qa:api --scope all`、Safari、真实触屏及独立发布验收。

## Review 后续：将实际页尾实现纳入地区比较

卓朋对原提交 `1baebc978ba0794b78a5b808db307cc25f146383` 的复核由用户转交：Chrome 检查 13 个页面状态，覆盖 390／1399／1400／1920px、OpenAPI、隐藏目录页和中文首页；反馈表单可展开，并实际验证了中文上一篇与英文下一篇导航。该记录认可宽度修复，仍要求双地区全量报告及 Safari 等验收。复核截图位于复核者自己的机器，未复制为本机证据。

核查确认，共享清单确实漏掉了本轮唯一修改的生产组件 `DocsMainColumn.tsx`。新增检测器回归使用仓库维护的实际文件清单构造两个候选：先验证相同字节通过，再仅使页尾实现不同。清单修复前，该差异仍得到 PASS，回归用例按预期失败；补入页尾组件后，差异会明确报告为 FAIL 并定位到该组件。没有修改生产布局规则。

共享比较回归与正文／shell 专项合计 3 文件、116 项通过；类型和改动文件 Biome 检查通过。原提交的 Global Preview 已结束，CI 日志记录 `scope=all`、443 页、3416 状态、PASS；对应运行是 `48225488531`。这份报告仅代表原提交，不当作后续提交的验收报告。

后续候选的精确提交、两地区当前报告及剩余独立验收结果更新在 PR #1624 的英文验收记录中，避免把报告提交本身误当作已完成验收的旧 head。仍未授权合并或生产发布。
