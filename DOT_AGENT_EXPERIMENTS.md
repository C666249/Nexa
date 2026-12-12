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

## 阶段 C：控制器差异回放与多轮执行
`node research/dot-agent/baseline-replay.cjs`（clone 中先 fetch 两个固定 tag）。实读并执行两个版本的 Client、Core、Work、Host 和切出的 Work 控制器；模拟服务器及空笔记库。相同回复下：153 4 请求到确认，154 4 请求停在强制 rewrite（无确认、无写入）；只改 rewrite 为合法工具协议，154 6 请求恢复到同样确认。用户没有在实验中批准，三个场景均未写真实数据。两版均拒绝原生 tool_calls，均接受“1 个待办 + 1 个提醒”的欠覆盖计划。

`node --test research/dot-agent/*.test.cjs`：17 通过。完整多轮经真实 fetch 接口形状、协议解码、工具 registry、权限和持久化：补充检索空结果→纠正工具名及参数→先写待办再写提醒；4 次模拟模型请求，确认前 0 写，确认后 3 个真实临时磁盘待办与 3 个**模拟原生调度**回执。覆盖空工具虚报、不同参数应再确认、局部失败、不确定写恢复、429 不重试、取消、日志失败不执行。无真实 Android AlarmManager 或实时服务商。
