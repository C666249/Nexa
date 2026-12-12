# DOT · 技术决策

> DOT 独立研究成果
> 研究者：Dot
> 研究基线：Nexa 153 Stable
> 基线 Commit SHA：`c3a9dc371bd8ec593c9db4d6177c0582260be165`
> 研究时间：2026-12-12（UTC+8）
> 实际参考源码：Nexa 153（上列）；Nexa 154 对照 `365134fefd1f4e3b5d549550d7ae7cd2ef32994a`；Pi `e029fe4c21d86dd47947e925aac775eab91bb0bd`；OpenCode `ea5c269094dd28e5269497f21c37d666747f0b41`；OpenAI Codex（公开上游）`640a5d9e2442628656617620ff45059c2c2aacc2`；Agnes Harness `6018153bf2f510747b20ed091205cc8cecf85c14`；Agnes Models `8cce32ecb961f4c022ca9db7f9c52b77b3dfe104`；DeepSeek Harness `bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`。定位与许可证见 DOT_AGENT_RESEARCH.md。
> 实际模型：Dot 主线程型号未公开可核实；源码、协议与基线三个内部子代理均为 GPT-6.3 Astra / persistent。未启动独立 Work/Codex 任务、未购买 Credits。

1. 共享 Chat Completions 小核心，供应商差异通过白名单 profile；原生失败不自动降级至文本写入。
2. 计划是可展示建议，不是调度真相。验证过的业务目标是退出条件；辅助读取为空不终止。
3. 先用 Nexa 的实现边界证明设计，不引入 CLI、服务端编排、通用插件宿主。

4. **严格参数 vs SDK 默认容错**：不把整数、ID、布尔混为一谈。通用 Schema 只描述工具接口，业务时间合法性、目标 freshness、目标权限由 host 单独校验。采用通用轻型 Schema 的价值要在实际包大小和 WebView 场景证明。
5. **既完整又节省**：仅保留一个重试所有者；指数退避/抖动/Retry-After 正式接入时按端点成本和前台时限定上限。当前原型 5xx 一次短重试、429 不立即重试；不切线路盲试、不自动从原生流式重发为旧协议写。SSE 至少需完整 finish + [DONE] 才提交；如果实机正当供应商只提供 terminal frame 到 EOF，可为经过证据验证的 profile 单独变更，不放宽默认。
6. **跨项目按 contract，不按 UI**：以后搬工具协议、事件、预算、检查点状态、模拟用例；不搬 Nexa 待办工具和 UI。第一接入应只做 Nexa 只读 canary；再接单写（可核验），最后接需要确认、组合依赖及恢复的 Work。对每个迁移做 153 的 A/B，拒绝只有模拟全绿就入 Stable。
7. **明确不采用**：通用 CLI 和安装器、任意代码执行、付费外部嵌入、全面替换 Nexa 核心、一个关键词驱动的通用规划器和不受限后台循环。后续保留必要场景的快路，但不让快路悄然绕过权限和回读。
