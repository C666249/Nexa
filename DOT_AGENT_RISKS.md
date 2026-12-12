# DOT · 风险

> DOT 独立研究成果
> 研究者：Dot
> 研究基线：Nexa 153 Stable
> 基线 Commit SHA：`c3a9dc371bd8ec593c9db4d6177c0582260be165`
> 研究时间：2026-12-12（UTC+8）
> 实际参考源码：Nexa 153（上列）；Nexa 154 对照 `365134fefd1f4e3b5d549550d7ae7cd2ef32994a`；Pi `e029fe4c21d86dd47947e925aac775eab91bb0bd`；OpenCode `ea5c269094dd28e5269497f21c37d666747f0b41`；OpenAI Codex（公开上游）`640a5d9e2442628656617620ff45059c2c2aacc2`；Agnes Harness `6018153bf2f510747b20ed091205cc8cecf85c14`；Agnes Models `8cce32ecb961f4c022ca9db7f9c52b77b3dfe104`；DeepSeek Harness `bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`。定位与许可证见 DOT_AGENT_RESEARCH.md。
> 实际模型：Dot 主线程型号未公开可核实；源码、协议与基线三个内部子代理均为 GPT-6.3 Astra / persistent。未启动独立 Work/Codex 任务、未购买 Credits。

- 模型兼容声明不是现场实测；官方命名、价格和免费条件随时间变化。
- 原生调度、Android 送达、数据库写入是三种不同证据。
- WebView 及 Android 进程生命周期、CORS、睡眠唤醒仍须单独确认。
- 不在分支提交密钥、聊天正文、推理字段实际样本、个人待办或 Codex 研究；只用人为构造的合成数据。

| 未解决 | 影响 | 进入真实应用前的门槛 |
|---|---|---|
| 真人模型/中国及国际路由未跑 | 可能格式差异、CORS、账单或额度错判 | 每模型每地区做只读多轮 canary，记录错误分类、request 数、token / usage、可核验 cost；不记录原始推理或密钥。 |
| 测试目标由宿主夹具注入 | 不证明模型能任意理解自然语言、生成完整任务数量或拆分依赖 | 用开集中文表达和多提供商独立验 task draft；比较批准前输出与用户目标，不让夹具规则等价于模型成功。 |
| 标准 WebView 与真实 Android host 未接 | 纯 JS 浏览器成功不证明 Java/Kotlin 调度，也未测试前后台/权限 | Android 测时区/DST、精确闹钟权限、系统进程终止、重复开始、重启和真机通知；不触及现成数据。 |
| 浏览器 localStorage 非跨窗口事务 | 两个执行者可能同时提交 | Host 增持久化 lease、CAS、不可重复 effect key，验证日志失败与掉电边界。原型不接用户数据。 |
| 数据或模型文字被擅自误当指令 | 可扩大操作和泄露敏感档案 | 留在结构化 ToolResult，不拼成高优先级指令；写必须匹配 task/renderer 真实授权；该 prototype 的允许范围由宿主注入，不是完整安全沙箱。 |
| 误把正文当收据 | 未经执行就报绿 | write 任务不渲染未经核验的最终正文；规划准确性未知需显式确认。普通聊天只报告 answered，不显示“已执行”。 |
| 调度 ack 和真实送达混淆 | 用户误以为肯定会响 | 分别报告本地保存、系统安排/原生回读、用户实际收到；ack 丢失而只读到记录时继续显示未知。 |
