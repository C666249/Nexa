# Agent Core Next 交接

分支 agent-core-next。阶段 0 的应用代码与回退点均为 c3a9dc371bd8ec593c9db4d6177c0582260be165。用 git log -1 和 git log -1 -- ui 查看分支头与最新应用提交。远端 stable 另有 154，禁止用它替代基线。

已读 AGENTS、WORKFLOW、DELIVERY_RULE、PROJECT_STATE、README-NEXA、153/154 日志、两版差异、客户端、核心、Work、Host、历史与检索测试。AGENT_RESEARCH.md 固定五个源码快照，AGENT_ARCHITECTURE.md 和 AGENT_DESIGN_DECISIONS.md 记录边界。新增仅开发分支的只读 CI，未更改应用。

Windows Node 24.16.0，node --test "tests/*.test.cjs" "tests/*.test.js"。初次 CRLF 检出 365/367，两处 LF 正则失败。按 Git blob 原字节重测 367/367，git write-tree 与原始 tree 一致。云构建、真机与付费/免费模型均未验收。

下一步先测原生工具往返，再接本地确认和核验。保护 FMV、历史、记忆权限、应用标识、签名、稳定渠道与双份 assets。验收用「帮我制定未来三天的六级阅读训练计划，每天创建一个独立待办，并在晚上8点提醒我。先让我确认计划再执行。」先检查无写入，批准后查三条不同 ID 与三次对应日期的 20:00 原生提醒。空笔记不应阻断，取消后零新增。
