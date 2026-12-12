# DOT · 交接

> DOT 独立研究成果  
> 研究者：Dot  
> 研究基线：Nexa 153 Stable  
> 基线 Commit SHA：`c3a9dc371bd8ec593c9db4d6177c0582260be165`  
> 研究时间：2026-12-12（UTC+8）  
> 参考源码：Nexa 153；比较对象及准确版本见 DOT_AGENT_RESEARCH.md。  
> 实际模型：Dot 主线程型号未公开可核实；源码、协议与基线三个内部子代理均为 GPT-6.3 Astra / persistent。未启动独立 Work/Codex 任务、未购买 Credits。

阶段 A：已在正式 153 精确提交上创建 `agent-research-dot`；原应用文件未改。检出该分支后运行仓库原有 Node 回归命令核对 367 项。研究分支不触发 Stable workflow。下一步纯 JS 原型与注入故障实验，不修改 Android、最新 Stable、其他应用或签名。

阶段 B：`research/dot-agent/chat-wire.js` 是独立 Chat Completions 格式原型，不替换 153 的 legacy client。运行 wire.test.cjs 检验。禁止把该原型指向生产密钥；未验证地区线路、WebView 真实机型、实时推理和用户授权存储。

阶段 C：独立 runtime 原型与跨轮测试可执行。批准的是可信宿主产生的具体 effects；当前测试由 fixture 注入任务计划，未由真实模型自动生成或拆分。引入 153 的第一处生产接缝仍需单独评审，不能直接合进 Stable。当前回退点是阶段 B（仅 transport）。
