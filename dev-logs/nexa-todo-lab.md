# Nexa V1.0.34 Todo Lab

Lab 分支 `lab-todo-gold34` 从既有实验分支 `lab-fmv-2` 分出，构建输入以原始 `Nexa-1.0.34-Stable.zip` 为准。原 ZIP SHA-256 为 `5c2ab134c727de0bac063b432220d5b8a5d29c713f9fd32777e87cdbb5d529f7`。应用包名 `com.nexa.app.lab`，首个固定签名版本 `1.0.34-lab.3`（103403）。

- Todo 长按拖动到边缘可连续滚动。拖到其他日期标题或行间可落位，也可拖入「移到今天顶部」。移动后原创建与提醒时间继续保留。旧手动排序中的零基月份键在读取时转换，下一次拖动写入规范日期键。
- 单项与清单可双向合并，两份清单合并时把子项展平，目标清单保留名称和 ID。合并后可撤销，并保留原提醒和已编辑的子项。展开清单依旧使用原有几何箭头与逐项展开。
- 从 **Space → 工具与设置 → Nexa Lab → 检查更新** 读取 GitHub 的独立 Lab 发布清单。安装前验证包名、版本号、SHA-256 与固定证书。APK 交给 Android 系统安装器后清理临时文件。用户在系统界面确认覆盖安装。
- 原来的 `1.0.34-lab.2` 使用临时签名。已安装且证书不同的旧 Lab 需要先备份，再迁移到固定签名 Lab。Stable 应用可继续与 Lab 并存。

## FMV 参考

从 C666249/FMV 的 `264d48ba` 快照查阅常用组件与原版参数。Todo 此轮采用 `FMV-DRAG-REORDER-001` 的悬浮代理与连续边缘滚动，以及 `FMV-LIST-LEDGER-REFLOW-001` 的稳定 ID 落位补位。现有级项逐联和搜索幕布是可继续复用的基线。

## 发布链

每次发布递增 `versionCode` 和 Lab 修订号。`nexa-lab-todo-<versionCode>` 保存对应的签名 APK 和版本清单，`nexa-lab-todo-channel` 提供应用内读取的当前发布清单。新的 APK 验证完成后才能前移渠道。当相同版本号已经绑定另一个提交时，发布应失败。

GitHub Actions 使用 `NEXA_LAB_KEYSTORE_B64` 和 `NEXA_LAB_KEYSTORE_PASSWORD`。本地同一密钥容器与 Windows 用户加密的密码保存在工作区外层的 `.private-signing/nexa-lab`，发布分支、源码包和 APK 内仅包含公开证书指纹。
