# DOT · 架构

> DOT 独立研究成果  
> 研究者：Dot  
> 研究基线：Nexa 153 Stable  
> 基线 Commit SHA：`c3a9dc371bd8ec593c9db4d6177c0582260be165`  
> 研究时间：2026-12-12（UTC+8）  
> 参考源码：Nexa 153；比较对象及准确版本见 DOT_AGENT_RESEARCH.md。  
> 实际模型：Dot 主线程型号未公开可核实；源码、协议与基线三个内部子代理均为 GPT-6.3 Astra / persistent。未启动独立 Work/Codex 任务、未购买 Credits。

## 首选结构
Provider Adapter → 完整模型轮 → 能力白名单和工具注册 → 持久化执行前标记 → 宿主读写及回读 → 真实事件 → 下一轮或结果。自然语言不具备写权限；工具名、参数、当前意图和用户授权各自独立。旧 153 运行链不动，先做纯 JS / Web API 隔离实验。供 Lunaxy、Study Hub 复用的是协议、状态和测试，不是待办实现。
