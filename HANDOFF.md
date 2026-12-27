# Agent Core Next 交接

## Stable 169 candidate — natural checklist detach

基线 168 Stable 272a813f97b337822df14f21f3145aea308f8498。用户明确要求取消底部选择面板：子项长按拖出原清单、松手到普通区域，即独立待办；直接拖到另一清单即迁移，返回原位置取消；拆出的卡片可用原全卡合并拖回。保留现有全卡操作、状态及 FMV 动画、固定签名。候选等待真实模拟器与发布授权。

## Stable 168 candidate — 子清单长按拆分拖放

基线 167 Stable d29ebf1adc2ea02044eccdbb060827498d5d503a。新增独立子项手势和事务，单击编辑、复选完成、原整卡拖拽/待办与清单三类合并和 FMV 动画保持原样。长按330ms后拖动，子项原位留空间、真实克隆跟手，放到另一清单、拆为单条或移到下一日早清单（唯一匹配时追加、缺失时新建），无有效落点或取消则回原位。只在有效释放时持久保存一个记录集合，源/目标进度重算、唯一子项标识、保留源清单标题、拒绝提醒冲突；撤销只在源和目标仍等于提交结果时恢复，避免覆盖用户后续改动。飞行动画与源/目标高度同步，支持 reduced motion，不影响其他状态。候选只走隔离 CI，待模拟器真实触摸验证及用户认可后发布。


## Stable 167 candidate — Todo 果冻让位筛选修复

基线 166 Stable 17de03e09ac990af81d5609e8e32eb4ae1605391。历史独立 Lab 5dbf564 曾接入 FMV-SELECT-JELLY-001，当前主线仍只有等宽选中 CSS，无该物理动效（165/166 连点完成改动未删该组件）。按用户反馈恢复四个状态标签的真实横向宽度推挤、纵向延迟弹簧和实时 retarget；使用受约束的 flex 槽避免边缘裁切与邻项重叠。所有筛选入口统一状态、ARIA radio、减少动态效果及键盘导航；保持 166 待办即时保存、1.4 秒延迟、330ms 画勾及淡出、数据格式、Agent、签名和其他页面。清单新建时若标题留空，显示设备当地日期 M.D＋早/中/晚（12:00、18:00 分界）灰色提示；至少一个真实子项后提交才将建议标题写入真实记录，自定义标题和单条待办校验保持原样。本候选仅隔离验证，待本人验收和确认正式发布。


## Stable 166 — 连点完成先画勾，再淡出

以 Stable 165 e7ce5dc2c8b594ecdade3b1b88fe6a3d7c3cb427 为基线。复用候选 98910af129298c7f8488f2f20c4977baeb5c015c 的 Todo 实现。第二次点击仍即时保存完成，但同一行先在原位绘制 330 毫秒 SVG 勾，停 65 毫秒，再淡出 190 毫秒。淡出之后按原列表动效补位。切换标签取消动画、不改已保存状态；减少动效设置下跳过出场。保留 1.4 秒窗口；不改 Agent、签名、数据格式。459 项回归与两种动效模式的 Chromium 触屏验证通过；未做物理手机验收。

## Stable 165 — 未完成待办可原地连点完成

基线 Stable 164 2cc6fd6bdf317267313e57f1dad9d83626876bf9；复用通过 Android 编译的候选 afe89be498f70d9c6191b434f9ce82f9989b8e06（Actions 50200346575）。未完成页第一次点选后，状态即时保存为进行中，但卡片在原位保留 1.4 秒；窗口内再点一次直接完成，单击则到时移出。使用原有三态、真实存储和列表动画，不改变 Agent、签名、包名、数据格式及其他标签逻辑。457 项本地回归和 Chromium 触屏（含减少动效）通过，物理手机未实测。

## Stable 164 — Todo 新建面板底部固定生长

基线 163 Stable 0f4ade1e5cf290770893c7757df2c1216d14c1a9。仅修改 Todo 加号面板中单条/清单切换：保留 flex 底部锚定、现有玻璃、圆角及开场动画；将固定 190px max-height 改为 0fr→1fr 自然内容高度网格过渡（360ms，NexaMotion standard curve），支持反向与快速切换。子清单收起时 inert/aria-hidden，内容不清空。去除切换后延时自动聚焦，保留手动输入、原打开面板聚焦、键盘 inset 与分类/提醒逻辑；收起已聚焦子清单时键盘可见则移交标题，否则失焦。独立 Chromium 布局夹具实测底边及底部按钮位置不变、连续高度、反向及 reduced-motion；不是完整 Android 真机 FPS 验收。新增生产函数回归及镜像检查。未修改 Agent、FMV、签名、数据及下载器。

## Stable 163 — 会话视觉上下文（可独立回退）

基线为用户已验证单轮能正确识图的最新正式 162 77673ea72408dafb177c013fce5100f76ab56fa9（tree f322e61bfb67165df42ba906114ecf8e7e5aaca9）。保留原图首轮 JPEG/Base64 input parts、156 Agnes/DeepSeek 协议、162交互与附件授权。新增独立私有 noBackupFilesDir/agent_images_v1 缓存（64MB，超限逐出旧缓存；不是原始文件备份），原始聊天历史仅记录图片引用与供应商，删除会话清缓存。历史附件可点击预览实际发送的压缩图。模型通过只读 view_session_image 语义按需读取最近六个同一会话且同一已选网关的图片引用；实际图像以 user image_url part 追加在匹配 tool 回执之后，不把 Base64 混入工具文本或历史。旧图无法读取或切换网关时需要重新发送，不跨会话、网关自动转发。纯聊天不主动重发。追溯图片派生写入仍须 select_import_items 预览选择；多工具混合批次阻断。工作轨迹记录请求携带真实图片数量，不宣称服务商视觉推理一定成功；固定 note 不是 OCR。未修改其他功能。测试是模拟 wire 与本地逻辑，实际网关及手机待验收。若新视觉体验退化，按用户要求只回退本提交的视觉上下文增量，版本号递增，不清理原数据、不回退签名与双模型协议。162源码与发布保留。

## Stable 162 — 多模态与通用交互验收补强

基线：Stable 161 最新提交 8d9b6e05430c98856f42c0383cc04477e74bfc42。160之后另一组并行提交已实现原生图像 input parts、独立媒体预算、select_import_items 与全场景 ask_user，专用旧路由通过 choiceFromReply 的仅交互原生请求实现转换。保留这些实际实现，不覆盖对方源码。162补强：普通附件分析不注册导入候选工具；用户明确写入意图才可提出候选，引用已有待办或主题必须先在本轮读取证据；仍使用原有本机筛选编辑确认及版本化执行。交互调用必须独立一轮，混合批次一律不执行，防止用户选择前已规划的写操作。补充非编号的通用语义决策信号，真实选项仍由模型在 ask_user schema 中提供，不从正则生成。保留160卡片、159四线程、签名及本地数据。模拟测试与真机实际 API 需区分；无真实模型密钥联调。

## Stable 161 — 原生多模态与通用选择工具

基线 b11e477e440c5eeeca2797e35c5d6f359a3d0f06（160 Stable）。用户真机反馈 Agnes 图片分析格式校验失败，普通笔记方案仍要求打字选1/2。定位：附件 importMode 被分流至153遗留文本 JSON，阻止原生多模态；原生 ask_user 已存在但终态纠错只关注写入，专用旧路由未使用它。161：附件走原生 multimodal content parts，普通自然语言不需 JSON；图片本轮发送、不持久化；独立8M编码图像限制与原150k文本预算，保留156双供应商传输规则。附件模式不暴露直接写工具，新增 select_import_items 原生 schema（沿用 validateImportSelection），终止模型循环后交给原有可编辑多选导入面板，按明确选择本地执行；纯分析不需要导入，明确只读不注册导入工具。通用 ask_user 提示扩展所有语义决策；普通回答显式要求选择时让模型补调工具，专用旧路由采用独立只读原生选择转换请求，不提供任何写工具；实际选项由模型生成并校验，不从文本正则猜取参数；普通比较和开放问题仍正常答复。保留160卡片、159四线程、签名、业务数据。附件与选择测试为本地模拟，不等于真实 Agnes/DeepSeek 网关验收。官方参考：https://github.com/AgnesAI-Labs/AgnesAI-Models 与 https://api-docs.deepseek.com/guides/vision/ 。

## Stable 160 — 单一核验主卡与统一功能卡宽度

基线：已发布 159 Stable 78a926e657ee32654d85653c765018776c3ab792。用户反馈已核验绿勾卡与下方确认工具操作重复，主卡和回执宽度不同。160仅修改聊天显示/归档：原生任务执行前仍用真实确认 dock，未完成、失败、取消的确认保留；成功且完整回执后把同一个 Work ID 的确认快照归入主卡内默认折叠的“已确认执行”，移除重复大卡，保留原始授权内容。旧历史仅迁移相邻、已完成、有完整回执且 Work ID 或原始请求和所有步骤精确匹配的确认，非匹配继续保留，绝不从历史执行操作。统一工具、文件、回执、任务、输出及 dock 宽度为 min(89%,560px)，同一横向起点，普通聊天和思考轨迹不变。保留现有蓝色真实操作回执和详情/撤销入口；保留 Agent 协议、159四线程下载、原签名和业务数据。新增迁移与状态、宽度回归测试，真机效果待验收。

## Stable 159 — Lunaxy 四线程更新引擎复用

基线：已发布 158 Stable 57a2e73abde3e842b0f6672695c476041d8b5b9d。用户要求复用 Lunaxy 真实四线程 APK 下载，但只保留 Nexa 原有单条进度条。移植来源：C666249/LunaxyMusic 8560c17f4087c3146d3cb8880a1a8f6615f229f2 的 app/src/main/java/com/xingyu/music/update/RangeApkDownload.java 及 tests/V145RangeApkDownloadTest.py；Java 下载引擎仅修改包名与来源注释。NexaStableUpdater 复用原 HTTPS 跳转白名单和固定更新 manifest，所有 Range 请求带 identity；真实探测206后四个等分区间并行、各段断点续传/三次尝试/20秒低速检测，200兼容单线程。私有 noBackupFilesDir 下按版本号与 SHA-256 隔离分段，失败或暂停保留；成功完整合并校验、现有包名/版本/固定签名二次验证后原子重命名缓存 APK，旧版本分段清理；Android 安装确认取消后继续复用已验证 APK。UI 仍单条总百分比，按真实字节求和，不新增四条进度条。没有修改 Agent、FMV、业务数据、Stable 签名工作流或其他仓库。新增 Java 真实本地 HTTP 测试接入原 Node 回归，模拟服务器覆盖四并发、续传、截断重试、无 Range 回退、错误区间、SHA 和取消；实际 GitHub 网络速度与手机覆盖安装待真机验收。159安装本身仍由旧版下载器完成，四线程从159下载下一版时生效。

## Stable 158 — 确认历史与日程面板

基线 157 Stable 7176855233161c2cc67f97e03d5da86de27a132c。用户截图：确认工具操作面板关闭/重新进入后不再保持原样，日程卡日期与标题挤在同一段且标题过重。定位 workConsent 未写入 choiceHistoryMeta，结束后回落为普通文字历史。新增 pending/confirmed/cancelled 结构化快照，在释放 dock 前记录、结束后保存；恢复只能展示历史，不能重放；旧版明确终态文字尽可能恢复为卡片，已经丢失的数据不能凭空找回。日程卡沿用144的独立白卡、真实进度、笔画打勾和360ms展开，仅将日期/提醒时间/正文分层、压低标题与字号；旧步进标签只做展示层解析，不作为业务参数。新步骤保留完整正文展示字段，不修改 scope、授权、工具执行、156协议、FMV仓库、签名及数据键。真机效果待验收。

## Stable 157 — 原生交互面板与最近创建撤销
基线 156 Stable 350a4e47af2cf6715c7fc595613a527c36efd4e6。用户真机反馈 Agnes 已能创建并确认日程；但撤销范围、确认执行仍被模型以文字问答替代。新 native registry 注册 ask_user/ask_text，复用原有 choiceForm、底部 dock、笔画打钩、历史归档及取消机制；选择结果作为同一原生工具 ID 的回执继续，真实写入仍需本机授权。开放问题才 ask_text。普通选择等待不消耗模型执行 TTL，写入确认仍保留原有授权过期保护，HTTP 次数和上下文预算不放宽。最近完成的 native 创建批次仅依据连续版本记录和实际回执预览范围，支持单项或全部撤销，选择/确认后合并版本变更、先检查全部当前状态、真实存储回读及原有原生提醒同步、一次标记历史；不以 delete_todo 替代撤销。其他撤销仍走操作历史，不自动扩大范围。156 的 Agnes 和 DeepSeek 传输不改，FMV、签名、数据键不变。新增回归测试为模拟与本地记录，不宣称真机验收完成。

## Stable 156 · 用户已授权正式发布

2026-12-12 用户明确要求恢复既有 Stable 发布与应用内更新。使用已通过 Node 全量回归及 Android 编译的 Agnes 156 候选树 a82df4cfa39a5bf82e2dd2b750ab7ff50fbb8a5c（Actions 48983096570，build 成功，候选 sign 失败；未获得失败具体日志），只切换正式版本名与输出命名、对应身份测试和交接。保留 versionCode 156、com.nexa.app、原签名 pin 和原 Stable workflow/manifest 脚本；不改任何应用业务源码或镜像。155融合树以153为基础，154未获验收的其他补丁不全量混入。以原 stable 154 commit 365134fefd1f4e3b5d549550d7ae7cd2ef32994a 和候选提交作为双亲保留历史，不强推。153、154、155 RC1 及独立研究分支保留。真实 Agnes、DeepSeek 完整写入和提醒送达尚待手机验收；正式构建、签名与渠道状态以实际 Actions 和 Release 为准。

## 156 Agnes 专项候选 · agent-agnes-156

基线 d2ec8b2；仅通信适配、诊断与测试。详见 dev-logs/nexa-agent156.md。真实网关及真机待验收；以 Actions 实际状态为准。未修改 Stable。

## 155 融合开发 · agent-core-fusion-155

阶段四 482d744bebd3b2a31bbb02c1c5c33a6bc31009a2。Node 409/409，镜像、语法、版本校验通过。[双路云构建](https://github.com/C666249/Nexa/actions/runs/48976856849) 成功。[RC1 独立预发布](https://github.com/C666249/Nexa/releases/tag/nexa-155-rc.1) 附原签名的 Candidate、Recovery 及 SHA256SUMS。回退用 Recovery，避免卸载和降级覆盖。未更改 Stable，未测真实服务商。Windows 测试机空系统在 zygote/system_server 崩溃，未装包，下一步转云端安装核验。

阶段三 6c12d2b4d162e78bcf6a2d0809b3e8ab55be496f。node --test "tests/*.test.cjs" "tests/*.test.js" 407/407，36 镜像及 JS 语法通过。设好 Playwright 和 CHROME_PATH 后 node tools/fusion155-browser.cjs 通过 15 个完整页面场景。二次审查修正数量重复计算、日期错月、额外创建和专用模型路径直接执行。真机与两家真实模型未测。下一步构建候选，代码回退点 2d4c1f6。

阶段二 97748c83e8b03b535953757896a49add5af8317c。新增 nexa-agent-goal.js 的可核对约束，native 层保存授权范围、依赖与真实效果编号。重复 ID、时间基准、失效授权、欠覆盖测试先红后绿。旧测试中改名与单条丢回执用例显式提供对应目标，避免借用三日请求。完整 Node 405/405，36 份镜像一致，隔离 Chrome smoke 通过。下一步是手机页面多场景验收及打包。回退 ddd639b。

阶段一 62cdfa65577b23424222eca47383e52fe11c4f21。用 git show 读取 Dot 固定评审树，具体反例和验收见 AGENT_FUSION_REVIEW.md。node --test "tests/*.test.cjs" "tests/*.test.js" 398/398，含六个新增协议与诊断用例，旧模型默认值断言随协议更新。模拟联调，未读取用户 API Key。下一步是目标覆盖和审批边界，回退到 df8521a。下文为旧分支记录。

## 当前 · 阶段 C · agent-core-next

**构建验证完成，尚未发布。** [3566aa5 的 GitHub Actions](https://github.com/C666249/Nexa/actions/runs/48973465028) 在 2 分 28 秒内通过，包含资源比对、Node 回归和 :app:assembleRelease。此后的本次收尾提交只更新交接说明。未签名、未上传可安装 APK、未触发 Stable 发布。runner 对 checkout@v4、setup-node@v4、setup-java@v4、setup-android@v3 给出旧 Node 运行时警告，setup-java 另有 v4 弃用提示，后续单独验证升级。

交接时远端 stable 保持 365134fefd1f4e3b5d549550d7ae7cd2ef32994a，正式 nexa-stable-153 标签仍是 c3a9dc3，Release 非草稿、非预发布。不要从远端 stable 重新起步。依次查看 [研究](AGENT_RESEARCH.md)、[技术决策](AGENT_DESIGN_DECISIONS.md)、[运行链与手测](AGENT_ARCHITECTURE.md)。应用代码可用 git log -1 -- ui 定位。

提醒证据边界见 android/app/src/main/java/com/nexa/app/MainActivity.kt 的 scheduleTodoReminder 与 verifyAgentReminder。前者写 ReminderStore 后请求调度，后者仅查同一 ID、时间一致且尚未 fired。即使通过也不保证通知送达。历史提醒触发或后来被修改后，恢复复查可能显示待核验。不要据此新建替代项。

最新应用提交 1d7496d3d74d104bfc36587be17956cd4e091f78。回退到 7cedf70 是阶段 B，eed2159 是旧入口，c3a9dc371bd8ec593c9db4d6177c0582260be165 是用户认可基线。回退应另建分支，保留数据备份与稳定标签，不改远端历史。下方是按时间倒序的阶段记录。

- ui/nexa-agent-native.js 检查本轮目标、操作对象、过期确认和未解决的写入错误。ui/nexa-agent-core.js 共享 ID 引用规则。ui/nexa-agent-versions.js 只对原生创建和提醒的成功版本附加操作编号、工具名。ui/nexa-agent.js 在恢复时查询独立版本日志。无匹配、重复、已撤销、时间或内容变化均不能补记。仅对账，无中断后自动续写。所有镜像同步。
- tests/harness-work.test.cjs 新增 7 个回归用例，均先复现失败后修复。node --test "tests/*.test.cjs" "tests/*.test.js" 在 Node 24.16.0 通过 392/392，35 个资源一致，node --check、git diff --check、Manifest XML 和应用标识核对通过。node tools/harness-smoke.cjs 再次通过。阶段 B 的 [无签名验证](https://github.com/C666249/Nexa/actions/runs/48973077379) 成功。
- 未拿到模型 API 凭据，未发起真实模型请求。无真机、无签名候选包、无更新渠道发布。模拟桥不能证明系统调度和通知送达。尚未量化 token、成本和真实成功率。需要在设备逐一验证两个网关、长静默、上下文切换、权限关闭、进程终止和旧历史。不要在日志、提交或 issue 中放密钥、推理正文和私人数据。
- 先读 AGENT_ARCHITECTURE.md 的验收表。模型负责从用户目标提出任务和日期，程序能验证的是获批清单，不会独立推断任意自然语言隐含的总数，请确认前核对预览。正文防误报只能覆盖常见表达，状态机只认真实证据。保留旧入口的专用任务未整体迁移；native 卡片不能自动续做。下一步优先用脱敏真实网关事件补契约测试，复核日期、旧 Work、记忆和提醒，不宜直接合并 Stable。

## 阶段 B · a812b4e6e43df62c9c77acf46dfffcce2ea4d364

agent-core-next 已接入 WebView。ui/todo.html 加载脚本，nexa-agent.js 的 send → runNative 复用 153 上下文、卡片、workConsent、executeVersioned 和桥。ui/nexa-agent-native.js 负责原生模式的工具提案、执行和回读。普通问答、非专用多步骤请求优先走新路径，附件、记忆专项、直接提醒、打开、富输出和原 Work 恢复仍走旧入口。原生模式每批变更需明确确认。原始 153 直接模式仅在专用路径保留。服务商不接受原生参数时只在工具开始前回退，兼容模式写入另需确认。

验证：node --test "tests/*.test.cjs" "tests/*.test.js" 385/385。35 份镜像逐字节一致，所有 ui/*.js 通过 node --check，Manifest XML 可解析。tests/harness-work.test.cjs 运行真实 Host、版本快照和 153 日期解析器，模拟存储、模型与原生桥。tools/harness-smoke.cjs 用 Playwright（NODE_PATH 指向已安装模块，CHROME_PATH 指向 Chrome）加载真实 todo.html，在临时浏览器上下文发消息，空检索后取消无写入，再确认后浏览器 localStorage 有 3 条待办、模拟桥有 3 条 20:00 调度，重载零自动请求。原生 Android 和真实服务商尚未验证。阶段 0 / A 的无签名 Actions 48972123575 / 48972440212 成功。阶段 B 的构建须核对 GitHub。

回退到 eed2159 可恢复 153 的聊天入口，不回放写入。下一步优先复核恢复、正文误判、重复调用和供应商差异。严禁按旧 Work 步骤恢复 native 卡片。手测用例见下方及 AGENT_ARCHITECTURE.md。

## 阶段 A · 79bebc04474a19a93309028354c69afec5286c75

已在 agent-core-next 实现 ui/agent-harness.js 的流式/整包解码、逐 ID 结果、参数纠错、轮次上限、取消与超时。nexa-agent-core.js 按处理器权限生成原生工具定义并共享 153 参数校验，nexa-agent-client.js 提供 DeepSeek Flash 和 Agnes 区域配置。镜像同步。此阶段未切换 UI 入口。

先写 tests/harness-native.test.cjs，缺模块失败后实现。node --test "tests/*.test.cjs" "tests/*.test.js" 376/376。Node --check 全部 ui/*.js，34 个 assets 逐字节一致，Manifest 可解析，包名版本未改。模拟 HTTP 返回的 tool_calls 已经调用真实 153 Host 的模糊检索，下一次请求验证返回 ID、匹配与提醒；单独验证多轮纠错、SSE、迟到取消。没有供应商密钥，不能据此判断线上成功率或成本。阶段 0 CI 48972123575 当时运行中。

接手先读 tests/harness-native.test.cjs，再把新路径接入 WebView 并在写入前后做本地验证。当前阶段回退 7767706，应用与 153 内容相同。旧客户端和原 Work 仍可用。

分支 agent-core-next。阶段 0 的应用代码与回退点均为 c3a9dc371bd8ec593c9db4d6177c0582260be165。用 git log -1 和 git log -1 -- ui 查看分支头与最新应用提交。远端 stable 另有 154，禁止用它替代基线。

已读 AGENTS、WORKFLOW、DELIVERY_RULE、PROJECT_STATE、README-NEXA、153/154 日志、两版差异、客户端、核心、Work、Host、历史与检索测试。AGENT_RESEARCH.md 固定五个源码快照，AGENT_ARCHITECTURE.md 和 AGENT_DESIGN_DECISIONS.md 记录边界。新增仅开发分支的只读 CI，未更改应用。

Windows Node 24.16.0，node --test "tests/*.test.cjs" "tests/*.test.js"。初次 CRLF 检出 365/367，两处 LF 正则失败。按 Git blob 原字节重测 367/367，git write-tree 与原始 tree 一致。云构建、真机与付费/免费模型均未验收。

下一步先测原生工具往返，再接本地确认和核验。保护 FMV、历史、记忆权限、应用标识、签名、稳定渠道与双份 assets。验收用「帮我制定未来三天的六级阅读训练计划，每天创建一个独立待办，并在晚上8点提醒我。先让我确认计划再执行。」先检查无写入，批准后查三条不同 ID 与三次对应日期的 20:00 原生提醒。空笔记不应阻断，取消后零新增。
