# DOT · 交接

> DOT 独立研究成果
> 研究者：Dot
> 研究基线：Nexa 153 Stable
> 基线 Commit SHA：`c3a9dc371bd8ec593c9db4d6177c0582260be165`
> 研究时间：2026-12-12（UTC+8）
> 实际参考源码：Nexa 153（上列）；Nexa 154 对照 `365134fefd1f4e3b5d549550d7ae7cd2ef32994a`；Pi `e029fe4c21d86dd47947e925aac775eab91bb0bd`；OpenCode `ea5c269094dd28e5269497f21c37d666747f0b41`；OpenAI Codex（公开上游）`640a5d9e2442628656617620ff45059c2c2aacc2`；Agnes Harness `6018153bf2f510747b20ed091205cc8cecf85c14`；Agnes Models `8cce32ecb961f4c022ca9db7f9c52b77b3dfe104`；DeepSeek Harness `bb6cdc38265d7e445b9ae6e18ff025cc918a9b87`。定位与许可证见 DOT_AGENT_RESEARCH.md。
> 实际模型：Dot 主线程型号未公开可核实；源码、协议与基线三个内部子代理均为 GPT-6.3 Astra / persistent。未启动独立 Work/Codex 任务、未购买 Credits。

阶段 A：已在正式 153 精确提交上创建 `agent-research-dot`；原应用文件未改。检出该分支后运行仓库原有 Node 回归命令核对 367 项。研究分支不触发 Stable workflow。下一步纯 JS 原型与注入故障实验，不修改 Android、最新 Stable、其他应用或签名。

阶段 B：`research/dot-agent/chat-wire.js` 是独立 Chat Completions 格式原型，不替换 153 的 legacy client。运行 wire.test.cjs 检验。禁止把该原型指向生产密钥；未验证地区线路、WebView 真实机型、实时推理和用户授权存储。

阶段 C：独立 runtime 原型与跨轮测试可执行。批准的是可信宿主产生的具体 effects；当前测试由 fixture 注入任务计划，未由真实模型自动生成或拆分。引入 153 的第一处生产接缝仍需单独评审，不能直接合进 Stable。当前回退点是阶段 B（仅 transport）。

## 复验入口与下一接力
```sh
git fetch origin tag nexa-stable-153 tag nexa-stable-154
node --test tests/*.test.cjs tests/*.test.js
node --test research/dot-agent/*.test.cjs
node research/dot-agent/baseline-replay.cjs
# 浏览器：从仓库根目录启动本地服务，然后打开 /browser.html 或 /browser.html?smoke=1
python3 -m http.server 8000 --bind 127.0.0.1 --directory research/dot-agent
# 比较：公开 Pi clone 固定到研究所列 SHA 后
PI=/absolute/path/to/pinned/pi
node --permission --allow-fs-read="$PI" --allow-fs-read=research/dot-agent/pi-probe.mjs research/dot-agent/pi-probe.mjs "$PI"
```

对交叉评审最有用的差异是“供应商调用完成、工具执行完成、用户目标达成”证据不互换。推荐先做带原 153 快路的只读旁路接入。用两个模型分别跑我们的相同模拟序列，再用只读 canary 验真实回灌；由用户允许后才做有费用的联调。第一道真实验收指令：「帮我制定未来三天的六级阅读训练计划，每天创建一个独立待办，并在晚上8点提醒我。先让我确认计划再执行。」空笔记仍给确认；确认前 0 写，确认后逐项核对 3 条待办 + 3 条系统调度证据。拒绝确认或者切换新会话后 0 迟到写。重启/原子恢复未验之前，不进入 Stable。

本分支没有改动 `ui/`、Android 资产、签名、发布渠道或其他仓库；没有 APK 或对外部署。交叉评审由用户安排，不主动读取 Codex 的工作。

补充复验：`baseline-browser.cjs` 需测试环境的 Playwright 1.62.1 与 Chromium 151（设置 CHROMIUM_PATH），从仓库根运行。不要为了回放把 Playwright 加入应用依赖。最终实验记录区分见证的假绿、真实回读、模拟调度与未验证的现场报警送达。

阶段索引：A 核实基线（`69616851aa103038fc198fc62cae575c7fdd24cd`）；B 原生传输（`e89d4129e223e2cad3afe97f1e110a6d5affd293`）；C 循环和历史差异（`d40bc4a491c3dcf0b9b5eae65da579ed1c3a0159`）；D 可从本文件所在提交查看完整证据。A/B/C 是可比较点，不是发布版本。
