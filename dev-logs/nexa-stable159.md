# Nexa 1.0.159 Stable

## Stable 159 — Lunaxy 四线程更新引擎复用

基线：已发布 158 Stable 57a2e73abde3e842b0f6672695c476041d8b5b9d。用户要求复用 Lunaxy 真实四线程 APK 下载，但只保留 Nexa 原有单条进度条。移植来源：C666249/LunaxyMusic 8560c17f4087c3146d3cb8880a1a8f6615f229f2 的 app/src/main/java/com/xingyu/music/update/RangeApkDownload.java 及 tests/V145RangeApkDownloadTest.py；Java 下载引擎仅修改包名与来源注释。NexaStableUpdater 复用原 HTTPS 跳转白名单和固定更新 manifest，所有 Range 请求带 identity；真实探测206后四个等分区间并行、各段断点续传/三次尝试/20秒低速检测，200兼容单线程。私有 noBackupFilesDir 下按版本号与 SHA-256 隔离分段，失败或暂停保留；成功完整合并校验、现有包名/版本/固定签名二次验证后原子重命名缓存 APK，旧版本分段清理；Android 安装确认取消后继续复用已验证 APK。UI 仍单条总百分比，按真实字节求和，不新增四条进度条。没有修改 Agent、FMV、业务数据、Stable 签名工作流或其他仓库。新增 Java 真实本地 HTTP 测试接入原 Node 回归，模拟服务器覆盖四并发、续传、截断重试、无 Range 回退、错误区间、SHA 和取消；实际 GitHub 网络速度与手机覆盖安装待真机验收。159安装本身仍由旧版下载器完成，四线程从159下载下一版时生效。

