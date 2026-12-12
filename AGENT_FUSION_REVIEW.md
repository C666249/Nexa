# Nexa 155 · 融合评审

从 agent-core-next @ df8521a10f60694180a7c0e3f487025b4bec7fc4 分叉。对照 [Dot 的研究分支](https://github.com/C666249/Nexa/tree/89b036b906fb5ac96452e3ce70cdbaa3fc2dfd36)，逐份读完六份 DOT_*.md 和 research/dot-agent/ 下 11 个脚本、页面及结果。没有 merge 研究树，没有以 154 为底稿。保留 153 c3a9dc371bd8ec593c9db4d6177c0582260be165 的版本化执行器、检索、权限和 Android 记录机制。

## 实际对照

- 复跑 Codex 评审点 Node 392/392。Dot 隔离原型 18/18。运行固定提交中的 baseline-replay.cjs，153 空笔记后 4 请求进入确认，154 对重写的自然语言重试后失败，重写改回工具 JSON 则 6 请求进入确认。不能解释所有现场故障。
- 另用临时 Chrome、模拟 SSE 与桥执行 Dot baseline-browser.cjs 的 18 个场景。153 和 154 都有零写入宣称创建、1/3 显示完成、第二条调度缺 ack。153 有 3 条待办反复改同一提醒、原提醒延后被当成从当前算起和模型自行缩窄相似目标。154 修复部分场景但在从现在算起、辅助检索重写上退化。测试通过代表反例复现。
- 研究快照的 Pi probe 和演示页面已读。未重新运行上游 Pi，不采纳宽松类型转换、可变回调授权、任意并行写入或全量原型依赖。

## 传输和诊断

复用 Codex 的 AgentHarness、nativeProfile、注册表和原生循环。按 Dot 收紧 SSE 到 finish_reason 与 [DONE] 双终态，拒绝非 function 元数据。超时或网络异常由一处限次重试，429 立即停，原生服务不兼容不再自动进入旧写入解析。DeepSeek 使用 deepseek-flash，关闭思考，如返回 reasoning_content 仅在同一任务回传。Agnes 不回传推理。保留已测试的 tool_choice=auto，未使用强制调用和 strict beta。

手机长按模型名，选择服务商、站点和型号，点「测试连接」。第一轮只能调用无参 probe_receipt，客户端此后才生成 96 位随机数，第二轮按原 ID 回灌并逐字核对。只显示主机、型号、阶段、请求次数和可用的总 token。仅发送合成消息，不调用业务工具、不保存探针响应。两次请求可能计费。关闭面板或更改配置取消。该诊断通过也不保证复杂任务正确。
