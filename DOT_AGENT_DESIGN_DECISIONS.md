# DOT · 技术决策

> DOT 独立研究成果  
> 研究者：Dot  
> 研究基线：Nexa 153 Stable  
> 基线 Commit SHA：`c3a9dc371bd8ec593c9db4d6177c0582260be165`  
> 研究时间：2026-12-12（UTC+8）  
> 参考源码：Nexa 153；比较对象及准确版本见 DOT_AGENT_RESEARCH.md。  
> 实际模型：Dot 主线程型号未公开可核实；源码、协议与基线三个内部子代理均为 GPT-6.3 Astra / persistent。未启动独立 Work/Codex 任务、未购买 Credits。

1. 共享 Chat Completions 小核心，供应商差异通过白名单 profile；原生失败不自动降级至文本写入。
2. 计划是可展示建议，不是调度真相。验证过的业务目标是退出条件；辅助读取为空不终止。
3. 先用 Nexa 的实现边界证明设计，不引入 CLI、服务端编排、通用插件宿主。
