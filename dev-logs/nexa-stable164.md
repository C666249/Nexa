# Stable 164

## Stable 164 — Todo 新建面板底部固定生长

基线 163 Stable 0f4ade1e5cf290770893c7757df2c1216d14c1a9。仅修改 Todo 加号面板中单条/清单切换：保留 flex 底部锚定、现有玻璃、圆角及开场动画；将固定 190px max-height 改为 0fr→1fr 自然内容高度网格过渡（360ms，NexaMotion standard curve），支持反向与快速切换。子清单收起时 inert/aria-hidden，内容不清空。去除切换后延时自动聚焦，保留手动输入、原打开面板聚焦、键盘 inset 与分类/提醒逻辑；收起已聚焦子清单时键盘可见则移交标题，否则失焦。独立 Chromium 布局夹具实测底边及底部按钮位置不变、连续高度、反向及 reduced-motion；不是完整 Android 真机 FPS 验收。新增生产函数回归及镜像检查。未修改 Agent、FMV、签名、数据及下载器。

