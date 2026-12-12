# DOT · 源码研究

> DOT 独立研究成果  
> 研究者：Dot  
> 研究基线：Nexa 153 Stable  
> 基线 Commit SHA：`c3a9dc371bd8ec593c9db4d6177c0582260be165`  
> 研究时间：2026-12-12（UTC+8）  
> 参考源码：Nexa 153；比较对象及准确版本见 DOT_AGENT_RESEARCH.md。  
> 实际模型：Dot 主线程型号未公开可核实；源码、协议与基线三个内部子代理均为 GPT-6.3 Astra / persistent。未启动独立 Work/Codex 任务、未购买 Credits。

## 153 真实起点

- 153 是发布的 149 恢复树，加上 151 检索选择性移植，详见 [153 开发日志](https://github.com/C666249/Nexa/blob/c3a9dc371bd8ec593c9db4d6177c0582260be165/dev-logs/nexa-stable153.md)。保留模糊候选、真实提醒上下文、回读和原生权限检查。
- [通信](https://github.com/C666249/Nexa/blob/c3a9dc371bd8ec593c9db4d6177c0582260be165/ui/nexa-agent-client.js#L62-L118)：有严格 UTF-8 和流式格式检查，但请求只发送 messages，读取 content，不支持供应商结构化 tool_calls。原生结果与自由文本不能共用同一个纯文本解析入口。
- [Work](https://github.com/C666249/Nexa/blob/c3a9dc371bd8ec593c9db4d6177c0582260be165/ui/nexa-agent-work.js#L38-L99)：2–12 步预生成，按 done.length 前进，步骤非 ok 即失败；模型不会因为某个辅助读取无结果而自然改计划。实际真机失败序列需要录制；这不是对 154 真机故障唯一根因的宣判。
- 154 仅作为对照：`365134fefd1f4e3b5d549550d7ae7cd2ef32994a`；六个 Agent 脚本较 153 加 493 行、减 90 行。官方日志记录 transport、target、Work、撤销的选择性移植，不足以区分用户反馈分别来自服务端还是某个补丁。禁止整体迁移。

## 资料首轮核实

- [Agnes Harness 适配器](https://github.com/AgnesAI-Labs/agnes-harness/blob/6018153bf2f510747b20ed091205cc8cecf85c14/packages/ai/src/adapters/pi/providers/agnes-ai.ts)：地区端点、Pi 描述、max_tokens 和默认不假设 reasoning。配置代码不等于现场可使用或免费；Apache-2.0 + NOTICE。
- [Agnes 官方示例](https://github.com/AgnesAI-Labs/AgnesAI-Models/blob/8cce32ecb961f4c022ca9db7f9c52b77b3dfe104/examples/python/agent_workflow.py)：证明官方描述支持 Chat Completions 调用与带 ID 的回灌，不是底层服务端实现。示例模拟工具成功、未知工具无结果，不照搬。未见根 LICENSE，仅参考。
- DeepSeek [工具调用](https://api-docs.deepseek.com/guides/tool_calls/)与[思考模式](https://api-docs.deepseek.com/guides/thinking_mode/)明确区分调用声明、工具消息和推理字段；按所选真实模型/思考模式验证，不把 OpenAI-compatible 当作等价。无真实凭据联调。
