# 周记 · Weekly journal

> DSH 左侧栏里的一页周记。打开就能写，勾一下就完成，任意一条可变成自动化任务。

![preview](docs/preview.svg)

## 它是什么

一个 DSH（DeepSeek Harness）插件，在左侧栏「自动化任务」下面加一个「周记」入口。整页只有**本周一张纸**：

- 名字就是日期区间（`11月23日 – 11月29日`），不用起名；
- 一串带序号的条目，回车就多一条；
- 勾选框在右边，勾掉即置灰加删除线，顶部显示 `3/6`；
- 行尾 `⋯` 可以「设为自动化任务」，到点把这条内容发到会话里；
- 上一周折在下面一行，默认收起、只读，并标注它哪天消失；
- 更早的周记由宿主直接删除——**没有列表、没有归档、没有回收站，也删不掉卡片本身，只能清空重写**。

## 桌面悬浮（Windows）

页面右上角的图钉按钮打开「桌面悬浮」：

- 桌面右边缘出现一条 14px 的折叠箭头，从屏幕边缘缓入（320ms），鼠标移上去向左展开（240ms 缓出），只列**本周未完成**的条目，没有标题和日期；
- 贴在 **DSH 窗口所在那块屏**的右边缘；换屏、改分辨率或缩放后 1.5 秒内自动重新贴边（每次定位都重新测量工作区，不缓存）；
- 面板高度跟着条目数走，整块垂直居中，条目少时不会有上下空白；超过 420px 才出现滚动条；
- 文字用深灰（浅色 `#3C4149`／深色 `#DDDFE3`），不用纯黑；
- 任务栏通知区有「周记」图标，菜单里可以勾选/取消「显示悬浮窗」，也可以退出；
- 开关写进 `overlay.json`，重启后保持。

![overlay](docs/overlay-preview.png)

DSH 的插件跑在独立的 Node 进程里，拿不到 Electron 的窗口与托盘，所以悬浮层是一个由插件启动、喂数据的 WPF 小进程（`overlay/overlay.ps1`，`powershell.exe -STA`）。它每 1.5 秒读一次 `overlay.json`，宿主进程退出时自动结束。非 Windows 平台不显示图钉按钮。

## 安装

要求 DSH Desktop / Web `0.2.2-rc.5` 或相近版本。

```bash
git clone https://github.com/fengtianyang523/dsh-weekly-journal.git
```

然后在 DSH 里 **Plugins → Add plugin**，选择刚克隆的目录即可（本插件是本地 bundle，安装时不需要构建、不需要联网装依赖）。

装好后左侧栏会出现「周记」（在「自动化任务」下面）。首次打开自动建本周的纸。**刷新一次窗口**加载客户端模块。

## 数据

`<DSH_HOME>/storages/weekly-journal/notes.json`，一个可读的 JSON，通常只有两条记录（本周 + 上一周）。可以手动备份。

> **保留策略**：只保留本周与上一周，更早的在每次读/写时删除，且不可恢复。离开超过 14 天再打开，中间几周的周记就没了。这条是有意为之，也写在了插件描述里。

想多留一周可以改配置（界面上仍然只显示本周 + 上一周）：

```yaml
- id: weekly-journal
  name: 'dsh-weekly-journal'
  config:
    retentionWeeks: 2
```

## 键盘

| 键 | 作用 |
|---|---|
| `Enter` | 在当前条目下方新起一条 |
| `Shift+Enter` | 条目内换行 |
| `Backspace`（空条目行首） | 删掉该条，光标回到上一条 |
| `Ctrl/Cmd+Enter` | 勾选 / 取消勾选 |
| `/` | 聚焦搜索 |
| `Esc` | 清空搜索 / 关闭菜单与对话框 |

## 实现

- Host：`index.js` + `src/host/`，两条 `/api/weekly-journal/*` 路由（`connection.fetch.register`），原子写 JSON，单文件串行写队列，`updatedAt` 乐观锁，损坏文件自动改名 `notes.corrupt-*.json` 并以空库启动。
- Client：`client.js`，手写 `React.createElement`，走 `window.__ModuleLoader__.load` 契约，注册 `main`（`key: weekly-journal`）与 `sidebar.panellist`（`order: 11`）。
- 样式全部用宿主主题 token（`--dsw-alias-*`），深色/浅色、macOS 顶部安全区都做了处理。

## 开发

```bash
node test/week.test.mjs        # 周计算、保留策略、CAS、损坏恢复
node test/overlay.test.mjs     # 悬浮层状态文件、开关、进程生命周期
node test/client-shape.test.mjs # 模块类型与槽位注册载荷
```

设计文档见 [SPEC.md](SPEC.md)（记录取舍与已定默认）。

## License

MIT
