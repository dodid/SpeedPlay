# SpeedPlay

SpeedPlay 是一款基于 Manifest V3 的浏览器扩展，可在受支持的视频网站上启用
16 倍速播放，并在浏览器原生支持时提供 32 倍速选项。扩展会尽量保持网站原有的
播放进度记录机制正常工作。

工具栏图标通过颜色显示当前状态：

- 灰色：当前网站不受支持
- 蓝色：可以启用高速播放
- 绿色：高速播放已经启用

## 下载

请前往 [GitHub Releases](https://github.com/dodid/SpeedPlay/releases/latest)，在最新
版本页面底部的 **Assets** 中下载对应浏览器的软件包：

- Chrome：`speedplay-chrome.zip`
- Edge：`speedplay-edge.zip`
- Safari：`speedplay-safari.zip`

## 安装

### Chrome

1. 解压下载的 `speedplay-chrome.zip`。
2. 在地址栏打开 `chrome://extensions`。
3. 开启右上角的 **开发者模式**。
4. 点击 **加载已解压的扩展程序**，选择刚才解压得到的文件夹。

更新版本时，请下载并解压新的软件包，然后在扩展管理页面重新加载扩展。

### Edge

1. 解压下载的 `speedplay-edge.zip`。
2. 在地址栏打开 `edge://extensions`。
3. 开启 **开发人员模式**。
4. 点击 **加载解压缩的扩展**，选择刚才解压得到的文件夹。

更新版本时，请下载并解压新的软件包，然后在扩展管理页面重新加载扩展。

### Safari

1. 解压下载的 `speedplay-safari.zip`。
2. 将 `SpeedPlay.app` 拖入 **应用程序** 文件夹。
3. 打开 SpeedPlay；macOS 首次启动时会要求确认来自已识别开发者的应用。
4. 打开 **Safari → 设置 → 扩展**，勾选 SpeedPlay。
5. 如果 Safari 提示权限请求，请允许扩展访问需要使用的网站。

## 使用方法

1. 打开受支持的视频页面。
2. 点击浏览器工具栏中的 SpeedPlay 图标，开启高速播放。
3. 在视频右上角选择 `16× · 兼容性更好`；如果浏览器原生支持，也可以选择
   `32× · 速度更快`。
4. 再次点击工具栏图标，或关闭视频中的速度面板，即可恢复到 1 倍速。

高速播放时建议选择较低的视频清晰度，以减少缓冲和卡顿。
