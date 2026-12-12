# Nexa 1.0.161 Stable

## Stable 161 — 原生多模态与通用选择工具

基线 b11e477e440c5eeeca2797e35c5d6f359a3d0f06（160 Stable）。用户真机反馈 Agnes 图片分析格式校验失败，普通笔记方案仍要求打字选1/2。定位：附件 importMode 被分流至153遗留文本 JSON，阻止原生多模态；原生 ask_user 已存在但终态纠错只关注写入，专用旧路由未使用它。161：附件走原生 multimodal content parts，普通自然语言不需 JSON；图片本轮发送、不持久化；独立8M编码图像限制与原150k文本预算，保留156双供应商传输规则。附件模式不暴露直接写工具，新增 select_import_items 原生 schema（沿用 validateImportSelection），终止模型循环后交给原有可编辑多选导入面板，按明确选择本地执行；纯分析不需要导入，明确只读不注册导入工具。通用 ask_user 提示扩展所有语义决策；普通回答显式要求选择时让模型补调工具，专用旧路由采用独立只读原生选择转换请求，不提供任何写工具；实际选项由模型生成并校验，不从文本正则猜取参数；普通比较和开放问题仍正常答复。保留160卡片、159四线程、签名、业务数据。附件与选择测试为本地模拟，不等于真实 Agnes/DeepSeek 网关验收。官方参考：https://github.com/AgnesAI-Labs/AgnesAI-Models 与 https://api-docs.deepseek.com/guides/vision/ 。

