# DOT · 架构

> DOT 独立研究成果
> 研究者：Dot
> 研究基线：Nexa 153 Stable
> 基线 Commit SHA：`c3a9dc371bd8ec593c9db4d6177c0582260be165`
> 研究时间：2026-12-12（UTC+8）
> 实际参考源码：Nexa 153（上列）；Nexa 154 对照 `365134fefd1f4e3b5d549550d7ae7cd2ef32994a`；Pi `e029fe4c21d86dd47947e925aac775eab91bb0bd`；OpenCode `ea5c269094dd28e5269497f21c37d666747f0b41`；OpenAI Codex（公开上游）`640a5d9e2442628656617620ff45059c2c2aacc2`；Agnes Harness `6018153bf2f510747b20ed091205cc8cecf85c14`；Agnes Models `8cce32ecb961f4c022ca9db7f9c52b77b3dfe104`；DeepSeek Harness `bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`。定位与许可证见 DOT_AGENT_RESEARCH.md。
> 实际模型：Dot 主线程型号未公开可核实；源码、协议与基线三个内部子代理均为 GPT-6.3 Astra / persistent。未启动独立 Work/Codex 任务、未购买 Credits。

## 首选结构
Provider Adapter → 完整模型轮 → 能力白名单和工具注册 → 持久化执行前标记 → 宿主读写及回读 → 真实事件 → 下一轮或结果。自然语言不具备写权限；工具名、参数、当前意图和用户授权各自独立。旧 153 运行链不动，先做纯 JS / Web API 隔离实验。供 Lunaxy、Study Hub 复用的是协议、状态和测试，不是待办实现。

## 可审查的边界

```text
用户输入 / 已查看页面  →  提案（模型可建议；宿主生成真实目标 ID）
                        →  预检（权限、名称、Schema、目标、原时间 / 当前时间）
                        →  用户卡片（只批准不可变的 effect 集合）
                         ↓
 Provider ↔ turn / tool_call_id ↔ 调度 ↔ Registry ↔ Host
                                    ↕             ↕
                                 状态视图      write-ahead + 局部核验
```

- **意图不等于授权。** 用户的“先让我确认”由宿主接成显式审批门，模型的工具、回执和文案都不能授权。当选择了“晚 9 点”或目标换成同名待办，生成不同 canonical scope；旧卡片确认不可重放。普通聊天和仅分析的任务没有写工具权限。独立新任务绝不自动继承未完成任务。
- **目标是稳定的，策略是动态的。** Host 核定必要 effect（例如 3 个待办 + 3 个提醒）及依赖、用真实 ID 或宿主预留 ID；模型可改查询及未执行工具排序，不能改批准过的业务结果。端点只接收当前任务的相关工具。查询空是有效观察；参数失败回显字段与 schema；无根据扩权、新目标、删库等不重试。复杂任务需要多轮，简单查询不强制多轮。
- **事实以事件推进。** 构建独立 projection：draft → waiting-user → requested → inflight → verified / not-applied / unknown；部分完成保留已核验与未确认项。模型说“成功”不能推进。普通分析允许自由文本；有动作期望的任务只根据上述 projection 展示成功。不要以成功一词或 JSON 关键词去解析用户是否想写；先将聊天和动作分类，测试分类误判后果。
- **回读的证据等级。** Todo 要求真实 ID 和版本；设置提醒要求保存、原生 scheduler ack、同 ID 与时间的记录都对齐，但不能从它们推断系统必定送达。授权的时间含来源、时区、DST、明确日期、歧义选项；原提醒+1h 以该原始值为锚，从现在+1h 以捕获时钟为锚。宿主比较最新版本防止覆盖用户在等待期间编辑的数据。
- **恢复不是重跑 transcript。** 原子/事务性落盘意图、effect key、任务 generation、用户批准、开始记录和证据 ID。进程崩溃后先查存储及原生 scheduler 确证；未知则保守地停受影响步骤，独立目标可以继续。真实 Android 需原生持久化单任务 lease / CAS、防双窗口、事务式日志、任务数据保护。试验仅有宿主提供的 journal API。
- **UI 与业务解耦。** 工作轨迹只显示真实 running/read/denied/failed/unverified/verified、暂停、局部完成。确认选项用稳定 ID；丢失会话要重绑，不重放旧 JS 回调；普通文本、状态摘要、可展开回执与确认卡片均是投影。研究示例不是 FMV 样式实现。
- **规模与运行环境。** 不把框架变成可执行代码/插件或新服务器。JS 核心不读 DOM、不直接访问 Android；夹具浏览器用经典脚本，未来 build 到与现有 file:// 资产加载相同的分发形式。生产实现分拆 host bridge，不向 JS 暴露任意 shell/文件；WebView 不支持可靠后台常驻，前台执行、显式暂停恢复先行。
