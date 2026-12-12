# Nexa 155 · 融合评审

从 agent-core-next @ df8521a10f60694180a7c0e3f487025b4bec7fc4 分叉。对照 [Dot 的研究分支](https://github.com/C666249/Nexa/tree/89b036b906fb5ac96452e3ce70cdbaa3fc2dfd36)，逐份读完六份 DOT_*.md 和 research/dot-agent/ 下 11 个脚本、页面及结果。没有 merge 研究树，没有以 154 为底稿。保留 153 c3a9dc371bd8ec593c9db4d6177c0582260be165 的版本化执行器、检索、权限和 Android 记录机制。

## 实际对照

- 复跑 Codex 评审点 Node 392/392。Dot 隔离原型 18/18。运行固定提交中的 baseline-replay.cjs，153 空笔记后 4 请求进入确认，154 对重写的自然语言重试后失败，重写改回工具 JSON 则 6 请求进入确认。不能解释所有现场故障。
- 另用临时 Chrome、模拟 SSE 与桥执行 Dot baseline-browser.cjs 的 18 个场景。153 和 154 都有零写入宣称创建、1/3 显示完成、第二条调度缺 ack。153 有 3 条待办反复改同一提醒、原提醒延后被当成从当前算起和模型自行缩窄相似目标。154 修复部分场景但在从现在算起、辅助检索重写上退化。测试通过代表反例复现。
- 研究快照的 Pi probe 和演示页面已读。未重新运行上游 Pi，不采纳宽松类型转换、可变回调授权、任意并行写入或全量原型依赖。

## 传输和诊断

复用 Codex 的 AgentHarness、nativeProfile、注册表和原生循环。按 Dot 收紧 SSE 到 finish_reason 与 [DONE] 双终态，拒绝非 function 元数据。超时或网络异常由一处限次重试，429 立即停，原生服务不兼容不再自动进入旧写入解析。DeepSeek 使用 deepseek-flash，关闭思考，如返回 reasoning_content 仅在同一任务回传。Agnes 不回传推理。保留已测试的 tool_choice=auto，未使用强制调用和 strict beta。

手机长按模型名，选择服务商、站点和型号，点「测试连接」。第一轮只能调用无参 probe_receipt，客户端此后才生成 96 位随机数，第二轮按原 ID 回灌并逐字核对。只显示主机、型号、阶段、请求次数和可用的总 token。仅发送合成消息，不调用业务工具、不保存探针响应。两次请求可能计费。关闭面板或更改配置取消。该诊断通过也不保证复杂任务正确。

## 页面实测 · 6c12d2b

node tools/fusion155-browser.cjs 直接打开 ui/todo.html。隔离 Chrome 390×844，上海时区，固定 2030-04-01 09:00，外部网络阻断。模型 SSE 和 AndroidBridge 是替身，页面、事件、存储、版本、业务执行器和回读都走应用代码。15 场通过。

| 场景 | 观察 |
| --- | --- |
| invented / short | 纯文字冒领、只提一天均零写入，无完成卡 |
| full / rewrite | 直接或空笔记后提案，确认前零操作，确认后 3 个独立 ID，三天各 20:00，6 份回执。模型最后声称 99 条未展示 |
| reuse / shift / fromNow | 同一目标只调度 1 次。原基准得到 4 月 2 日 10:00，当前基准得到 4 月 1 日 10:00 |
| ambiguity | 模型自行缩小候选后仍需展示名称和 ID，本次取消，3 条均未改 |
| partial | 第二次调度缺成功确认后停止，保留 2 条待办和 3 份核实回执，显示部分完成，重载待核验 |
| cancel / late | 取消预览、停止后释放迟到响应并切换对话，均零写入 |
| lost | 注入最后一份回执丢失并重载，按操作编号、版本、实体和桥记录对账，零新请求、零重写 |
| analysis / probe / repair | 只分析时伪调用无权限，双轮随机回执通过，未知工具和多余字段纠正后执行 |

## 交付证据

候选源 482d744bebd3b2a31bbb02c1c5c33a6bc31009a2。[GitHub Actions 48976856849](https://github.com/C666249/Nexa/actions/runs/48976856849) 在独立只读任务编译两份未签名 release。原有 stable-signing 限制保持不变。本机对齐后用原证书签署，apksigner verify 的 v2、v3 均通过，单一证书 SHA-256 为 `57ad983bf70aec4d668d2a0e6f7ea850afd0f0724f021f926372bf27b28eeddb`。aapt 读取两包均为 com.nexa.app、versionCode 155。逐字节比对 APK 的 36 / 33 个 WebView 资源与各自 Git 树一致。

| APK 与版本名 | 文件 SHA-256 |
| --- | --- |
| [候选 1.0.155-rc.1](https://github.com/C666249/Nexa/releases/download/nexa-155-rc.1/Nexa-Candidate-1.0.155-rc.1-release.apk) | `4812d0806aa93626c8b21d2b2a65072871970795aea0a441a6d7d5c2e0ba12b9` |
| [恢复 1.0.153-restore155](https://github.com/C666249/Nexa/releases/download/nexa-155-rc.1/Nexa-Recovery-1.0.153-restore155-release.apk) | `0fa2657943f0ae26b6464483e368f4269d6ef3a9ce939232a31e34ebdffbe39c` |

[预发布](https://github.com/C666249/Nexa/releases/tag/nexa-155-rc.1) 的摘要与本地一致。发布前后 Latest 均为 nexa-stable-154，stable 指向 365134f，nexa-stable-153 仍是 c3a9dc3，stable-update.json 仍是 e1e137e054fe545855251633a14ffeb52d74c7eb443a0fda52c4b8bca56d447e。

先备份再覆盖。恢复包仅为 c3a9dc3 在 CI 工作区改版本名与安装号重编。不会还原使用期间的数据变化。153 页面无法显示带后缀的版本名时，在 Android 应用详情查看。如果 ROM 拒绝同版本覆盖，保留现有安装及数据，勿卸载。正式后继版本需留意 155 已占用。
