# 正文布局与间距 corner case 审查

审查范围：PR [#1561](https://github.com/AgoraIO/docs-portal/pull/1561)，原实现 `c5b5f3edc`，目标基点 `62e04fea1`，本报告随补充修复提交。共享规则适用于中英文文档，不按 URL 特判。普通文字上限 800px；1400px 起正文画布上限 960px，图片、代码、表格可使用宽画布。

## 实际发现与修复

| Case | 复现结果 | 补充修复与验证 |
| --- | --- | --- |
| 平台切换面板 | EN IM authentication 的 PlatformPanel 缺少 docs-body；段落 20px、H2 前后 48/24px | 面板接入共享正文规则。生产渲染器样例实测 p/p 16px、p/H2 32px、H2/p 12px、p/list 12px，首块 margin-top 为 0 |
| 图片与文字处于同一段 | CN call-detail 的混合段落宽 960px，文字没有 800px 限宽 | 编译阶段保留文字、链接、强调、图片及 ID 的顺序，标记文字 run；实测所有 run ≤800px。纯图片、InlineImage 图标不包装；混合链接/强调内部的图片随整个 run 限宽至 800px |
| 标题与正文间的空锚点 | CN receive_webhook 的 H2→空 a#用户配置→p 实际为 20px | 标记透明锚点链，实测 H2/H3 后 12px、H4 后 8px，段落 16px，段落/列表互接 12px；真实 href 和 not-prose 是边界 |
| 中等屏幕的目录可达性 | 1366×768 的 Electron video-basic 固定目录隐藏，原替代按钮位于 y≈21832px | 目录移到页头工具区，1400px 起显示原固定目录；单元测试覆盖菜单变体、选择关闭及断点关闭。新菜单的真实浏览器键盘、跳转和碰撞布局尚未完成验收 |

## 保持的特例

- 独立图片与普通正文、独立代码块边界保持原节奏；不把全部上下间距统一缩成一个值。
- 连续单项 FAQ Accordion 原有 0px 集合布局、Global 相邻 API 表格 0px 保留。
- API 成员标题与签名之间的 reference.css 48px 属于声明边界，不套用普通 H3。
- not-prose 自定义 UI、首页、OpenAPI 专用布局保持各自规则。样例实测 not-prose 段落间距 0、首页段落间距 20px。

## 验证记录

- 生产 registry 生成 12 类新增样例：平台正文、平台组件组合、混合图片、混合链接图片、纯文字图片说明、纯链接图片与行内图标、引用式图片、强调内部图片、连续空锚点、not-prose、首页、超长行内代码/链接。
- 已保存原生浏览器几何数据：12 cases × 中英文 × 明暗主题 × 320/390/768/844/1440px = **240 states**。844×390 包含横屏。文字限宽、无页面横向溢出、上述间距和负对照均符合预期。
- 原有 39 类组件组合的当前候选浏览器复核被中断，**不计入本轮通过状态**。之前 c5 的 780 states 是历史检查结果。
- 最新相关测试：7 文件、98 tests 中 94 通过、4 个生产 MDX fixture 测试超时（20s），无已报告的语义断言失败。先前隔离运行 98 tests 曾全通过；不能代替当前结果。
- 完整 test:api-quality：56 文件、863 tests 中 856 通过、7 超时。旧 c5 的对照运行也出现两个同名超时；其余超时尚未完成基线归因，不能标为既有问题。
- 当前候选 types:check、改动文件 Biome、diff --check 通过；CN/Global 共享文件清单逐字节比较 PASS。
- 独立只读 Standards 与 Spec 审查分别完成；修复后另一次独立只读审查未发现可确认的新回归或阻断项。它不代替浏览器发布验收。

本机证据位于忽略目录 `.agent/artifacts/docs-corner-audit/`，包括复现数据、240 states 原始测量、测试日志和可 review HTML。原完整截图集合仍绑定 c5，不冒充此次候选。

## 尚未通过的发布条件

PR 保持 Draft。本轮不是发布 ACCEPT：原有 39 类组合复核、目录真实交互、Safari、真实触屏，以及 API reference quality 的双地区 all scope 和独立发布验收均未完成。超时与未验收项由 PR #1561 跟踪；发布 owner 与内容 owner 的接受记录待补齐。
