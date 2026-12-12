# Agent Core Next 交接

## 阶段 A · 79bebc04474a19a93309028354c69afec5286c75

已在 agent-core-next 实现 ui/agent-harness.js 的流式/整包解码、逐 ID 结果、参数纠错、轮次上限、取消与超时。nexa-agent-core.js 按处理器权限生成原生工具定义并共享 153 参数校验，nexa-agent-client.js 提供 DeepSeek Flash 和 Agnes 区域配置。镜像同步。此阶段未切换 UI 入口。

先写 tests/harness-native.test.cjs，缺模块失败后实现。node --test "tests/*.test.cjs" "tests/*.test.js" 376/376。Node --check 全部 ui/*.js，34 个 assets 逐字节一致，Manifest 可解析，包名版本未改。模拟 HTTP 返回的 tool_calls 已经调用真实 153 Host 的模糊检索，下一次请求验证返回 ID、匹配与提醒；单独验证多轮纠错、SSE、迟到取消。没有供应商密钥，不能据此判断线上成功率或成本。阶段 0 CI 48972123575 当时运行中。

接手先读 tests/harness-native.test.cjs，再把新路径接入 WebView 并在写入前后做本地验证。当前阶段回退 7767706，应用与 153 内容相同。旧客户端和原 Work 仍可用。

分支 agent-core-next。阶段 0 的应用代码与回退点均为 c3a9dc371bd8ec593c9db4d6177c0582260be165。用 git log -1 和 git log -1 -- ui 查看分支头与最新应用提交。远端 stable 另有 154，禁止用它替代基线。

已读 AGENTS、WORKFLOW、DELIVERY_RULE、PROJECT_STATE、README-NEXA、153/154 日志、两版差异、客户端、核心、Work、Host、历史与检索测试。AGENT_RESEARCH.md 固定五个源码快照，AGENT_ARCHITECTURE.md 和 AGENT_DESIGN_DECISIONS.md 记录边界。新增仅开发分支的只读 CI，未更改应用。

Windows Node 24.16.0，node --test "tests/*.test.cjs" "tests/*.test.js"。初次 CRLF 检出 365/367，两处 LF 正则失败。按 Git blob 原字节重测 367/367，git write-tree 与原始 tree 一致。云构建、真机与付费/免费模型均未验收。

下一步先测原生工具往返，再接本地确认和核验。保护 FMV、历史、记忆权限、应用标识、签名、稳定渠道与双份 assets。验收用「帮我制定未来三天的六级阅读训练计划，每天创建一个独立待办，并在晚上8点提醒我。先让我确认计划再执行。」先检查无写入，批准后查三条不同 ID 与三次对应日期的 20:00 原生提醒。空笔记不应阻断，取消后零新增。
