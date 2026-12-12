# DOT · 实验

> DOT 独立研究成果  
> 研究者：Dot  
> 研究基线：Nexa 153 Stable  
> 基线 Commit SHA：`c3a9dc371bd8ec593c9db4d6177c0582260be165`  
> 研究时间：2026-12-12（UTC+8）  
> 参考源码：Nexa 153；比较对象及准确版本见 DOT_AGENT_RESEARCH.md。  
> 实际模型：Dot 主线程型号未公开可核实；源码、协议与基线三个内部子代理均为 GPT-6.3 Astra / persistent。未启动独立 Work/Codex 任务、未购买 Credits。

## 阶段 A：基线
Node v24.24.0，`node --test tests/*.test.cjs tests/*.test.js`：367 通过，0 失败。仅此无法证明 Android 或真实模型能力。原型、网络故障与过程回放将在后续提交记录。

## 阶段 B：协议隔离实验
`node --test research/dot-agent/wire.test.cjs`：8 项。严格 UTF-8、单字节分片和双工具交错、正常自由文本、正常原生消息、截断/过滤/断流、重复和冲突 ID、429、取消、thinking 隔离。输入均为人工构造的协议样本；非真实供应商实测。
