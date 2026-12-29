# Nexa Project State

## Stable 172 candidate — provider vertical box turnover

以正式 171（4f36719e0c3ae44f82c03eca731e241375b8cdf0）为基线，仅 UI 层复用 Study Hub 的垂直 90° 双面方盒机制，保持胶囊实际宽度、原生手势、模型路由和列表数据。Chrome/Android 候选验收与 release notes 随独立分支，未经授权不发布正式版。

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

## agent-agnes-156 · 156 RC1 候选

从155 fusion基线 d2ec8b2 进行Agnes专项适配，DeepSeek及本地业务逻辑不变。真实网关、签名发布状态以实际验证和Actions为准。

## agent-core-fusion-155 · 候选开发

以 df8521a 为底稿，分支未合并 Dot 或 154。当前应用 6c12d2b。原生工具链、目标范围和页面回归已完成本地验证，构建与设备验收状态以 HANDOFF.md 首节为准。下文为历史。

## agent-core-next · 开发分支

当前应用提交 1d7496d，阶段 C 增加独立版本对账、失效确认和不同目标的防护。Node 392/392，隔离 Chrome 通过，模型和 Android 桥是模拟。下一轮请从 HANDOFF.md 首节接手。

阶段 B 代码 a812b4e，已把非专用聊天和多步骤请求接入原生循环。确认后由版本化执行器写入，逐项比对存储与 Android 提醒桥。无真机结论，未发版。回退点 eed2159 恢复旧入口。

阶段 A 代码 79bebc0，原生工具协议在模拟网络与真实本地检索链上通过。后续 UI 和写入集成以 HANDOFF.md 首节为准。

用户认可基线为 1.0.153，versionCode 153，com.nexa.app，c3a9dc371bd8ec593c9db4d6177c0582260be165。154 仅作比较。该分支没有发布授权，构建只验证未签名 APK 编译。研究、动态进度和未验证项见 AGENT_RESEARCH.md 与 HANDOFF.md。

## Stable 1.0.153 (versionCode 153) — 149 baseline + selective retrieval backport

- Restore the exact officially published Stable 149 source tree (`dbe26de46a3b5b78e0e26f007bb1b2470150f77e`). Selectively transplant the Stable 150→151 retrieval diff: ranked exact/omission/typo/related matching, real visible reminder ID context, bounded search recovery, candidate ambiguity checks and simple reminder routing. Keep the original 149 transport, memory permissions and UI/motion; do not import 150 memory changes or 152 engine changes. Same Stable package, signing and release workflow. Preserve Git history; backup before moving from 150–152; newer data compatibility and physical device behavior require validation.
- See `dev-logs/nexa-stable153.md` for precise scope.

## Stable 1.0.149 (versionCode 149)

- Agent transport validates UTF-8 and completion signals before returning a response to either the ordinary chat or Work executor. Visible previews come from a reply string. Completed plain-text responses remain supported. Display-only JSON wrappers are decoded before rendering, and internal event text and leading reasoning tags enter the existing format-repair path.
- See `dev-logs/nexa-stable149.md` for reproduced 148 failures, user-visible behavior and verification scope.

## Stable 1.0.148 (versionCode 148)

- When a live planner returns its steps, the list opens below the existing divider over 360 ms. The receipt counter still advances only after successful execution. Restored lists open at their final height. Reduced motion presents the steps immediately.
- Retrying after the final checkpoint could leave a fully receipted plan running indefinitely. Resume now revalidates through the existing entry point and saves the completed state without replaying tools. See `dev-logs/nexa-stable148.md`.

## Stable 1.0.147 (versionCode 147)

- Compact single-record operation receipts use a single right-aligned, non-wrapping action rail with hand-inked document/detail and history/undo SVGs; accessible labels, original target metadata and actions retained. Deleted records do not expose detail; no version history action without a receipt version ID. Restored receipts use the same renderer. No change to 146 composer, reader transitions, execution, storage, signing or FMV. Physical visual acceptance pending.

## Stable 1.0.146 (versionCode 146)

- Agent performance correction atop 145: width-only composer observer, no focus-driven composer measurements, suppress redundant IME scroll-intent scans, defer dirty measurement until native IME settles. Retire speculative offscreen intrinsic-height CSS (all actual rows/history retained); preserve five-line continuous composer and reminder choices. Receipt-linked operation history returns directly to chat, sidebar entry remains hierarchical; internal memory reader push/pull transitions share original 340ms easing with inert outgoing visual copy. Existing data, Work, signing, updater and FMV unchanged. Native device profiling pending; no claimed measured FPS.

## Stable 1.0.145 (versionCode 145)

- AM/PM choice uses original time expression and explicit future options. Local reminder, ordinary tool loop and Work set_reminder pause for selection then continue with the same target, preserving safety checks and receipts. No automatic next-day rollover: next-day options must be explicitly selected. Multi-line textarea grows and shrinks with a measured 220ms transition, capped at five lines, internally scrollable. Enter inserts newline; send button or Ctrl/Meta+Enter sends. Older offscreen message and collapsed trace rows use content-visibility where supported; all history, search, and model context retained. Physical keyboard/scroll and long-session performance acceptance pending. Signing, storage keys and FMV unchanged.

## Stable 1.0.144 (versionCode 144)

- Chat memory document links return directly to the existing chat; sidebar workspace retains hierarchical navigation. File editing and per-file history preserve entry origin. Work plan presented as a standalone rounded receipt card with title state glyph, actual count, slim progress track, divider, filled green checkmarks with original ink animation, and existing conditional resume action. Restored checks are static. No fabricated links or progress; Work executor, persistence, 143 interaction fixes, signer and FMV unchanged. Device visual acceptance pending.

## Stable 1.0.143 (versionCode 143)

- Agent-only interaction/performance patch atop 142: native IME captures bottom intent once and avoids repeated rich scheduling; skip clock-only mutation follow, coalesce latest geometry checks, cache fixed canvas size. Jump touch isolation mirrors attachment control, pure stationary opacity fade with original landing curve. Manual trace disclosure cancels automatic follow and preserves reading position; existing curtain row order, easing and height preserved. Stable signing, data, Work modules and FMV unchanged. Physical-device FPS and IME acceptance pending.

## Stable 1.0.142 (versionCode 142)

- Performance-only release: replace global sheet rescans on every mutation with connected added-subtree discovery; reveal observers bind newly added elements rather than rescan every surface. Batch FLIP destination reads before animation writes in reflow and completion. Skip duplicate IME geometry updates and byte-identical successful history saves. All real writes, reminder verification, existing curves, durations, Work modules, storage keys and signing remain unchanged. Device profiling/acceptance pending. If performance still regresses, consider a new higher-version release based on pre-Work Stable137 after backing up and verifying newer data compatibility; do not overwrite user history or force-reset stable.

## Stable 1.0.141 (versionCode 141)

- Fix trace curtain row overlap: replace compressible grid tracks with intrinsic-height non-shrinking flex rows; measure natural height after cancellation, preserve forward/reverse stagger, clip curtain while collapsing. Semantic icons, spinner, ink checks and disclosure rotations remain unchanged. Chromium minimal reproduction confirmed old grid compression and 42 fixed curtain heights without overlap. Stable 119/137/138 deletion function, curveAway, list stack and lower-third reveal implementation identical; relevant CSS 119/138 identical. No evidence operation journal caused manual swipe regression. Preserve 140 deletion fixes pending device validation; no additional Todo motion changes. No FMV changes.

## Stable 1.0.140 (versionCode 140)

- Reader-local confirmation overlay for version undo/restore, clear history, discard edits; no file:// browser dialogs. Inline durable undo receipt or explicit conflict/error; retain expanded record on outcome. Undo compares record content independent of object property order and absent optional empty reminder, verifies persistent data, preserves later edits, verifies restored native reminders. Swipe deletion removes only target, avoids redundant route-entry rebuild, preserves surviving stack nodes, starts FLIP synchronously and suppresses lower-third reveal replay during reflow. Existing motion geometry, Work modules, identity and FMV unchanged. Physical-device reproduction/acceptance pending.

## Stable 1.0.139 (versionCode 139)

- Merge local patches 01–05 on top of released 138. Clarify instead of redundant text confirmation (narrow local fallback; existing safety policies intact). Docked choice and Work consent cards have independently scrolling contents and transparent, non-overlapping action footer. Quiet assistant callouts, preserve warning/caution. Sparse semantic SVGs use actual tool/stage IDs; generic observed running phases use 12-spoke spinner -> ink check/failure, pure narration stays text. First-line centered icon/state/duration, persistent glyph layers, bounded stagger on real events, same state treatment in plan cards. Preserve Work plan executor, memory ranking, journal, existing data and signing. No FMV changes. Device QA pending.

## Stable 1.0.138 (versionCode 138)

- Agent plans with receipt-driven cards, guarded continuation, bounded local semantic ranking with citations, operation history and memory versions. New work/versions modules load before the existing Agent. Android private version journal and reminder record readback. See dev-logs/nexa-stable138.md for scope, limits and tests. Existing Stable identity and FMV unchanged.

## Stable 1.0.137 (versionCode 137)

- History activity timestamps advance only when a user message is accepted for sending (including attachments/local commands). Browsing, switching, saving drafts, model/tool responses, confirmations, renaming and pinning do not move a conversation into today's date group. Existing updated timestamps retained; new unsent drafts use creation time. Archive sorted by activity, pin order independent. Previously overwritten dates cannot be reconstructed reliably. No change to FMV, data identity, or 136 motion/card fixes.

## Stable 1.0.136 (versionCode 136)

- Latest jump button entry and exit follow the same spatial/opacity trajectory in reverse: 340ms original cubic-bezier(.18,.78,.24,1) and mathematical reverse (.76,0,.82,.22). Remove independent press-scale/shadow rebound. Keep canvas backing dimensions based on stable layout and retire glyph after fade. Landing curve unchanged.
- Structured, inert choice archives for single/multiple selections, memory confirmations, attachment import candidates and generic tool confirmation. Persist title/options/selection/confirmation or cancellation, including docked pending form; restore interrupted pending forms as read-only, never re-run old callbacks. Receipt takes priority on successful write. Old text-only confirmation cards restored as explicitly unknown-selection archival shells. No FMV changes. Device verification pending.

## Stable 1.0.135 (versionCode 135)

- Version naming unified from this build onward: versionName 1.0.N, versionCode N; native installed-version label displays only versionName. Maintain increasing versionCode, package and signing identity. Historical releases unchanged.
- Memory audit disclosure uses independent 14px HTML rotor around persistent SVG; isolate direct status icon CSS from nested audit icon, suppress inherited ink/press transforms, 180deg 420ms FMV easing, fixed center. Keep successful trace header unchanged. Device visual acceptance pending. Agent engine/retrieval/undo not included.

## Stable 1.0.128 (versionCode 134)

- Settings > Check update subtitle reads installed package versionName and versionCode from Android PackageManager, displays `当前版本 1.0.128 · Stable 134` (dynamic values). Invalid/unavailable bridge shows explicit unavailable label. Existing Stable updater, signature, data, gestures, and FMV unchanged. This is a small settings-only release, not the planned Agent engine/retrieval/undo upgrade.

## Stable 1.0.127 (versionCode 133)

- Latest-message button stays mounted; explicit visible state, reversible opacity/transform transitions and delayed glyph retirement. Jump suppresses reappearance throughout landing, paints before reveal, keeps outgoing icon unchanged and canvas active until fade finishes, stops hit testing immediately on exit. No changes to landing speed curve, arrow/orbit geometry, FMV, memory analysis or data. Reduced motion supported. Device visual acceptance pending.

## Stable 1.0.126 (versionCode 132)

- Both Agent trace and memory audit disclosure chevrons follow FMV-DISCLOSURE-TODO-001: one visually centered SVG, 180-degree rotation, 420ms cubic-bezier(.22,1.35,.36,1), target aria-expanded updated at animation start instead of waiting for native details.open. No initial mount motion, interruptible CSS retargeting and reduced motion support. Audit curtain uses a zero-padding measured shell and cancels from current presentation height. Existing trace cascade, memory analysis, scroll landing, FMV repository untouched. Device visual acceptance pending.

## Stable 1.0.125 (versionCode 131)

- Complete memory analysis loop: complex memory queries route to model, `memory_read` and model `memory_manage` reads return current real Markdown pages as separate turn-only evidence; model continues until rich reply/output. Actual source file cards appended after reply; partial reads disclosed. Initial recall plus raw evidence capped at 12,000 characters, per page 3,600, max 8 read calls; sequential pagination, common-credential filtering, disabled recall blocks remote reads. Local simple queries and mutation confirmation preserved. Existing FMV/scroll/identity unchanged. Device and real provider validation pending.

## Stable 1.0.124 (versionCode 130)

- Memory management supports normal model tool routing (`memory_manage`) in addition to precise offline commands; validated local dispatch, model-proposed adds and all edits/deletes require confirmation. Unrecognized memory wording can use normal model request when configured. Local list/read render real file content as grouped Markdown first, then live file links; distinguish initial placeholders from personal memories, show actual pending count and explicit overview truncation. Single file shows full Markdown. No extra model request for local reads. Existing reminder, 129 landing and FMV unchanged. Device/provider validation pending.

## Stable 1.0.123 (versionCode 129)

- Latest-message jump uses one continuous distance-aware inertial landing for both arrow and three-axis working glyph. Accelerate smoothly, cruise based on distance, decay near current bottom (65ms time constant), converge to within 0.5 CSS px and 64ms target stability before exact alignment. No forced final scroll. Streaming height changes are tracked per frame; logical position avoids quantization stalls. Cancel on manual scroll/session/close; preserve reduced-motion path and existing follow/visibility/keyboard behavior. Disable scroll anchoring only during jump. FMV unchanged. Device visual validation pending.

## Stable 1.0.122 (versionCode 128)

- Local memory chat router: inventory and individual document cards read actual persisted files, no API; explicit add including AGENT.md, unique or selected line-level edit/delete with confirmation and optimistic stale-file guard. Memory cards restore as live file links, not historical copies; full Markdown in existing reader. SVG memory audit chevron remains mounted and rotates with aria-expanded, reversible curtain. Reject nested/quoted control JSON at model reply, stream and fallback boundaries; preserve runtime validation. Existing reminder flow, FMV and signing unchanged. Device acceptance pending.

## Stable 1.0.121 (versionCode 127)

- Explicit single reminder commands use existing local time parser and guarded Todo/Reminder tools, no model roundtrip; preflight time, reuse unique exact pending target, create only if needed, schedule using actual receipt ID, report partial failures. Narrow continuation can resume immediately preceding successful creation without duplicate; model-driven reminder turns cannot finalize before successful reminder receipt, bounded retry. Normalize safe decimal-string reminder IDs, accept validated wrapped reminder control through existing authorization checks, suppress quoted control JSON from fallback. Memory nav transparent, heavier icon/text. FMV unchanged. Device/native alarm delivery pending.

## Stable 1.0.120 (versionCode 126)

- Keep one fixed trace before all turn results; remove later-round reparenting. Pending choice and confirmation cards move to independent flex dock above composer, return to chat on settlement, hide overlapping latest jump while pending. Waiting grid continues bright green animation; active elapsed excludes user waiting. Real retrieved memory excerpt exposed in trace and persisted in history, exact same text appended to normal model request; no claim of adoption. Memory v125 loader test corrected for new script. No FMV changes. Live provider/device acceptance pending.

## Stable 1.0.119 (versionCode 125)

- Nexa Memory Engine v1: sidebar Memory navigation, five editable Markdown documents in an independent atomic native JSON workspace (real MD export; Web fallback localStorage). Existing sanitized rich reader, editing and candidate review. Explicit local remember command bypasses model/key requirement; opt-out controls for retrieval and local rule-based candidate discovery. Context uses bounded approved docs and related lines, no model-side autonomous writes, no secrets by common patterns, no server added. Memory context sent only when enabled; current request and built-in tool validation take precedence. No FMV changes. Device/CI validation pending.

## Stable 1.0.118 (versionCode 124)

- Single expandable nine-cell clock header above grey trace entries, no task-progress label. All nine cells use approved 1.4s / 0.14s phase-offset luminance wave #649783. End freezes active elapsed; curtain folds bottom-to-top and reopens top-to-bottom with stagger and interruptible height animation. Pause clock for explicit user confirmation; persist actual elapsed, legacy unknown remains unknown. 3.8px orbit, keyboard and FMV unchanged. Device validation pending.

## Stable 1.0.117 (versionCode 123)

- Default-open real-time grey task trace. Model route/response/analysis-state/stream/validation are observed milestones, deduplicated per round, with breathing active dots and stroke-grown success ticks; tool counts show matches vs returned records, not claimed per-note reading. Current nine-grid and tenths-of-second clock remain, redundant two-row summary hidden. Completion waits for tick drawing then reverse-folds; historical traces stay collapsed and can be reopened. Follow only existing user-scroll intent, never show private reasoning or fake progress. Orbit 3.8px, keyboard, close animation, package identity and FMV repository unchanged. Device/CI validation pending.

## Stable 1.0.116 (versionCode 122)

- User-selected 3.8px nominal orbit dot diameter (point=1.721; 2×1.104×1.721=3.799968 logical CSS px on 24px canvas). Depth variation unchanged; theoretical diameter range 2.71–4.89px. Keep uniform slate #47596c, short tails, arrow, orbit, surface, Agent reverse close and keyboard/attachment fixes unchanged. No FMV update. Device visual acceptance pending.

## Stable 1.0.115 (versionCode 121)

- Restore uniform slate #47596c orbit dots/trails matching the arrow, retain enlarged size. Explicit inverse Agent close phase keeps surface mounted 560ms, reverse child reveal, delayed shell opacity; rapid reopen cancels retirement. Plus touch tap owns touch events, rejects drag/multi-touch/cancel, suppresses compatibility click, no focus/blur. Wrapped read-only tool commands are revalidated and dispatched through existing runtime, other control replies rejected for protocol repair; prevent streaming/partial tool JSON leaks. No FMV repo changes. Device IME and animation validation pending.

## Stable 1.0.114 (versionCode 120)

- Three-axis orbit material: point radius 2.185 (1.90x Stable 119), three per-sphere radial gradients purple-blue, orange-yellow, ice-blue-green; upper-left highlight, no extra halo; matching short fading trails (.034, 14 samples, .42 opacity, .68 width). Retain 24px drawing surface/35px button, original orbit, depth, dark slate arrow, scroll-intent gate and compact map toolbar. Nexa-local optional Canvas material extension only; FMV repository and pure geometry untouched. Device validation pending.

## Stable 1.0.113 (versionCode 119)

- Nexa-only compact mind-map toolbar: five icons for layout cycle, fit, combined branch toggle, fullscreen and more. All five existing layouts remain; explicit +/- and PNG in popup; existing pinch retained. Menu closes on outside tap, Escape, system back before fullscreen; fullscreen restores viewport/controls. Layout changes reuse prior node positions. Inline fitted maps no longer own vertical scroll; zoomed maps and fullscreen retain pan. Source note, chart/table actions, orbit preset and identity unchanged. FMV repository untouched. Device acceptance pending.

## Stable 1.0.112 (versionCode 118)

- Improve 35px Agent latest-message indicator legibility following device screenshot: points +15% radius, same-color short fading trail length .032 (previous .018), 14 samples, opacity .46 (previous .25), stroke width .62 (previous .40). Retain three-axis precession, approved mist blue/violet/teal palette, slate arrow, surface size/shadow, manual-scroll-only visibility and all other behavior. Device visual validation pending.

## Stable 1.0.111 (versionCode 117)

- User-approved final orbit palette: mist blue #587B9D, muted violet #796B9A, teal #527F77, inherited faint short tails (.018 phase, 11 samples, .25 opacity, .40 logical width), slate arrow #47596C. Restore the original low-saturation visual direction; no white starlight or dark underlay in Nexa. Keep FMV precession default, all three reusable modes in FMV, original 35px face and manual-scroll-only visibility. Device acceptance pending.

## Stable 1.0.110 (versionCode 116)

- Replace rejected chaotic trajectory with FMV-ORBIT-MOTION-001, fixed source C666249/FMV@7e0f039e7e1b48dcccc4fdbec33a909274aec57f. Three-axis precession is the selected default; 3/5-point circles available in reusable core and FMV lab, not a new in-app settings selector. Black solid dots, brighter white tapered starlight trails with subtle contrast outline, black down arrow. Existing 35px surface/48px hit target, busy morph, inline green grid/time and strict manual-scroll visibility retained. Device acceptance pending.

## Stable 1.0.109 (versionCode 115)

- Three unequal masses in 3D Newtonian encounter sequence, offline RK4, relative energy drift < 5e-8, 570 display samples, 18s loop with visual-only blend. Depth scaling, variable speed and separation, three faint colored trails. Existing arrow morph and strict manual-scroll visibility gate unchanged. Device acceptance pending.

## Stable 1.0.108 (versionCode 114)

- Latest-button animation samples the classic equal-mass Newtonian figure-eight three-body periodic solution (offline RK4, 192 samples, loop closure < 4e-8), projected into a tilted view with depth-dependent size/opacity. Existing gather-to-arrow transition retained.
- Strict user intent latch: only vertical upward browsing with actual negative scroll displacement can reveal the latest button; content growth, streaming, entry pins, layout/IME and programmatic search do not arm it. Horizontal table gestures/taps do not detach follow mode. Returning or jumping to bottom resets the latch. 340ms entrance fade, reduced-motion respected. Device verification pending.

## Stable 1.0.107 (versionCode 113)

- The single centered latest-message button reflects the same busy state as the composer stop control. When away from bottom, three perspective-scaled dots orbit an ellipse while working; on completion they gather and fade as the downward arrow is drawn. Tap always jumps to latest, never stops work. The inline green nine-grid timer remains unchanged. No animation frames when hidden or settled; reduced-motion shows static glyphs; other overlay surfaces suppress the control. Real device visual validation pending.

## Stable 1.0.106 (versionCode 112)

- User clarification: restore the thinking indicator and decimal elapsed time to the original inline reply/message position. Composer overlay contains only the centered Lunaxy-style down arrow when away from the latest message. No fixed thinking capsule, no extra composer height. Green nine-cell animation and real provider phases retained. Device validation pending.

## Stable 1.0.105 (versionCode 111)

- Restore the original FMV nine-cell perimeter animation with green dots and one-decimal real elapsed time; no circular spinner in the activity capsule.
- Port Lunaxy Stable AgentLatestJumpView geometry: centered 35px visual circle, 48px touch target, fixed gap above composer, subtle layered shadow. Retain visible down arrow while working per Nexa navigation requirement; separate status capsule below when active. Existing smooth scroll, math, tables and config preserved. Device verification pending.

## Stable 1.0.104 (versionCode 110)

- Green rotating activity capsule above composer, actual provider phase and elapsed turn time at one decimal; smooth jump-to-latest action when off bottom, cancelled by manual scroll.
- Violet compact Markdown bold and headings, explicit blue emphasis; longer ordinary bold remains black.
- Bounded local TeX-to-MathML renderer for common formulas, code-span protection, safe DOM; unsupported syntax preserves source. No remote dependency. Device acceptance pending.

## Stable 1.0.103 (versionCode 109)

- Both GFM and structured tables use a compact Study Hub-inspired grid: subtle horizontal/vertical lines, tinted header, alternating rows, rounded outline; horizontal-only local scrolling remains.
- Adds bounded native DOM cards, ordered steps, timeline and metric blocks alongside existing charts, tables and adaptive mindmaps. Model selects presentation according to intent and data, with prose-only allowed; no executable model UI.
- Model settings moved into an independent blurred, rounded overlay with explicit close/save/cancel, layered Back, focus isolation and native IME space. Chat and key storage are retained. Device verification pending.

## Stable 1.0.102 (versionCode 108)

- Agent Markdown and structured tables use compact natural-width rows and a horizontal-only local scroll surface; vertical travel belongs to the parent chat. Short cells remain on one line, long cells may wrap at a bounded width.
- Open and ordinary history selection pin latest content, while explicit history search locates the match. Current conversation deletion is atomic, with a diagonal paper-fragment retirement into an unsaved new chat; motion respects reduced-motion and interruption.
- Fixed-signature updater keeps a fully verified private APK in noBackupFilesDir, revalidates before reuse, retires only its own pending Stable install sessions on explicit retry, retains the package after cancellation and cleans obsolete versions. Device installer and motion acceptance pending.

## Stable 1.0.101 (versionCode 107)

- Agent accepts safe display-only plain text and recoverable reply envelopes; malformed tools/imports remain non-executable. Preserve preview during repair and distinguish waiting promises from substantive replies.
- GFM and structured tables share intrinsic column widths, horizontal scroll and edge fades; no forced mobile-width table compression. Compact 1em nine-dot status, centered.
- Adaptive mindmap layouts (radial, vertical, horizontal, flow), compact initial fit, collapsed oversized branches, pinch/scroll/zoom, full-screen dialog and Back handling. Preserve bounded validation and node growth. Device and live-provider acceptance pending.

## Stable 1.0.100 (versionCode 106)

- Clarify actual provider, configured model and route in live request traces; identify local note statistics as no model call. Test connection shows hostname and region-specific 401 guidance, never auto-rotates keys across regions/providers. Existing keys/routes unchanged; real user credentials not tested.
- Agent editorial typography: 14px regular reply, compact 12–13px record/choice text, distinct heading/emphasis. Safe sanitized Markdown callouts (NOTE/TIP/IMPORTANT/WARNING/CAUTION), blockquote rail, inline code, fenced code language and copy, six allowlisted local SVG heading symbols; ordinary Emoji remain Unicode text. Preserve sanitization, actual tool/file actions and current animation/IME behavior. Device visuals pending.

## Stable 1.0.99 (versionCode 105)

- Agent shows actual request/response/validation phases, current elapsed time, and at most two recent completed tool states above the composer. Full trace remains expandable. No simulated work or reasoning transcript.
- Wait for native artifact callbacks before ending output processing; confirmed files receive a short green completion line. Failure, missing host and timeout never show success. Completion follows the correct file card across history restore.
- Agent reply only: higher-contrast 16px type, larger headings, stronger emphasis and more paragraph space, without changing input, user messages, pin motion, native file actions, backup, or release identity.

## Stable 1.0.98 (versionCode 104)

- Keep the same persistent pin and concurrent 620ms flight, and sample the retracting menu geometry before any per-frame style writes. Only moving cards are promoted to animation layers; still cards can yield opacity without redundant transforms, and idle rows are untouched. Cache the gradient stops once per flight. No changes to data, packaging, signing, cancel-pin, or attachment-keyboard behavior. On-device smoothness pending.

## Stable 1.0.97 (versionCode 103)

- Fix potential final-frame pin flicker: animate the destination button's own persistent SVG, no separate flight proxy or opacity handoff, no transform reset at completion. Fixed local anchor during slot growth, same gradient retained through solid terminal state. Preserve 620ms concurrent flight, reverse menu, unpin touch target, and keyboard. Source-level continuity tests; WebView device validation pending.

## Stable 1.0.96 (versionCode 102)

- Symmetric native upright pin path (axis x=12), tilted menu icon, centered on normal title and first title line in search results. Pin fill grows upward via a soft gradient front during the existing 620ms concurrent flight, with exact final size; left 32px x 42px independent native button cancels pin without opening conversation, with accessibility label. Existing unpin fade/slot collapse, yielding, reverse menu, focus behavior and signing retained. Device acceptance pending.

## Stable 1.0.95 (versionCode 101)

- Pin and history row travel concurrently over the unchanged 620ms eased timeline; relative pin displacement and stable-ID row reflow share progress, final unrotated SVG size and growing slot retained. Reverse curtain survives initial DOM reorder in a temporary layer; crossing rows retain smooth yielding. No keyboard or other tool changes. Device motion acceptance pending.

## Stable 1.0.94 (versionCode 100)

- Attachment plus only toggles menu: remove explicit input blur, retain pointer/mouse default suppression so open/closed IME and focus remain unchanged. Pin motion keeps 620ms total: reverse menu cascade and attach to original row during first 324ms, smooth stable-ID reflow over remaining 296ms. SVG sizing uses unrotated computed width rather than rotated bounding rect, with continuous slot growth and exact-size handoff. Crossing rows gradually yield opacity instead of hard visual occlusion; no overshoot. Unpin fades and collapses slot before reorder. Device IME and motion validation pending. Fixed identity/signing unchanged.

## Stable 1.0.93 (versionCode 99)

- Pinned Agent history shows an upright filled SVG pin at left instead of text; real menu pin shares geometry with a 620ms continuous flight to the live moving row, rotating and filling. Stable session ID FLIP reorders rows with deceleration after successful persistence, newest pin first across dates; cancellation fades/collapses marker and returns row to date ordering. Reduced motion and flight cleanup on drawer close/repaint. Existing transparent menu, rename, search, tools and fixed signature retained. On-device motion acceptance pending.

## Stable 1.0.92 (versionCode 98)

- History disclosure matches reference: three independent line SVG pin/pencil/trash icons in an integrated transparent menu, red delete, fine separator below, 36px minimum rows. Explicitly outrank generic gray history button CSS (including focus/active), no yellow/gray boxes; keyboard focus retains text indication. Preserve measured FMV cascade, in-place title editing, IME avoidance, 14px composer, package and fixed signature. Device appearance pending.

## Stable 1.0.91 (versionCode 97)

- Agent history: real three-circle SVG and flex-centered management control, one full-width selected-row surface. FMV disclosure cascade with measured height and sampled row presentation, 422ms opening/324ms reverse closing; menu remains mounted until collapse. Inline borderless title edit, immediate synchronous focus and native caret, Enter/blur commits validated nonempty name, Escape cancels; geometry-driven scroll reveal after native IME or viewport resize using Note editor approach. Existing archive persistence, deletion confirmation, date grouping, search and app identity retained. Device keyboard and motion acceptance pending.

## Stable 1.0.90 (versionCode 96)

- Agent history is a compact borderless title list grouped by local last-updated date (M/D in current year, YYYY/M/D otherwise). Retain search, snippets, current highlight, management and pinned-first group ordering; 42px standard rows and 52px search snippet rows. Attachment capsules retain geometry and blue gradient, using new rounded pen-like SVG contours and refined typography. Preserve 14px composer inset, all existing tools and motion, fixed signing. Actual device acceptance pending.

## Stable 1.0.89 (versionCode 95)

- Composer outer horizontal inset changes from 8px to 14px per side by user request. Preserve 36px inlaid buttons, capsule shape, contour morph, keyboard handling, edit and tool behavior, package identity and fixed signing.

## Stable 1.0.88 (versionCode 94)

- Unified near-full-width capsule composer with inlaid equal 36px controls; attachment plus prevents focus and only opens menu. One persistent sky-blue send/stop surface with single SVG contour interpolating arrow → compact rounded droplet → square; reverse from current presentation progress, reduced motion instant. Draft during generation switches to send; actual send cancels unfinished turn, completed writes retained. Inline candidate edit (cancel/edit/confirm), validated locally, preserves selection and target identity, executes edited selected parameters only. FMV Pro workspace / continuous motion / gel principles adapted, not a fluid physics simulation. Device/IME/model acceptance pending; fixed signing unchanged.

## Stable 1.0.87 (versionCode 93)

- Add single-target Agent delete_todo/delete_note with explicit confirmation, stale-target guard and real storage verification. Todo uses existing recycle bin, Note existing short undo window (not a durable recycle bin), and no dead navigation links on deletion receipts. Attachment import now explicitly extracts all meaningful visible facts, separates recommended/unselected candidates, reports per-item failure/unknown and aggregate true counts. Preserve 1.0.86 interaction and signing. Actual model/device acceptance pending.

## Stable 1.0.86 (versionCode 92)

- Agent attachment import selection: validated inert proposals, independently selectable Todo/Note/existing Todo reminder groups, AI recommended defaults, exact locally rendered parameters and direct selected-only execution with per-operation receipts and partial failure counts. Direct attachment creates blocked before model loop execution; normal explicit text actions retained. Confirmation controls right aligned, cancel first; measured reversible FMV ink path (280/210ms), bounded cascade and reverse unselected collapse. Equal 44px composer sides, sky-blue send/stop and larger stop square, blue gradient attachment capsules. Scope Agent, original signing/update unchanged. Device and real model validation pending.

## Stable 1.0.85 (versionCode 91)

- Agent direct explicitly authorized low-risk writes after validation and stale-target guard; merge, bulk changes and ambiguous writes retain confirmation. Successful writes render durable compact receipt cards with actual title, metadata, checklist and navigation. Compact choice rows and file cards, preserving width and icon-only actions; restore violet attachment capsule gradients only. Existing motions, package and signing unchanged. Device acceptance pending.

## Stable 1.0.84 (versionCode 90)

- File card refinement: equal dark-gray stroke-only preview/share/download icons in the bottom-right, download last, transparent hit areas with no backgrounds or shadows, preserve accessible labels and original native handlers. Blue send and other Agent accents unchanged. Device visual acceptance pending.

## Stable 1.0.83 (versionCode 89)

- Agent-only monochrome/blue visual refinement: blue send and primary action, neutral user bubbles and controls, blue selection/links/statistics, narrow 83% artifact cards with 38px accessible SVG preview/download/share controls. Historical and newly generated artifacts use the same actions; missing native file retains preview only. Other tool panels slightly narrowed. Preserve existing handlers, context/history, FMV motions, app identity and signing pipeline. Device visual acceptance pending.

## Stable 1.0.82 (versionCode 88)

- Agent: preserve bounded text-only conversation evidence across session restore and provider configuration; persist real tool results and choice labels; restore known records without replay, keep current image payload transient, include bounded attachment text excerpts, distinguish page context from follow-up references. Editorial warm-neutral layout, narrower user bubbles, unboxed assistant text, restrained purple selection accents, neutral suggestions and composer; keep FMV motion, native rich output, existing gestures and signed release workflow unchanged. Source regression added; CI and physical device acceptance required.

## Stable 1.0.81 (versionCode 87)

- Focus Guide V2 on Nexa-specific interactions rather than obvious navigation or create/search controls. Three optional basics: ordinary Todo tri-state, left swipe reminder/deep delete with isolated real resolver practice, and two-finger Agent wake. Contextual and on-demand lessons: right-swipe favorite, drag/merge, Note move/delete/title level, distinct reminder types, Agent context/history/sheet/multimodal/results. Fresh skip skips basics only, existing explicit tips preference preserved. No business changes; device guide practice still to verify.

## Stable 1.0.80 (versionCode 86)

- Replace outdated onboarding with Nexa Guide v2: 3 optional basics (five-tab navigation, create/state sandbox, two-finger Agent practice) and six on-demand guide modules. Warm Nexa style, no actual business writes or model requests. Contextual non-modal tips for real route/editor/Agent/history/attachment/drag and supported existing calendar/reminder hooks; max three per runtime, 30-second cooldown, later/seen/off/reset, no tips while editing/IME/modal/intro. Old user onboarding skip preserved, existing data detected to avoid mandatory replay; old coach text not routed. Guide initialized after shell/Agent, old back/Help compatibility retained. Existing features, navigation, signing and data untouched. Device acceptance pending.

## Stable 1.0.79 (versionCode 85)

- Keep the existing bottom navigation painted while Agent opens, drags and closes. Remove only the Agent-specific visibility:hidden rule; retain pointer-event suppression while the modal is active and its full-screen backdrop is above the nav. Keep normal Note editor navigation visibility, legacy category bar hidden, original navigation position and selected state, and existing 360ms lifecycle. No page rebuild, no data or signing changes. Source regression assertions updated to enforce visible-underlay behavior. Physical device visual acceptance pending.

## Stable 1.0.78 (versionCode 84)

- Suppress the obsolete fixed category bar permanently (keep DOM and legacy category APIs; no deletion of category data). Existing five-tab navigation unaffected. Stat cards store structured name/args/result/mode in semantic history, restore through same renderer with no tool replay. Explicit refresh updates current local read-only data and saves the new view. Legacy flattened stat text identified conservatively; refresh recalculates today/status and retains original text in details (cannot reconstruct historical snapshot). No provider requests or writes. Existing gestures, attachment motion, Note editor and signing unchanged. Device acceptance pending.

## Stable 1.0.77 (versionCode 83)

- Attachment menu only: two independent gradient capsules, photo nearest plus, file above; transparent stationary out-of-flow parent with no card/shadow or parent transform/opacity animation. FMV-DISCLOSURE-CASCADE-001 adapted to upward floating UI: 245ms reveal, 58ms stagger; 175ms exit, file first, photo after 42ms; delayed visibility220ms, immediate inert, no hidden hit area, reduced motion. Keep 1.0.76 plus rotor and all existing picker/data/tool paths. Privacy notice kept in accessible description rather than a visible third item. Source contract tests, device visual verification pending.

## Stable 1.0.76 (versionCode 82)

- Narrow attachment-plus motion fix only: static SVG inside fixed 25px HTML rotor, compositor transform only, no button scale or SVG transform, single reversible 300ms FMV smoothStep curve (slow-fast-slow), touch-action manipulation, reduced-motion support. Removes redundant old SVG rotation selectors. Menu geometry, picker, Agent operations, data and signing unchanged. Source review identifies likely SVG/layer and front-loaded easing contributors; actual device frame timing not measured. Reference FMV-CONTINUOUS-MOTION-001 and packages/core/continuous-motion.mjs (FMV main 5d05260a). Device visual acceptance pending.

## Stable 1.0.75 (versionCode 81)

- Attachment plus retains one SVG with explicit 0→45° / 45→0° reversible transition (260ms FMV cubic-out); persistent anchored menu uses transform/opacity, no display toggling or message-list reflow. Retains input focus when toggling, closes on outside touch, back and other layers; inert and delayed visibility on exit; reduced-motion support. Photos use separate Android PickMultipleVisualMedia(3), same ImageOnly contract as Note, with shared bounded Agent input pipeline; documents use OpenMultipleDocuments. No Note editor, data/signing or provider changes. Device motion and picker fallback acceptance pending.

## Stable 1.0.74 (versionCode 80)

- History header: hand-drawn plus in top right, no full-width new-chat button; soft single gradient search field. Local rename, pin, delete inactive session, match jump, per-session text drafts. Native atomic history snapshot (500 sessions, 8M chars, no new per-session row truncation); no silent archive eviction on quota; legacy fallback retained, native archive not yet included in full backup. Local older-message excerpts, current page/note reference on contextual request. Explicit attachment picker, max 3 files/24MB each, text and DOCX/PPTX extraction (48k chars), PDF first 3 pages as images, compressed images; sends only on Send. DeepSeek Flash for image messages, Agnes vision compatibility needs account test. Native actual generated PDF page preview; DOCX source preview remains. No Note editor/signing changes. Update stale history capacity assertion, retain no-replay check. Native and device verification pending.

## Stable 1.0.73 (versionCode 79)

- FMV Pro Agent Workspace review: local history title/body search (case/width normalization, multiple terms, matching snippet, no provider); up to 100 sessions subject to existing 1.8M-character storage budget, stable initial titles; truthful measured tool traces and semantic trace restoration; explicit stop, preserve prior successful operations; suppress repeated same-turn writes and clear read cache after successful write; inert-layer focus filtering. Existing search results, artifacts, Agent sheet, gestures, Note editor, data and signing stay on Stable base. Device acceptance pending.

## Stable 1.0.72 (versionCode 78)

- Remove edge hold/confirmation UI entirely. Native Activity observes two-finger downward gesture before WebView arbitration, claims only after threshold, cancels original stream once, opens existing Agent on final release. Web fallback without native bridge. Direction/pinch rejection; disabled for IME/selection/blocking overlays/Agent active. History shade is non-focusable div with tap-highlight/outline reset, real close button retained. Home entry bare purple-white gradient concave diamond, same 44px touch target and 25px SVG as search. No signing or Note storage changes. Device acceptance pending.

## Stable 1.0.71 (versionCode 77)

- App-wide Agent wake gestures within Nexa only: two parallel fingers down, or 260ms right inset-edge hold with haptic, left drag into temporary concave-diamond target, breathing/periodic haptic while inside, release to commit. Direction lock and control/selection exclusions; cancellation and bounded feedback, no permanent touch overlay. Reuse existing Agent and native haptic bridge. Fix prior drawer test selecting the wrong CSS rule, retain its assertions. No signing, package or Note data changes; device acceptance pending.

## Stable 1.0.70 (versionCode 76)

- Agent history drawer removes nested animated rectangular clipping, preserves its rounded edge and translates one persistent surface. Shade fills the sheet with explicit square geometry, shares 340ms timing; history rows remain present through close and interrupted reopen. Based on user recording; no reader/Note/data/signing changes. Device visual acceptance pending.

## Stable 1.0.69 (versionCode 75)

- Agent internal safe document reader (Markdown/source preview for PDF/DOCX/HTML; plain text/JSON/CSV and PNG), save/share/external-open remain explicit. Local bounded conversation history, switch/new session, semantic archives and live DOM reuse; no replay of tool writes. Title and direction-locked right swipe open a growing history drawer; excludes vertical scrolling, selection and existing pagers. Double-tap grip toggles full height, continuous drag with bounded velocity settle; retain same sheet/message nodes, IME cap and explicit close button. FMV continuous-motion, mobile-porting and ledger intent-lock references. No Note editor or signer changes. Device acceptance pending.

## Stable 1.0.68 (versionCode 74)

- Note initial IME selection reveal uses the actual intersection of body bounds, visible format-bar top and visual viewport, plus 44 CSS px of native handle clearance. Anchor the press in content coordinates; allow only the already-armed opening correction to wait for asynchronous native selection. Reset on note transitions. No typing or selection-handle tracking scroll, storage or signing changes. Device acceptance pending.

## Stable 1.0.67 (versionCode 73)

- Agent search result panels use five records per in-place page with horizontal swipe and arrow fallback; retain bounded model retrieval and lazily load remaining local records. Note editor adds a one-time, bounded keyboard-opening selection reveal nearest the press point; no selection mutation, typing-driven scroll or handle-drag correction. Existing signer, package and data retained. Device acceptance pending.

## Stable 1.0.66 (versionCode 72)

- Agent retains input focus on send, locks message layout to non-shrinking rows and respects manual scrolling. Separate staggered copy/edit capsules for user messages only. Selectable sanitized WebView rich prose replaces the asynchronous Compose overlay by default; GFM table tags supported. Note caret reveal ignores expanded selections and long press/drag gestures. Existing package, signing workflow and storage unchanged. Device acceptance pending.

## Stable 1.0.65 (versionCode 71)

- Agent: real SSE UTF-8 incremental decode with safe top-level reply preview and JSON compatibility fallback; strict validation before tools, no reasoning payload display. Reject progress-only replies without real work, explicit local stats shortcut, compact eight-cell perimeter loader. New result blocks grow from preceding message, not whole page; IME animation temporarily uses measured WebView rich text while native overlay is hidden to avoid stale duplicate glyphs, restores native Compose after settle. Based on user video and Lunaxy stable AgentAnswerReveal/AgentToolTimelineRow principles. Native/device and provider streaming acceptance pending.

## Stable 1.0.64 (versionCode 70)

- Agent: compact actual execution trace, per-turn read/output deduplication, one schema-repair attempt, successful result preservation, fresh local note-statistics route, ranked counts with single rank/trend view, note-open accounting after actual editor entry, Unicode-tree fallback and branch-coloured full-label SVG map with continuous geometry/ink, distinct file cards and unboxed prose. Existing write confirmations and export bridges retained. Device testing pending.

## Stable 1.0.63 (versionCode 69)

- Agent output blocks: Markdown, interactive charts, tables, expandable tree maps, actual local artifact cards. PNG snapshot and CSV export from visualizations; DOCX/PDF/HTML/MD/JSON/TXT generated natively with bounded content, app-owned file IDs and SAF save/open/share. Local 90-day note-open aggregates and real Todo counts; no historical reconstruction. Selected-note read tool requires retrieved ID. Preserve existing model/choice/confirmation/Compose rich text, data and signer. New exports use simple report templates, no arbitrary code. Native build and device acceptance pending.

## Stable 1.0.62 (versionCode 68)

- Follow-up to 67: Compose message islands measure full document height rather than viewport-capped WRAP_CONTENT; only visible clipped message regions intercept touch. Missing target navigation releases busy state. Distinct versionCode to avoid a concurrent release collision. Android compile/device acceptance pending.

## Stable 1.0.61 (versionCode 67)

- Agent structured output: CommonMark/GFM native Compose rich-text islands with sanitized WebView fallback; provider tap switches, long press settings. Read-only open_target resolves exact local titles or renders a selection form; generic bounded single/multiple-choice clarification feeds model loop. Existing write confirmations remain mandatory. Native rendering and UI interaction await device acceptance.

## Stable 1.0.60 (versionCode 66)

- Agent compact muted success receipts with actual navigation, no raw IDs in final reply; retain confirmation for writes. Adopt Study Hub Agnes 3.0 Flash, explicit regional credentials, same-region backup route and connection probe. Native IME progress dedicated to Agent, solid keyboard dock and fallback easing; original Note/Todo inset bridge retained. FMV breathing indicator extracted. Device network and IME acceptance pending.

## Stable 1.0.59 (versionCode 65)

- Agent: global top overlay, nav hidden until reverse collapse, single grip, 480ms bottom-edge growth/340ms closure with content release; native keyboard inset retained. Custom model choices, soft-gradient input, long press copy/edit any sent message as new message; assistant replies copyable. Shared sheet grip adoption removes duplicates from Todo create, Note attachment import, file and image actions; solid Daily history/detail/calendar, Note topic/recycle headers. Existing Agent tools and merge data unchanged; visual/IME/clipboard device checks pending.

## Stable 1.0.58 (versionCode 64)

- Rebuild AI as a model-first Agent: Home concave-diamond entry, keyboard-aware bottom sheet, Agnes/DeepSeek key settings, bounded iterative JSON tool protocol, local search results with real clickable IDs, reviewed writes for Todo and Note/Topic. Legacy regex executor remains compatibility code but is not the active send path. No arbitrary model code execution or whole database upload. Provider end-to-end and device acceptance pending.

## Stable 1.0.57 (versionCode 63)

- Whole checklist: shrink to exact zero-size point while fading after contact; no spread. Pre-sampled common growth clock coordinates the moving contact anchor, receiving surface and neighbour FLIP; newly imported rows float up after measured space is available. Single item: independent receiving/source shell and content with a continuously interpolated outer radius and the existing exact landing handoff. Retain fixed-layout compositor flight, scoped reflow and all data behavior.

## Stable 1.0.56 (versionCode 62)

- Whole-checklist merge only: remove horizontal spread and material wash entirely. Preserve intact source until contact, then monotonically contract and sink slightly while gradually fading away; target grows from contact, with new real rows floating upward in bounded sequence. Keep single-item shared-element flight and Stable 60 performance architecture unchanged.

## Stable 1.0.55 (versionCode 61)

- Separate merge motion by source type. Single Todo retains exact child-bound shared flight, gradually transforming the original shell into the actual receiving material before handoff. Whole checklist uses contact-driven squash/spread dissolution, bounded soft material wash, target growth and staggered upward reveal of new real rows (not shared-element child clones). Keep Stable 60 fixed-geometry flight, bounded visible reflow, retained DOM and data transaction intact.

## Stable 1.0.54 (versionCode 60)

- Merge performance: fixed-size visual carrier with transform-only flight, retained unrelated Todo nodes, batched geometry reads, visible-neighbour reflow, no redundant Todo storage write, linear-time manual-order rank preparation. Preserve full-opacity exact bounds and 64ms stationary handoff; very tall targets omit expensive full-height clip animation. Native synchronization and data transaction unchanged.

## Stable 1.0.53 (versionCode 59)

- Restore Home/Todo/Note/Daily/Space bottom navigation; Timeline is an independent Space hub card with Space selected and back navigation to Space. Keep Timeline/Mindspace data and spring indicator unchanged.
- Right-swipe Todo favorite is now a true toggle using persisted state; previews and feedback reflect the next action. Note right navigation and left-swipe actions remain unchanged.

## Stable 1.0.52 (versionCode 58)

- FMV merge-only motion refinement: preserve opaque carrier to the actual union bounds of imported checklist children, monotonic deceleration, no overshoot, a 64ms stationary endpoint, and atomic handoff to real child nodes. Source/target content changes only within the moving carrier near arrival. Other drag and application behavior unchanged.

## Stable 1.0.51 (versionCode 57)

- Todo release continuity: carry the picked card through cancellation, reorder and merge; synchronize neighbouring stable-ID FLIP, reveal actual merged checklist contents, and clean up on interruption. Preserve data transactions and drag hit rules.
- Insert newly created single/checklist/AI tasks at the head of their date/status manual-order group without disturbing existing peer order.

## Stable 1.0.50 (versionCode 56)

- Restore the exact Lab.8 persistent bottom navigation spring indicator (omega 14.2, damping ratio .94), with continuous velocity on rapid retarget and reduced-motion handling. Only navIndicator changed in app behavior; retain Stable 55 fixes.
- Add executable frame-by-frame navigation regression test and Android asset parity verification.

## Stable 1.0.49 (versionCode 55)

- Restore reliable center-dwell merging across full card bodies, including expanded checklists; preserve merge data guards and gap sorting.
- Replace delayed Todo completion settle with immediate stable-ID FLIP and retained card nodes, parallel check ink and layout movement.
- FMV default control audit: custom Stable updater dialogs and real progress, custom DeepSeek setup prompt, soft-gradient form fields; preserve platform installer and explicit white search design.

## Stable 1.0.48 (versionCode 54)

- Restore Lab.8 Todo checklist child text inline editing; only the child's checkbox toggles completion. Blank or cancelled child text edits never delete the parent. Preserve all unrelated UI, animation, signing and data formats.

## Stable 1.0.47 (versionCode 53)

- Remove the extra in-topic delete button and its dedicated styling at the user's request. Existing topic swipe deletion, confirmation, data protection, Note transition timing and all other behavior remain unchanged.

## Stable 1.0.46 (versionCode 52)

- Add a visible delete action within every Note Topic, and isolate Topic action clicks from the Note swipe guard.
- Preserve child notes and topics on deletion; navigate to parent or root; rollback storage failure.
- Halve shared-element Note open/return duration to 385/357.5ms, keeping the same path and easing.

## Stable 1.0.45 (versionCode 51)

- Restore Lab.8 center-hover Todo merge, preserve anchored reorder and gesture isolation.
- Merge preserves children, shared tags, favorite status and undo; reject reminder-bearing tasks that would lose native reminder association.
- Stable signer, package and legacy date schema unchanged.

## Stable 1.0.44 (versionCode 50)

- Port Lab.8 Todo drag proxy, insertion marker, edge scrolling and cancellation, with stable anchored ordering.
- Suspend lower-third reveal and swipe while dragging. Keep existing Stable date keys, package, signer and storage; no experimental merge or date migration.

## Stable 1.0.43 (versionCode 49)

- Restore card-based Space content library for mixed and individual filters; preserve existing favorites, tags and updater.
- Use one persistent search glyph and cache geometry while animating.
- Reveal whole outer cards, starting at zero opacity.

## Stable 1.0.42 (versionCode 48)

- Closed magnifier uses actual toolbar geometry in CSS, even on first layout.
- Restore Lab lower-third card reveal and avoid redundant full-page route entry transform on Todo/Note.
- Stable package, signer and storage unchanged.

## Stable 1.0.41 (versionCode 47)

- Align collapsed search icon to actual toolbar center; preserve PDV timing.
- Load Timeline and Mindspace modules before the shell so the route renders its real content.
- Stable package, signer and data schema unchanged.

## Stable 1.0.40 (versionCode 46)

- Production applicationId `com.nexa.app`, unchanged signing certificate and Stable update channel.
- Port Lab.8 compact full-width sticky header, zero-height collapsed search with PDV expansion, clean one-icon capsule and reverse history dismissal, continuous Note return.
- Preserve Stable-specific features and storage/backup schema. See `dev-logs/nexa-stable46.md`.

## Current cloud release: 1.0.38 (versionCode 44)

- Package id remains `com.nexa.app.cloud`; visible app name remains Nexa.
- Timeline route bug fixed at the source: `NexaCore` now treats `timeline` as a first-class route.
- Todo long-press Peek/action sheet is removed from the reorder gesture. A 330ms hold directly lifts the card into reorder; short tap remains a normal tap.
- Cross-day drag, Today drop target and edge auto-scroll remain enabled.
- FMV 3.2.1 from `C666249/personal-app-stack` is the motion reference. Added bounded Wenku8-style page entry, subtle icon spring feedback, FMV drag lift polish and geometric disclosure chevrons.
- Data schema and backup/restore keys are unchanged.
- Fixed Cloud signing key must be reused for all future `com.nexa.app.cloud` builds.
