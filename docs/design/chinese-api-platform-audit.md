# 中文 API 平台切换全产品核对 — 2026-12-07

本轮仅修复中文 API 目录的已有平台菜单。未修改英文文档或英文分支；英文桌面/手机页眉及原本没有侧栏页眉的中英文页面保持原行为。按用户要求撤回补默认页眉的尝试，没有新增侧栏或平台切换入口。

## 范围与结果

当前发布目录包含 **24 个产品、94 个去重入口**：84 个站内入口及 10 个 IM 外部文档入口。已下线的融合 CDN、灵动课堂不重新启用。

对当前索引全部 **4,495** 个页面，使用实际版本发布策略核对 **62,775** 个目标选择：33,155 个已验证对应页，29,620 个目录回退；无跨产品、错误目录或非当前发布版本目标。页面对应不代表成员/API 语义等价，生产成员审批仍为零。

浏览器按每个站内目录选择代表页面并核对全部菜单目标、选中项、可达性及实际目标正文：**84 个全部通过；另检查 4 个私密房 RTC API 引用页，原本没有控件，按要求保持并记为不适用**。菜单内超出可见区域的目标先滚动到可点击区域，再真实点击并验证正文路径；未将自动化点击裁切内容的错误当成应用失败。IM 外部文档验证其原生新标签链接契约，不宣称已审计外站正文或外站的切换实现。

| 产品 | 去重入口 | 已索引页面 | 已验证对应页选择 | 浏览器站内入口结果 |
| --- | ---: | ---: | ---: | --- |
| 对话式 AI 引擎 | 7 | 17 | 14 | 7 通过 |
| 实时互动 RTC | 17 | 3652 | 32555 | 17 通过 |
| 实时消息 RTM | 8 | 63 | 336 | 8 通过 |
| 即时通讯 IM | 10 | 0 | 0 | 外部入口：链接契约通过 |
| 媒体流加速 RTSA | 1 | 34 | 0 | 1 通过 |
| 互动白板 | 8 | 406 | 4 | 8 通过 |
| 微呼叫 | 1 | 0 | 0 | 1 通过 |
| 水晶球 | 1 | 0 | 0 | 1 通过 |
| 实时转录翻译 | 1 | 0 | 0 | 1 通过 |
| 云端录制 | 3 | 19 | 6 | 3 通过 |
| 本地服务端录制 | 2 | 15 | 8 | 2 通过 |
| 旁路推流 | 1 | 0 | 0 | 1 通过 |
| 输入在线媒体流 | 1 | 0 | 0 | 1 通过 |
| 云端转码 | 1 | 0 | 0 | 1 通过 |
| RTMP 网关 | 1 | 0 | 0 | 1 通过 |
| RTC 服务端 SDK | 4 | 254 | 184 | 4 通过 |
| PPT 转码服务 | 1 | 0 | 0 | 1 通过 |
| 控制台 | 1 | 0 | 0 | 1 通过 |
| 智能云会议引擎 | 4 | 3 | 0 | 4 通过 |
| 在线 K 歌房 | 7 | 14 | 36 | 7 通过 |
| 1v1 私密房 | 4 | 8 | 12 | 4 目录入口通过；另 4 引用页无控件，保持 |
| 在线美术教学 | 4 | 4 | 0 | 4 通过 |
| 在线音乐教学 | 4 | 4 | 0 | 4 通过 |
| 平行操控 | 2 | 2 | 0 | 2 通过 |

## 修复

- 按实际目录地址识别当前选中项，避免多个 SDK/方案共用 Android/iOS 标签时同时勾选、阻止同名平台切换。
- 互动白板、在线 K 歌房、私密房按现有方案元数据分组，使同名平台对应的方案可辨认；所有方案入口仍可选。
- 合并共享的 REST URL，避免重复入口和重复 React key。
- 客户端和服务端 SDK 统一放入可滚动平台区，REST 入口固定分隔在下方。
- 增加全部中文目录的参数化 UI 回归、全部索引目录的目标检查，以及英文页面/无侧栏页面保持原状的回归。

## 验证

- **611 项测试 / 25 个文件全部通过**；覆盖全部当前目录，不只 RTC。
- `bun run types:check`、`bun run lint`、`git diff --check` 通过；lint 保留原有 82 warnings / 11 infos。
- 390×844 手机实测 Fastboard Android → Whiteboard SDK Android：正文切为目标 SDK，导航和平台浮层均关闭，无整页横向溢出。
- 本轮未改文档正文、索引生成规则或已生成索引，不重复生成索引。未重跑旧全量测试；其既有 19 个失败项不属于本次菜单修复。
- 原始矩阵、全部浏览器结果和截图留在 ignored `.agent/artifacts/api-sidebar-design/all-products-*`，不提交或上传 QA 图片。


## Document-family follow-up

The 84-catalog browser audit above is the 8322b0ded interaction checkpoint; it alone does not prove that every existing peer document was discovered. The follow-up adds 15 explicit RTC server document families / 60 documents, verifies all registered language directions, and passes 60 actual browser transitions. Prior direct destinations must remain intact, and a registered peer cannot be hidden behind a valid overview fallback. See `rtc-server-sdk-document-families.md`.
