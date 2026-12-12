# Nexa 156 RC1 — Agnes 专项协议适配
- 基线：155 fusion 最新 d2ec8b220d6e69899add545edfe729c4e9453e43，应用与155 RC1发布树相同。
- 真机反馈：DeepSeek 三天待办与提醒到达用户确认，Agnes 3.0 Flash 国际站两次协议解析失败，实际网关响应尚未获取。
- 参考：DOT 89b036b906fb5ac96452e3ce70cdbaa3fc2dfd36、Codex df8521a10f60694180a7c0e3f487025b4bec7fc4 与155 AGENT_FUSION_REVIEW；Agnes 官方 3.0 Flash 文档 https://agnes-ai.com/zh-Hans/docs/agnes-30-flash；官方 Harness 6018153bf2f510747b20ed091205cc8cecf85c14 providers/agnes-ai.ts（缓冲工具调用），官方示例 8cce32ecb961f4c022ca9db7f9c52b77b3dfe104 examples/python/agent_workflow.py（非流式原生与ID回传），Pi e029fe4c21d86dd47947e925aac775eab91bb0bd openai-completions.ts（语义终态和 EOF）。
- 仅修改协议层、供应商配置及诊断展示。Agnes 整包优先；协议失败/明确HTTP参数拒绝时在同网关尝试另一种传输至多一次，不重复相同协议失败，不回退文本执行。SSE可接受正常EOF，但仍强制匹配语义结束状态及真实唯一ID、完整名称、参数；仅对明确结构化function允许省略冗余type，整包工具事件允许省略index。DeepSeek保留严格双终态与原传输顺序。所有本地权限、目标核验、业务工具和数据保持155。
- 诊断仅固定 P_* 代码，不保存原始回复、个人内容或密钥。双轮探针按对应profile主传输发送，保持最多两次。未进行真实网关联调，不宣称根因已确定。
- 新增 tests/agnes156-wire.test.cjs；独立候选workflow运行全量Node、资产比对、Gradle，再使用现有签名环境（受GitHub保护约束）验证证书/版本并仅发布预发行版。若签名环境拒绝分支，不绕过保护。
- 验收：长按Agnes→测试连接；正常问答；“把完成两篇仔细阅读的提醒延后1小时”；三天六级阅读计划确认后核对3+3真实记录；DeepSeek重测。遇错记录 P_* 和发生轮次，不分享密钥。

## Stable 156 · 用户已授权正式发布

2026-12-12 用户明确要求恢复既有 Stable 发布与应用内更新。使用已通过 Node 全量回归及 Android 编译的 Agnes 156 候选树 a82df4cfa39a5bf82e2dd2b750ab7ff50fbb8a5c（Actions 48983096570，build 成功，候选 sign 失败；未获得失败具体日志），只切换正式版本名与输出命名、对应身份测试和交接。保留 versionCode 156、com.nexa.app、原签名 pin 和原 Stable workflow/manifest 脚本；不改任何应用业务源码或镜像。155融合树以153为基础，154未获验收的其他补丁不全量混入。以原 stable 154 commit 365134fefd1f4e3b5d549550d7ae7cd2ef32994a 和候选提交作为双亲保留历史，不强推。153、154、155 RC1 及独立研究分支保留。真实 Agnes、DeepSeek 完整写入和提醒送达尚待手机验收；正式构建、签名与渠道状态以实际 Actions 和 Release 为准。

