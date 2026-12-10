---
title: RESTful
description: 了解 RTMP 网关 RESTful API 的用途与接入入口。
---

RTMP 网关 RESTful API 用于管理推流码、在线推流会话、流配置模板和消息通知服务 IP。

调用前请完成 [HTTP 鉴权](/zh-CN/realtime-media/rtmp-gateway/build/http-auth)，并查看[调用频率与并发配额](/zh-CN/realtime-media/rtmp-gateway/reference/quota)。

## 接口分类

- 推流码：[创建](./create-streaming-key)、[查询](./query-streaming-key)、[更新有效期或模板](./update-streaming-key)、[销毁](./delete-streaming-key)。
- 在线推流：[查询列表](./query-streaming-list)、[按 SID 查询](./query-streaming-information)、[强制断开](./force-disconnection)、[静音或取消静音](./mute-streaming)。
- 流配置模板：[创建或重置](./create-reset-template)、[更新](./update-template)、[删除](./delete-template)、[设置全局模板](./set-global-template)。
- 消息通知：[查询服务器 IP](./query-ip-address)、[事件类型](/zh-CN/realtime-media/rtmp-gateway/reference/ncs-events)。

## 响应处理

根据[响应状态码](/zh-CN/realtime-media/rtmp-gateway/reference/response-code)检查操作结果。跨区域操作返回 `207 Multi-Status` 时，需要逐项检查区域结果；请求超时时，应先查询资源状态，再决定是否重试。
