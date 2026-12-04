# 周记（Weekly Journal）DSH 插件规格说明

| 项 | 值 |
|---|---|
| 文档版本 | v1.2（已实现并安装） |
| 日期 | 2026-11-29 |
| 状态 | 已实现（v0.1.0），待实机确认 |
| 目标读者 | 实现者、评审者、后续维护者 |
| 交付物 | DSH 可安装 bundle `dsh-weekly-journal` |
| 关联系统 | DSH Desktop / Web（`@deepseek-ai/dsh-*` 0.2.2-rc.5 运行时） |

**v1.2 实现时的收敛（控制信息量）**——以下与下文 v1.1 描述不一致处，以实现为准：

1. 去掉元信息行（`2026年 · 3/6 已完成`），年份仅在跨年时进入日期名；进度压成日期行右侧的 `3/6`（有条目时才出现）。
2. 空纸面不显示引导语；只有 `＋ 新增序号`。
3. 搜索只让非命中行降到 40% 透明并给出计数，不在文本域内做 `mark`（textarea 无法渲染）；只读的上周仍高亮。
4. 未实现「复制为 Markdown」「上移/下移」；页面 ⋯ 菜单只有「清空内容」。
5. 标题 17/26/500，占位「标题（可选）」；日期名 18/26/600 为 `h2`。
6. 条目正文与序号同为 16/28，序号列 30px **左对齐**（与「＋ 新增序号」同一左边缘）；标题行 16/24。
7. 上一周折叠区展开后显示一行 `11月30日 自动删除`。

**v1.3 桌面悬浮层（Windows）**

- 页面右上角新增图钉开关（`aria-pressed`），仅在 Windows 桌面出现。
- 开关与条目写入 `<DSH_HOME>/storages/weekly-journal/overlay.json`：`{ enabled, updatedAt, items: [{ text }] }`，只含**本周未完成且非空**的条目（上限 30 条、每条 200 字）。
- 悬浮层是 `overlay/overlay.ps1` 实现的 WPF 小进程：右边缘 14px 折叠箭头，从屏幕边缘缓入 320ms；hover 向左展开 240ms 缓出；无标题无日期；通知区图标可勾选开关或退出；关闭只隐藏窗口、保留托盘；插件卸载时结束进程。
- 面板高度 = 内容高度（最小 76，最大 420 并出现滚动条），整块在工作区垂直居中，避免上下留白。
- 目标屏幕与工作区**每次定位时重新测量**：取 DSH 主窗口矩形 → `Screen.FromRectangle` → 除以窗口 DPI 缩放，得到 WPF 单位；找不到窗口时退回鼠标所在屏幕或 `SystemParameters.WorkArea`。轮询里每 1.5 秒比对一次，换屏/改分辨率/改缩放会自动重新贴边。
- 文字不使用纯黑：浅色 `#3C4149`、深色 `#DDDFE3`；序号与空态提示用 `#9AA0A8` / `#8B929C`。
- 由 Host 以 `powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -WindowStyle Hidden -File … -ParentPid <pid>` 启动，父进程消失自清；连续退出 3 次后停止重试并记警告。
- 限制说明：Host 插件运行在独立 Node 进程，**无法直接创建 Electron 窗口或托盘**；这是不修改桌面外壳的唯一实现路径，代价是 Windows-only 与一个独立进程。

**v1.1 相对 v1.0 的变化**

1. **取消卡片列表**：整页就是一张本周纸面，进入即可编辑，不再需要「点开卡片」。
2. **只保留本周 + 上一周**：上一周放在默认收起的折叠区里、只读；更早的周记由宿主直接删除，界面上没有任何历史入口。
3. **命名改为日期区间**（如 `11月23日 – 11月29日`），不再出现「第 48 周」。
4. 因此移除「新建本周」「删除整卡」「返回列表」等操作；搜索改为在本周与上周的条目内定位。

---

## 目录

1. [概述与设计原则](#1-概述与设计原则)
2. [范围（目标 / 非目标）](#2-范围目标--非目标)
3. [用户故事与使用场景](#3-用户故事与使用场景)
4. [信息架构与入口位置](#4-信息架构与入口位置)
5. [页面结构](#5-页面结构)
6. [本周纸面](#6-本周纸面)
7. [序号条目：编辑、完成、删除、重排](#7-序号条目编辑完成删除重排)
8. [上一周折叠区（只读）](#8-上一周折叠区只读)
9. [搜索](#9-搜索)
10. [清除卡片内容](#10-清除卡片内容)
11. [「设为自动化任务」流程](#11-设为自动化任务流程)
12. [周更、命名与保留策略](#12-周更命名与保留策略)
13. [数据模型与持久化](#13-数据模型与持久化)
14. [Host ↔ Client 接口契约](#14-host--client-接口契约)
15. [视觉规范（Design Token 与尺寸）](#15-视觉规范design-token-与尺寸)
16. [状态机与错误处理](#16-状态机与错误处理)
17. [键盘与可访问性](#17-键盘与可访问性)
18. [文案表（中 / 英）](#18-文案表中--英)
19. [响应式与平台差异](#19-响应式与平台差异)
20. [插件技术方案](#20-插件技术方案)
21. [验收标准](#21-验收标准)
22. [测试计划](#22-测试计划)
23. [里程碑](#23-里程碑)
24. [风险、取舍与已定默认](#24-风险取舍与已定默认)
25. [附录](#25-附录)

---

## 1. 概述与设计原则

**一句话**：在 DSH 左侧栏「自动化任务」下方增加一个「周记」入口。打开就是**本周那一张白色纸面**，像手机备忘录：一个日期名字、一个可选标题、一串带序号的条目；勾选即完成，任意条目可一键变成自动化任务。上周的纸面默认收起，再往前的东西一律不留。

**设计原则**（冲突时按此优先级裁决）：

1. **只有当下**：页面上永远只有一张可写的纸。历史不堆积、不列表、不归档——最多让上一周在折叠区里"余光可见"，且默认不展开。
2. **极简**：一屏的视觉主角是白色纸面。常驻控件只有：页面标题、搜索框、折叠行。其余操作藏在 hover / 行尾 ⋯ 菜单里。
3. **像笔记，不像管理后台**：正文 15/26 的行高、无表格线、无卡片套卡片、无统计面板、无空状态插画堆砌。
4. **少点击**：进入即可写；输入即保存（无「保存」按钮）；勾选即完成。
5. **可回溯一点点**：上一周只读保留 7 天，并明确告知它何时消失；除此之外没有历史。
6. **与宿主一致**：颜色、字号、圆角、发丝线、滚动条、焦点环全部使用宿主主题 token；不写死颜色（浅色模式下的纯白纸面是唯一例外，见 §15.3）。

---

## 2. 范围（目标 / 非目标）

### 2.1 目标（MVP 必做）

- 左侧栏入口「周记」，位于「自动化任务」正下方，16px 图标，折叠态显示 tooltip。
- **单页单纸面**：打开即本周周记，可直接编辑标题与 N 条「序号 + 内容」；可新增序号、勾选完成、删除单条、清空内容。
- **日期命名**：卡片的名字就是它覆盖的日期区间，跨月/跨年格式正确；标题是可选附加行。
- **周更**：跨周后首次打开自动生成本周纸面；上一周自动移入折叠区（默认收起）。
- **保留策略**：只保留本周与上一周；更早的周记在宿主侧被删除，界面上不存在任何查看入口。
- 任意条目可「设为自动化任务」：弹窗填标题 / 指令 / 重复 / 目标会话，调用宿主 Schedule 创建任务，条目留下徽标并可跳转。
- 数据持久化在宿主侧（跨会话、跨重启），不是浏览器 localStorage。
- 中 / 英双语；键盘可达；深浅色主题均正确。

### 2.2 非目标（本期不做）

| 不做 | 原因 / 替代 |
|---|---|
| 历史列表、归档、回收站、撤销删除 | 明确要求「超过一周就删除不留痕迹」；保留越久越违背"只看当下" |
| 一周多张卡片 / 自定义周期 | 一个日期区间一张纸，天然唯一 |
| 上一周的编辑 | 只读浏览；它 7 天内就会消失，编辑没有意义 |
| 富文本（加粗、嵌套列表、图片、附件） | 纯文本 + 换行足够；保持备忘录的克制 |
| 拖拽排序 | 按序号顺序天然有序；`Alt+↑/↓` 见 §7.6（可延后） |
| 云同步、多端协作、冲突合并 UI | 本机单用户；只做「外部修改」检测（§16.3） |
| 给模型提供读写周记的 Tool | 非本期；数据留在宿主，后续可作为独立 Tool 包扩展 |
| 导出 PDF / 图片 | 可延后；「复制为 Markdown」列为可选增强 |
| 提醒推送 | 交由生成的自动化任务承担 |

> **必须写进插件描述的一句**：离开超过两周再打开，中间那几周的周记已被清除，无法找回。这是保留策略的必然结果，用户需要提前知道。

---

## 3. 用户故事与使用场景

| # | 角色 | 故事 | 验收要点 |
|---|---|---|---|
| U1 | 用户 | 我点左侧栏「周记」，直接看到本周那张纸，光标题就是日期 | 无需任何点击即可开始输入 |
| U2 | 用户 | 我把这周要做的事一条条写下来 | 输入即保存，刷新后还在 |
| U3 | 用户 | 我做完一条就勾掉 | 文字置灰加删除线，进度变化 |
| U4 | 用户 | 我手滑清空了整张纸 | 5 秒内可「撤销」 |
| U5 | 用户 | 我想把「每周五写周报」变成定时任务 | 行尾 ⋯ →「设为自动化任务」→ 弹窗确认 → 条目出现任务徽标 |
| U6 | 用户 | 周一早上打开，页面已经是新一周的空纸 | 跨周后首次打开自动换新；标题是新的日期区间 |
| U7 | 用户 | 我想瞄一眼上周写了什么 | 折叠行「上一周 · 11月16日 – 11月22日」点开即看，只读 |
| U8 | 用户 | 我在本周 20 条里找「部署」 | 搜索框高亮命中、显示条数，不改变序号 |

**典型节奏**：周一早上打开 → 自动得到 `11月23日 – 11月29日` 的空纸 → 写 3~5 条本周目标 → 期间逐条勾选 → 周五把「整理下周计划」设为每周一 09:00 的自动化任务 → 下周一时上周那张自动折叠、再下周一时它消失。

---

## 4. 信息架构与入口位置

### 4.1 在 DSH 中的位置

DSH Web/Desktop 的左侧栏导航由 `sidebar.panellist`（root 级 list 槽）驱动，主面板由 `main`（root 级 keyed 槽）渲染；两者用同一个 id 对齐。「自动化任务」由 `@deepseek-ai/dsh-client-ui-schedule` 注册，`order: 10`。本插件注册：

| 项 | 值 |
|---|---|
| 面板 id（`sidebar.panellist.id` == `main.key`） | `weekly-journal` |
| 侧栏 `order` | `11`（紧随自动化任务之下） |
| 侧栏 label | 中文「周记」/ 英文「Weekly journal」 |
| 图标 | 16×16、viewBox 24 的线性「笔记本」图标，`stroke-width: 1.5`，`currentColor` |
| 折叠成 56px 轨道时 | 仅显示图标，tooltip 显示 label |

> `list` 槽按 `order` 升序；`10` 是自动化任务，`11` 保证「正好在它下面」。日后若有插件占 `11`，本插件改为 `12` 即可，不影响任何交互。

### 4.2 页面骨架

```
┌───────────────┬──────────────────────────────────────────────┐
│ 侧栏           │ 主面板 main[key=weekly-journal]               │
│               │                                              │
│ 新建会话       │   周记                          已保存   ⋯   │ ← 20px 标题行
│ 工作区/会话…   │   ┌ 🔍 搜索本周与上周的内容 ──────────────┐  │ ← 36px 搜索
│               │                                              │
│ ⏱ 自动化任务   │   ┌ 672px 纸面 ──────────────────────────┐  │
│ 📓 周记   ←新增 │   │ 11月23日 – 11月29日                   │  │ ← 名字（日期）
│               │   │ 2026年 · 3/6 已完成                    │  │
│               │   │ [标题（可选）]                         │  │
│               │   │ ───────────────────────────────────   │  │
│               │   │ 1 整理下周部署清单…            [✓] ⋯  │  │
│               │   │ 2 和设计师对齐空状态文案        [ ] ⋯  │  │
│               │   │ ＋ 新增序号                            │  │
│               │   └────────────────────────────────────────┘  │
│               │                                              │
│ ─────────     │   ▸ 上一周 · 11月16日 – 11月22日      5/5     │ ← 默认收起
│ ⚙ 设置        │                                              │
└───────────────┴──────────────────────────────────────────────┘
```

### 4.3 导航行为

- 点击侧栏「周记」→ 宿主自行 `selectPanel`，插件无需处理；**不改变当前会话**，也不新建会话。
- 页面内**没有**「返回 / 列表 / 上一页」——它是单页应用中的一页，不是一套导航。
- 侧栏选中态由宿主读取 `usePanelInfo` 自行渲染，插件不重复实现高亮。
- 移动端（<768px）：侧栏为抽屉，点「周记」后面板打开并自动关闭抽屉（宿主行为）。

---

## 5. 页面结构

### 5.1 三段式

| 段 | 内容 | 是否常驻 |
|---|---|---|
| 页头 | `<h1>周记</h1>` + 保存态 + ⋯ 菜单 | 常驻，滚动时吸顶 |
| 搜索 | 36px 输入框 | 常驻，不吸顶 |
| 内容 | 本周纸面（必现）+ 上一周折叠区（有则现） | — |

### 5.2 页头

| 元素 | 规格 |
|---|---|
| 容器 | 高 48px，左右与内容列同宽，`padding-top: 28px`（macOS 再叠加 `var(--dsh-frame-top-clearance, 0px)`） |
| 吸顶 | `position: sticky; top: 0`，背景 `--dsw-alias-bg-base`，`z-index: 2`；页面滚动后底部出现 0.5px `--dsw-alias-border-l3` 发丝线（`data-scrolled` 切换，150ms 淡入） |
| 标题 | `<h1>周记</h1>`，20px/28px/500，`--dsw-alias-label-primary`（与「插件」「自动化任务」页同级同字号） |
| 右侧 | 保存态文字（§16.1，12px `label-tertiary`）+ 28×28 的 ⋯ 图标按钮（`label-caption`，hover `label-secondary` + `--dsw-alias-interactive-bg-hover`，圆角 8px） |
| ⋯ 菜单 | `清空内容`（有条目时可用）/ 分隔线 / `复制为 Markdown`（可选，M4） |

> 页头不放大按钮：本页没有"新建""删除"这类主动作，唯一的主动作就是「开始写」。

### 5.3 搜索行

紧贴页头下方，与内容列同宽，`margin: 16px 0`。规格见 §9。

### 5.4 内容列

| 项 | 值 |
|---|---|
| 宽度 | `min(960px, 100%)`，居中 |
| 左右内边距 | `clamp(24px, 4vw, 48px)`；<768px 为 20px |
| 底部内边距 | 48px |
| 滚动 | 页面级滚动（`overflow-y: auto`），`scrollbar-gutter: stable`，保证滚动条出现时搜索框不位移 |
| 纸面与折叠区间距 | 32px |

---

## 6. 本周纸面

整个插件的视觉核心：一张「手机备忘录式」的白色纸面。

### 6.1 纸面容器

| 项 | 值 |
|---|---|
| 宽度 | `min(672px, 100%)`，水平居中 |
| 最小高度 | `max(420px, calc(100vh - 260px))`（保证像一页纸，但小窗口不产生无意义滚动） |
| 圆角 | `--dsw-radius-xl`(20px) |
| 内边距 | 40px 40px 48px（<768px：24px 20px 40px） |
| 背景 / 边框 / 阴影 | 浅色：纯白 + 轻阴影；深色：`--dsw-alias-bg-layer-1` + 0.5px `--dsw-alias-border-l4`（见 §15.3） |
| 外边距 | 上下 0，左右自动 |

### 6.2 名字行（日期区间，不可编辑）

这是卡片的**名字**，替代了「第 48 周」。

| 项 | 规格 |
|---|---|
| 内容 | 本地区间，如 `11月23日 – 11月29日` |
| 字号 | 18px/26px/600，`--dsw-alias-label-primary` |
| 数字 | `font-variant-numeric: tabular-nums` |
| 交互 | 不可编辑、不可点击；不显示 hover 效果 |
| 跨月 | 两端各带月份：`11月30日 – 12月6日` |
| 跨年 | 两端各带年份：`2025年12月29日 – 2026年1月4日` |
| 英文 | `Nov 23 – Nov 29` / `Nov 30 – Dec 6` / `Dec 29, 2025 – Jan 4, 2026` |
| 格式化 | 由 `Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric' })` 生成两端，中间用 `" – "`（en dash 两侧各一个空格）连接；跨年时两端各加 `{ year: 'numeric' }` |

> 为什么不用「第 N 周」：周编号对使用者没有直觉，"这一周"指的是哪七天只有日期说得清；也避免跨年时 53 周的歧义。

### 6.3 元信息行

| 项 | 规格 |
|---|---|
| 内容 | `${年}年 · ${done}/${total} 已完成`（英文 `${year} · ${done}/${total} done`）；如 `2026年 · 3/6 已完成` |
| 字号 | 12px/18px，`--dsw-alias-label-tertiary` |
| 完成度 | 全部完成时整行变 `--dsw-alias-state-success-primary`，并在文字前加 12px 对勾图标 |
| 上距 | 名字行下方 4px |

> 年份放这里而不是名字里，是为了让 90% 的情况（同年、同月或跨月）保持名字短；只有跨年才把年提到名字里。

### 6.4 标题输入（可选）

| 项 | 规格 |
|---|---|
| 元素 | `<input type="text">`，单行 |
| 字号 | 15px/24px/500，`--dsw-alias-label-primary` |
| 占位 | 「标题（可选）」，`--dsw-alias-label-caption` |
| 边框 | 无；聚焦无描边（只靠光标） |
| 上距 | 元信息行下方 16px |
| 上限 | 200 字符；输入法组合中不截断 |
| 空值 | 允许为空；为空时纸面上只显示占位，不显示「未命名」之类 |
| 显示回退 | 若为空，`复制为 Markdown` 的第一行使用日期名字 |

> 标题是"我的命名"，日期名字是"它的事实"。两者都不隐藏：日期永远看得见，标题可以留白。

### 6.5 分隔线

0.5px `--dsw-alias-border-l4`，标题下方 20px、条目区上方 20px。**全页只有这一条线**，条目之间不画线。

### 6.6 条目区

- 条目按数组顺序渲染，序号 1..N（§7）。
- 条目之间 `gap: 4px`。
- 条目区下方是「＋ 新增序号」行：44px 高、12px 圆角、hover `--dsw-alias-interactive-bg-hover`、16px 加号 + 14px `--dsw-alias-label-secondary`；左边缘与条目文字对齐（序号列 26px + 10px 间距）。
- 空纸面（0 条）时，条目区只显示一个 13px `--dsw-alias-label-tertiary` 的提示「从第一条开始记：这周要做什么？」，位于「新增序号」上方 8px；有第一条后立即消失。

### 6.7 纸面不包含

- 不含返回按钮、不含删除整卡、不含「新建」、不含统计图表、不含标签/分类。

---

## 7. 序号条目：编辑、完成、删除、重排

### 7.1 行结构

```
[ 序号 ] [ 内容文本域 ................................ ] [ ✓ ] [ ⋯ ]
  26px                  自适应 flex                      18px   28px
```

| 区域 | 规格 |
|---|---|
| 序号 | 右对齐，`font-variant-numeric: tabular-nums`，14px/26px，`--dsw-alias-label-tertiary`；宽度 26px（可容 3 位数） |
| 内容 | 自动增高文本域：15px/26px，`--dsw-alias-label-primary`；无边框、无背景、无 resize 手柄；最小高 26px，最多 8 行后内部滚动（`max-height: 208px`）；优先 `field-sizing: content`，不支持时用 JS 逐行测量兜底 |
| 完成勾选 | 18×18 原生 `<input type="checkbox">`（`appearance: none` 自绘：圆角 5px 方框、0.5px `border-l3`；选中时实心 `--dsw-alias-state-business-primary` + 白色对勾 SVG），水平居中；命中区 32×32 |
| 行尾操作 | 28×28 ⋯ 图标按钮，`--dsw-alias-label-caption`；**仅 hover / 键盘聚焦 / 触屏时显示**（`opacity: 0`，保留占位避免文字跳动） |
| 行内边距 | 6px 8px，圆角 12px；hover 时整行 `--dsw-alias-interactive-bg-hover` |
| 行高 | 最小 44px（触屏规范），多行随内容增长 |

> 序号单独一列而不是「1. 」拼进文本：序号是结构、不是内容；删除中间条目要自动重排，且不能污染用户输入。

### 7.2 新增序号

| 触发 | 行为 |
|---|---|
| 点「＋ 新增序号」 | 追加空条目，滚动到可见，焦点进入新条目文本域 |
| 文本域内按 `Enter` | 在**当前条目之后**插入新条目，焦点进入新条目（与备忘录一致） |
| `Shift+Enter` | 当前条目内换行 |
| 粘贴多行 | 按行拆成多个条目（连续空行合并）；仅在当前条目为空或全选时拆行，避免破坏已有编辑 |
| 上限 | 200 条 / 纸；达到上限时按钮禁用并 tooltip「单张周记最多 200 条」 |

### 7.3 自动编号

- 序号 = 数组下标 + 1，连续、无空洞；删除任意条目后其后的序号自动前移。
- 已完成条目仍占号（不隐藏、不折叠）。
- 序号不可手动编辑。

### 7.4 完成 / 取消完成

- 点击勾选框或 `Ctrl/Cmd+Enter`（焦点在条目内）切换。
- 勾选后：字号不变，颜色 `--dsw-alias-label-tertiary`，`text-decoration: line-through`（`text-decoration-thickness: 1px`，颜色 `color-mix(... label-tertiary 70%)`）；序号不变色；行不加背景。
- 切换有 120ms 颜色过渡（`prefers-reduced-motion` 关闭）。
- 元信息行与折叠行的进度即时更新。

### 7.5 删除单条

- 行尾 ⋯ →「删除这一条」；或文本域为空时按 `Backspace`（焦点在行首）直接删除并把焦点移到上一条末尾。
- 删除**不弹确认**（可撤销：toast「已删除第 3 条 · 撤销」5 秒）。
- 删除最后一条后，条目区回到空纸面提示。

### 7.6 条目 ⋯ 菜单

| 菜单项 | 说明 |
|---|---|
| 设为自动化任务 | §11；该条已创建过时显示「已创建（重新创建…）」 |
| 复制文本 | 复制该条纯文本，toast「已复制」 |
| 上移 / 下移 | `Alt+↑` / `Alt+↓`（M4 可选增强） |
| 删除这一条 | 红色文字 |

菜单：40px 行高、12px 圆角、`--dsw-alias-bg-layer-2` 背景、0.5px `border-l3`、阴影 `var(--dsw-elevation-prominent)`；`Esc` 关闭、点外部关闭、焦点回到触发按钮；↑↓ 移动高亮、`Enter` 触发、`Home/End` 跳首尾。

### 7.7 已生成任务的条目

- 行末（勾选框左侧）显示 13px `--dsw-alias-label-tertiary` 徽标：`⏱ 每周一 09:00`。
- hover 显示 tooltip「已创建自动化任务 · 点击查看」。
- 点击徽标 → `ctx.layout.selectPanel('schedules')` 跳转「自动化任务」页；失败时 toast「请到『自动化任务』查看」。
- 徽标不参与搜索匹配（搜索只匹配正文）。

---

## 8. 上一周折叠区（只读）

### 8.1 出现条件

- 存在 `weekStart === 本周 weekStart − 7 天` 的周记时出现；否则整段不存在（不渲染空壳）。
- 首次使用、或离开超过两周（旧数据已被清理）时，这一段自然不出现。

### 8.2 折叠行（收起态）

```
▸  上一周 · 11月16日 – 11月22日                        5/5
```

| 项 | 规格 |
|---|---|
| 高 | 44px，整行可点，圆角 12px，hover `--dsw-alias-interactive-bg-hover` |
| 结构 | `▸`（12px，展开后旋转 90°，160ms）+ 「上一周」（14px/500 `label-primary`）+ `·` + 日期区间（13px `label-tertiary`）+ 右端 `5/5`（12px `label-tertiary`，`tabular-nums`） |
| 位置 | 本周纸面下方 32px，与纸面同宽（672px 居中） |
| 默认 | **收起**；展开状态记在 `localStorage['dsh.weekly-journal.previousOpen']`（仅 UI 偏好） |
| 可访问性 | `<button aria-expanded aria-controls>`，展开后焦点不移动 |

### 8.3 展开内容

- 一张**只读纸面**，与本周纸面同宽，视觉降一档：
  - 无阴影（浅色模式下也不加），仅 0.5px `--dsw-alias-border-l4` + `--dsw-alias-bg-layer-1`（浅色仍为 `#fff` 但可以略微降低到 `#FCFCFD`，实现取 `--dsw-alias-bg-layer-1` 更稳，二选一按实测）；
  - 名字行 16px/24px/600（比本周小一档）；
  - 元信息行改为：`2026年 · 5/5 已完成 · 11月30日 自动删除`（最后一段用 `--dsw-alias-state-warn-primary`）；
  - 内边距 24px 32px 32px。
- 内容以纯文本渲染（不是 textarea），条目的勾选框为 `disabled` + `aria-readonly`，不显示 ⋯ 按钮。
- 条目文本可选中、可复制（方便把上周没做完的事搬到本周，人工复制）。
- 顶部一行 12px `label-tertiary`：「上一周只能查看」。
- 展开/收起有 160ms 高度过渡；`prefers-reduced-motion` 关闭。

### 8.4 自动删除提示

`11月30日 自动删除` 中的日期 = 本周 `weekStart + 7 天`（即下周一，届时它变成"两周前"）。用 `Intl.DateTimeFormat` 生成本地化短日期（zh `11月30日`，en `Nov 30`）。

---

## 9. 搜索

### 9.1 目的

只有两张纸（本周 + 上周），搜索不是"找笔记"，而是**在这一页里定位某条内容**。因此它不移除行、不改变序号，只做高亮与计数。

### 9.2 规格

| 项 | 规格 |
|---|---|
| 容器 | 36px 高，`--dsw-radius-md`(12px)，0.5px `--dsw-alias-border-l3`，左右 10px 内边距 |
| 前缀图标 | 14×14 放大镜，`--dsw-alias-label-caption` |
| 输入 | 14px/22px，占位「搜索本周与上周的内容」，placeholder `--dsw-alias-label-caption` |
| 清除 | 有内容时右侧 28×28 ✕（`label-tertiary` → hover `secondary`）；原生 cancel 按钮隐藏 |
| 聚焦 | 边框变 `--dsw-alias-state-business-primary`（不加外发光，与自动化任务页一致） |
| 快捷键 | `/` 聚焦（焦点不在输入控件内时）；`Esc` 清空并失焦；`Enter` 跳到下一处命中 |
| 匹配 | 客户端本地过滤：去首尾空格、大小写不敏感、子串匹配；CJK 按字符子串 |
| 范围 | 本周纸面的标题 + 条目正文 + 上周纸面的标题/正文（若存在） |
| 命中表现 | 命中片段 `<mark>`：背景 `color-mix(in srgb, var(--dsw-alias-state-business-primary) 14%, transparent)`，文字色不变、不加粗 |
| 非命中表现 | 该行 `opacity: .4`（仍可编辑，仍可勾选）；**不隐藏、不改变序号** |
| 计数 | 搜索框下方 12px：「本周 3 条 · 上周 2 条」，13px/20px `--dsw-alias-label-tertiary` |
| 上周命中但收起 | 计数后追加文本按钮「展开上周查看」，点击展开折叠区并滚到第一处命中 |
| 无命中 | 计数变「没有匹配的内容」，同时全部条目恢复为 `opacity: 1`（避免整页灰掉） |
| 清空 | 恢复全部行 `opacity: 1`，移除 `<mark>` |

### 9.3 与编辑的关系

- 搜索激活期间**不禁止输入**：用户可以一边高亮一边继续写，保存逻辑不变。
- 新输入的文字若命中当前 query，即时获得高亮（无需重新输入）。
- 切换周（跨周自动刷新）时自动清空搜索，避免用户以为内容丢了。

---

## 10. 清除卡片内容

| 项 | 规格 |
|---|---|
| 入口 | 页头 ⋯ 菜单 →「清空内容」 |
| 条件 | 条目数 > 0 时可用，否则禁用 |
| 确认 | `<dialog>`：标题「清空这张周记的内容？」；正文「将删除全部 6 条内容，标题与日期会保留。此操作可以在 5 秒内撤销。」；按钮「取消」（默认焦点）/「清空」（红色实心） |
| 执行 | 客户端把 `items` 置空并保存（`title` 保留） |
| 撤销 | 成功后 toast 底部居中「已清空 6 条内容」+「撤销」5 秒；撤销把快照写回（同一 `save` 接口 + 最新 `baseUpdatedAt`） |
| 焦点 | 关闭对话框后焦点回到 ⋯ 按钮 |

> 没有「删除整张纸」：本周纸面是这一周的固定容器，只能清空内容；它会在两周后自动消失，不需要手动删。

---

## 11. 「设为自动化任务」流程

### 11.1 入口与预填

条目行尾 ⋯ →「设为自动化任务」打开对话框。预填映射：

| 字段 | 默认值 | 约束 |
|---|---|---|
| 任务名称 | 条目文本首行前 30 字（去换行、去首尾空白）；为空则「周记任务」 | 必填、≤120 字 |
| 指令 | 条目完整文本（多行保留） | 必填、非空 |
| 重复 | 每周（周一） | 见 §11.2 |
| 时间 | 09:00 | 24 小时制 |
| 时区 | 浏览器时区（`Intl.DateTimeFormat().resolvedOptions().timeZone`），常见 6 个 + UTC 供选 | IANA 名称 |
| 目标会话 | 新会话（复用同一个） | 或「每次新建会话」 |

### 11.2 重复预设 → Schedule timing

统一使用 **cron**（宿主 `timing: { kind: 'cron', cron: { expression, time_zone } }`）：能完整表达全部预设，且 `expression` + `time_zone` 是两个权威字段。

| 预设 | Cron 表达式 | 说明 |
|---|---|---|
| 每天 | `0 {mm} {hh} * * *` | 例 `0 9 * * *` |
| 工作日 | `0 {mm} {hh} * * 1-5` | 周一至周五 |
| 每周（周一） | `0 {mm} {hh} * * 1` | 默认 |
| 每月 1 日 | `0 {mm} {hh} 1 * *` | |
| 自定义 | 用户写 5 段 cron，必须带时区 | 保存前做 5 段粗校验，细校验交宿主 |

「周几」下拉仅在「每周」时出现（`0 9 * * {1..7}`，1=周一）。

> 「仅一次」不在 MVP：Schedule 一次性 timing（`at`/`after`）的输入形状需对照 `docs/subsystems/schedule.md` 再定，不猜字段；周记场景以周期性任务为主。

### 11.3 对话框

| 项 | 规格 |
|---|---|
| 容器 | 原生 `<dialog>` + `showModal()`（自带焦点陷阱、`Esc`、`::backdrop`）；宽 `min(480px, calc(100vw - 32px))`；内边距 24px；圆角 20px；背景 `--dsw-alias-bg-layer-2`；阴影 `var(--dsw-elevation-prominent)`；`::backdrop` `rgba(0,0,0,.32)` |
| 标题 | 17px/24px/600「设为自动化任务」 |
| 说明 | 12px/18px `label-secondary`：「任务会在设定时间把这条内容发送到会话里。创建后可以在『自动化任务』中继续修改。」 |
| 字段 | 标签 13px/500；输入 36px 高、12px 圆角、0.5px `border-l3`、聚焦 `business-primary` 边框 |
| 底部 | 右对齐：「取消」（次级）/「创建任务」（主，business-primary 实心 32px 胶囊） |
| 提交中 | 主按钮变「创建中…」并禁用，忽略重复点击 |
| 失败 | 表单保持可见、值不丢；字段下方 12px `--dsw-alias-state-error-primary` 显示 §16.4 对应文案 |

### 11.4 创建成功后

1. 关闭对话框。
2. 条目行末出现徽标 `⏱ 每周一 09:00`（§7.7）。
3. toast「已创建自动化任务」+「查看」（5 秒）；「查看」跳「自动化任务」页。
4. 数据写入条目的 `taskId` / `taskSummary`，随纸面持久化。
5. 同一条目重复创建：菜单项变「已创建（重新创建…）」，重新创建会覆盖 `taskId`；旧任务保留在宿主，不自动删除（确认文案里写明）。

### 11.5 数据流

```
条目 ⋯ → 对话框 → POST /api/weekly-journal/schedule
                    ├─ 宿主校验 noteId/itemId 存在
                    ├─ ctx.schedule.create({ title, prompt, timing, target })
                    ├─ 成功后把 taskId/taskSummary 写回 notes.json
                    └─ 返回 { taskId, taskSummary, note }
```

---

## 12. 周更、命名与保留策略

### 12.1 周的定义

- 一周 = **周一 00:00 至周日 23:59:59（本地时区）**。
- 只计算 `weekStart`（本周一）与 `weekEnd`（本周日）；**不再计算周编号**。
- 用本地日历日计算，禁止 `toISOString()`（会把东八区周一 00:00 算成上周日）。
- `weekStart` 形如 `2026-11-23`，同时作为**纸面 id 与文件名键**（"以日期来命名"也落到存储层）。
- 参考断言（写进单测）：
  - 周日 `2026-11-29` → `weekStart=2026-11-23`、`weekEnd=2026-11-29`
  - 周一 `2026-11-30` → `weekStart=2026-11-30`
  - 跨年 `2026-01-01`（周四）→ `weekStart=2025-12-29`
  - 跨年 `2027-01-01`（周五）→ `weekStart=2026-12-28`
  - 闰年 `2024-12-30`（周一）→ `weekStart=2024-12-30`

### 12.2 自动生成本周纸面

| 时机 | 行为 |
|---|---|
| 打开「周记」面板且本周纸面不存在 | `ensureWeek` 创建：`id=weekStart`，`title=''`，`items=[]`；直接可编辑 |
| 面板打开期间跨过周一 00:00 | 面板挂载时每 60 秒轻量比对一次 `weekStart`；变化 → 静默刷新为新的本周纸面（旧本周变为"上一周"）。若当时有未保存内容，先 flush 再切换 |
| `visibilitychange` 回到可见 | 同上比对一次 |
| 系统时间被改（跨周/回退） | 以当前系统时间为准重新计算；回退时若已存在"未来周"的纸面，本页不显示它，也不删除（见 §12.4） |

**不补建**中间缺失的周：离开 3 周再回来，只建当前周，其余已被清理。

### 12.3 保留策略（核心规则）

| 项 | 规则 |
|---|---|
| 保留范围 | 本周的纸面 + 上一周的纸面（`weekStart === 本周 weekStart − 7 天`） |
| 删除条件 | `weekStart < 上周的 weekStart` → 永久删除 |
| 删除时机 | 每次读/写周记数据时（`GET /notes`、`ensureWeek`、`save`）先执行清理，再返回 |
| 删除方式 | 从 `notes` 对象删除该键并原子写盘；不留 tombstone、不进回收站、不发通知 |
| 界面 | 没有任何"历史 / 归档 / 已删除"入口；被删的周记在下一次打开时直接不存在 |
| 配置 | `retentionWeeks`（默认 `2`，即本周 + 上周，最小 2）。默认值即上述规则；若用户改成 3，则多留一周，但界面上仍只展示"本周 + 上一周" |

**明确后果（写进插件描述与 README）**：

- 离开超过 14 天再打开，中间周次的周记已被删除，**无法恢复**。
- 周记不参与任何备份/导出（除非用户手动复制 `notes.json`）。
- 由于只保留两周，`notes.json` 通常只有 2 条记录、几 KB。

### 12.4 时钟异常

| 情况 | 处理 |
|---|---|
| 系统时间向前跳（如 +30 天） | 立即按新时间计算；旧的本周与上一周都早于"上周的 weekStart"→ 被清理；生成新的一周纸面。数据按规则消失，不特判 |
| 系统时间向后跳（回到两周前） | 本周纸面切回旧周；若该周纸面已被删除，则重建空白纸；存在"未来周"的纸面时保留在文件里但不展示，直到时间再次越过它 |
| 时区变更 | 以新的本地时区判定 `weekStart`；可能同一天出现"换周"或"没换周"，都以当前日期为准 |

---

## 13. 数据模型与持久化

### 13.1 存储位置与形式

| 项 | 值 |
|---|---|
| 文件 | `<DSH_HOME>/storages/weekly-journal/notes.json` |
| 目录创建 | 首次写入时 `mkdir -p` |
| 格式 | 单个 JSON 文档（UTF-8，2 空格缩进，人类可读、可手改） |
| 原子写 | 写 `notes.json.tmp` → `fsync` → `rename` 覆盖；失败保留原文件 |
| 并发 | 宿主内单一内存队列串行化所有写（`saveChain`），读为内存快照 |
| 损坏恢复 | 解析/校验失败：原文件改名 `notes.corrupt-<ISO时间>.json`，以空库启动并 `logger.warn`，响应带 `recovered: true` |
| 大小上限 | 单文件 512 KB；单次写入体 128 KB；超出返回 `too-large` |
| 清理残留 | 文件为空（0 条）时写回 `{version, updatedAt, notes:{}}`，不删文件，便于观察 |

### 13.2 文档结构

```json
{
  "version": 1,
  "updatedAt": "2026-11-29T01:27:44.000Z",
  "notes": {
    "2026-11-23": {
      "id": "2026-11-23",
      "weekStart": "2026-11-23",
      "weekEnd": "2026-11-29",
      "title": "",
      "items": [
        {
          "id": "it_01J8Z9K3",
          "text": "整理下周部署清单，标出灰度顺序",
          "done": true,
          "doneAt": "2026-11-27T10:02:11.000Z",
          "taskId": null,
          "taskSummary": null,
          "createdAt": "2026-11-23T01:02:00.000Z",
          "updatedAt": "2026-11-27T10:02:11.000Z"
        }
      ],
      "createdAt": "2026-11-23T01:02:00.000Z",
      "updatedAt": "2026-11-27T10:05:40.000Z"
    }
  }
}
```

### 13.3 字段约束

| 字段 | 类型 | 约束 |
|---|---|---|
| `version` | number | 必须为 `1`；大于 1 时拒绝写入（只读浏览 + 提示升级） |
| `notes` | object | 键必须等于 `note.id`；正常 ≤ 2 项（`retentionWeeks=2`），最多 `retentionWeeks + 1` |
| `note.id` | string | `^\d{4}-\d{2}-\d{2}$`，且必须是周一；等于 `weekStart` |
| `note.weekStart` | string | `YYYY-MM-DD`，必须是周一 |
| `note.weekEnd` | string | `YYYY-MM-DD`，必须等于 `weekStart + 6 天` |
| `note.title` | string | ≤ 200 字符，可空 |
| `note.items` | array | ≤ 200 项，顺序即序号 |
| `item.id` | string | `^it_[A-Za-z0-9]{8,}$`，纸内唯一 |
| `item.text` | string | ≤ 5000 字符，可空 |
| `item.done` | boolean | 必填 |
| `item.doneAt` | string \| null | 勾选写 ISO 时间，取消置 `null` |
| `item.taskId` | string \| null | 宿主 Schedule 任务 id |
| `item.taskSummary` | string \| null | 本地化的重复描述，如「每周一 09:00」 |
| `createdAt` / `updatedAt` | string | ISO 时间；`note.updatedAt` 用作乐观锁 |

### 13.4 乐观锁

- 客户端每次保存带 `baseUpdatedAt`（打开时拿到的 `note.updatedAt`）。
- 宿主比较：相等 → 写入并返回新 `updatedAt`；否则 `409 { code:'conflict', note }`。
- `baseUpdatedAt: null` 表示"我认为这张纸还不存在"（用于 `ensureWeek`）。

### 13.5 内存模型（宿主）

- 首次请求时读盘，常驻内存；写成功后更新快照与 `updatedAt`。
- 读取时执行一次保留清理（§12.3）；清理也走同一个写队列，避免与保存交错。
- 不监听 Session 事件、不写 Session 日志、不注册模型 Tool。

---

## 14. Host ↔ Client 接口契约

所有路由通过 `connection.fetch.register({ path, methods, requestBody: 'buffered', fetch })` 注册，前缀 `/api/weekly-journal/`（与 `dsh-session-delete` 的 `/api/<plugin>/<action>` 惯例一致），由 Connection 的浏览器鉴权保护。

宿主侧登记形状（`GET`/`POST` 都支持；路径必须精确且不重复）：

```js
ctx.effect(() => connection.fetch.register({
  path: '/api/weekly-journal/notes',
  methods: ['GET', 'POST'],
  requestBody: 'buffered',
  async fetch(request) {
    if (request.method === 'GET') return json(await store.snapshot())  // snapshot 内部先清理过期周记
    const body = await readJsonBody(request)   // 校验 Content-Type / 大小 / JSON
    if (body instanceof Response) return body
    ...
  },
}), 'weekly-journal: notes route')
```

`/api` 路由只接受已认证的浏览器 Peer（非 owner Peer 返回 403）；页面内 `fetch('/api/weekly-journal/...')` 自带宿主签发的会话 Cookie，插件不处理鉴权。

### 14.1 路由表

| 方法 | 路径 | 请求体 | 成功响应 | 失败 |
|---|---|---|---|---|
| `GET` | `/api/weekly-journal/notes` | — | `200 { version, updatedAt, current: Note \| null, previous: Note \| null, recovered? }` | `500 storage-failed` |
| `POST` | `/api/weekly-journal/notes` | `{ op: "ensureWeek", weekStart }` | `200 { current, previous, created }` | `400 invalid-request` |
| `POST` | `/api/weekly-journal/notes` | `{ op: "save", noteId, baseUpdatedAt, title, items }` | `200 { note, updatedAt, previous }` | `409 { code:"conflict", note }` / `400 invalid-item` / `413 too-large` |
| `POST` | `/api/weekly-journal/notes` | `{ op: "clear", noteId, baseUpdatedAt }` | `200 { note, previous }` | 同 `save` |
| `POST` | `/api/weekly-journal/schedule` | `{ noteId, itemId, title, prompt, timing, target }` | `200 { taskId, taskSummary, note }` | `400 invalid-timing` / `502 { code:"schedule-failed", hostCode }` / `503 schedule-unavailable` |

约定：

- 响应只给 **current + previous 两张**，永不返回更早的周记——即使文件里因时钟回退残留了未来周的数据。
- `previous` 为 `null` 表示没有上一周（首次使用 / 已清理）。
- 全部 `Content-Type: application/json; charset=utf-8`；非 JSON 请求 `415`。
- 错误体 `{ "code": "...", "message": "...", "details"?: {} }`。

### 14.2 示例

**读取**

```json
{ "version": 1, "updatedAt": "2026-11-29T01:31:00.000Z",
  "current":  { "id": "2026-11-23", "weekStart": "2026-11-23", "weekEnd": "2026-11-29", "title": "", "items": [], "...": "..." },
  "previous": { "id": "2026-11-16", "weekStart": "2026-11-16", "weekEnd": "2026-11-22", "title": "上线前", "items": [], "...": "..." } }
```

**保存**

```http
POST /api/weekly-journal/notes
{ "op":"save", "noteId":"2026-11-23", "baseUpdatedAt":"2026-11-27T10:05:40.000Z",
  "title":"", "items":[{"id":"it_01J8Z9K3","text":"整理部署清单","done":false}] }
```

```json
{ "note": { "id":"2026-11-23", "updatedAt":"2026-11-29T01:31:00.000Z", "...":"..." },
  "updatedAt": "2026-11-29T01:31:00.000Z",
  "previous": { "...": "..." } }
```

**冲突**

```json
HTTP 409
{ "code":"conflict", "message":"Note changed elsewhere.", "note": { "...": "..." } }
```

**创建自动化任务**

```json
POST /api/weekly-journal/schedule
{ "noteId":"2026-11-23", "itemId":"it_01J8Z9K3",
  "title":"整理下周部署清单", "prompt":"整理下周部署清单，标出灰度顺序",
  "timing": { "kind":"cron", "cron": { "expression":"0 9 * * 1", "time_zone":"Asia/Shanghai" } },
  "target": { "kind":"new_once" } }
```

```json
{ "taskId":"deploy-check", "taskSummary":"每周一 09:00", "note": { "...": "..." } }
```

### 14.3 宿主侧创建任务

```js
const schedule = ctx.get('schedule')            // 可选服务，缺失时 503
const result = await schedule.create({
  title: input.title,
  prompt: input.prompt,
  timing: input.timing,
  target: input.target,
})
// result 形状以 dsh-schedule 的 create 返回为准；取任务 id 写入条目
```

- Schedule 服务做最终校验（cron 解析、时区、长度、目标会话可用性）。
- `schedule/input-invalid`（`details.code`：`not_future` / `invalid_rule` / `invalid_time_zone` / …）→ `400` 透传 `details.code`，客户端按 §16.4 出文案。
- `ctx.get('schedule')` 不存在 → `503 schedule-unavailable`；条目菜单项禁用并说明。

---

## 15. 视觉规范（Design Token 与尺寸）

### 15.1 排版阶梯

| 用途 | 字号/行高/字重 | 颜色 |
|---|---|---|
| 页面标题（周记） | 20 / 28 / 500 | `--dsw-alias-label-primary` |
| 纸面名字（日期） | 18 / 26 / 600 | `--dsw-alias-label-primary` |
| 上一周名字 | 16 / 24 / 600 | `--dsw-alias-label-primary` |
| 纸面标题输入 | 15 / 24 / 500 | `--dsw-alias-label-primary` |
| 正文 / 条目 | 15 / 26 / 400 | `--dsw-alias-label-primary` |
| 折叠行主文字 | 14 / 20 / 500 | `--dsw-alias-label-primary` |
| 元信息 / 日期 / 进度 | 12–13 / 18–20 / 400 | `--dsw-alias-label-tertiary` |
| 按钮 / 菜单项 | 13–14 / 20 / 500 | 视状态 |
| 占位与说明 | 12–13 / 18–20 / 400 | `--dsw-alias-label-tertiary` |

字体继承宿主（`--dsw-font-family`），不引入自定义字体。

### 15.2 间距与圆角

- 间距取 4 的倍数：4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48。
- 圆角：`--dsw-radius-sm`(8) 图标按钮、`--dsw-radius-md`(12) 输入框/行/折叠行、`--dsw-radius-lg`(16) 菜单、`--dsw-radius-xl`(20) 纸面。
- 发丝线统一 **0.5px**，不用 1px。

### 15.3 颜色与「白色纸面」

| 用途 | Token |
|---|---|
| 页面底色 | `--dsw-alias-bg-base` |
| 纸面（深色） | `--dsw-alias-bg-layer-1` |
| 纸面（浅色） | `#FFFFFF` |
| 上一周纸面 | `--dsw-alias-bg-layer-1`（浅色也用它，形成"降一档"） |
| 纸面边线 | `--dsw-alias-border-l4` |
| 输入框边线 | `--dsw-alias-border-l3` |
| 主文字 | `--dsw-alias-label-primary` |
| 次文字 | `--dsw-alias-label-secondary` |
| 弱文字/占位 | `--dsw-alias-label-tertiary` / `--dsw-alias-label-caption` |
| 强调（勾选、焦点、进度满） | `--dsw-alias-state-business-primary` |
| 行/按钮 hover | `--dsw-alias-interactive-bg-hover` |
| 按下 | `--dsw-alias-interactive-bg-active` |
| 危险（清空、删除单条） | `--dsw-alias-state-error-primary` |
| 完成态 | `--dsw-alias-state-success-primary` |
| 自动删除提示 | `--dsw-alias-state-warn-primary` |
| 骨架 | `--dsw-alias-bg-skeleton` |
| 对话框阴影 | `--dsw-elevation-prominent` |
| 焦点环 | `--dsw-focus-ring-width` + `--dsw-focus-ring-color`（回退 business-primary） |

**白纸面规则**（关键实现细节）：

```css
/* CSS Module 写法：body 是全局节点，必须用 :global()，否则会被哈希 */
.sheet {
  background: var(--dsw-alias-bg-layer-1);
  border: 0.5px solid var(--dsw-alias-border-l4);
  border-radius: var(--dsw-radius-xl);
}

/* 浅色模式：真正的白纸 + 轻阴影，让纸面从页面底上浮起来 */
:global(body:not([data-ds-dark-theme])) .sheet {
  background: #fff;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.05), 0 16px 40px -20px rgba(16, 24, 40, 0.16);
}

/* 上一周的纸面：浅色下不上浮，只靠层级色与发丝线 */
.pastSheet {
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: none;
}
```

> 宿主用 `body[data-ds-dark-theme]` 标记深色（由 ui-theme 的 presenter 写入），不是 `prefers-color-scheme`；必须按属性选择器写，否则「跟随系统」以外的手动切换会失效。

### 15.4 滚动条

- 页面滚动容器复用宿主样式，保持 `scrollbar-gutter: stable`。
- 条目文本域超过 8 行时内部滚动：按宿主约定重绑 `--dsh-scrollbar-width: 9px`、`--dsh-scrollbar-thumb-border: 2px`。

### 15.5 动效

| 场景 | 时长/曲线 |
|---|---|
| hover 背景、边框、颜色 | 120–150ms `ease` |
| 折叠区展开/收起 | 160ms `ease-out`，高度 + 透明度 |
| 搜索高亮出现 | 120ms |
| 对话框出现 | 140ms `opacity` + `scale(.98→1)` |
| 撤销 toast | 200ms 上滑淡入 |
| 页头发丝线出现 | 150ms |
| `prefers-reduced-motion: reduce` | 全部关闭（含 checkbox 过渡） |

---

## 16. 状态机与错误处理

### 16.1 保存状态机

```
 idle ──编辑──▶ dirty ──(500ms 防抖 / 结构变更立即)──▶ saving ──成功──▶ saved
                  ▲                                     │
                  └────────── 失败 ◀────────────────────┘
                               │
                               └─▶ failed（「未保存 · 重试」，每 10s 自动重试，最多 3 次）
```

| 状态 | 页头文案 | 说明 |
|---|---|---|
| `idle` | 空 | 打开后 1.5s 内不显示 |
| `dirty` | 「正在保存…」 | 防抖期内即视为待保存 |
| `saving` | 「正在保存…」+ 12px 旋转图标 | 请求在途 |
| `saved` | 「已保存」 | 2s 后淡出 |
| `failed` | 「未保存」+「重试」（红色） | 网络/500；本地数据保留 |

- 切面板 / 页面隐藏 / `beforeunload` 前 `flush` 一次。
- 保存为**整纸覆盖**（`title` + `items`），不做逐条 PATCH。

### 16.2 页面级状态

| 状态 | 呈现 |
|---|---|
| 首次加载 | 纸面形状骨架（672×420，`--dsw-alias-bg-skeleton`，2s pulse），页头同时显示 |
| 读取失败 | 纸面位置显示 13px `--dsw-alias-state-error-primary`「读取周记失败」+「重试」文本按钮；若上一次已有数据则继续显示（顶部加一条离线提示条） |
| 创建本周失败 | 纸面位置显示「无法创建本周周记」+「重试」；不显示空白纸面，避免用户误以为写在了别处 |
| `version > 1` | 只读：隐藏「新增序号」，提示「数据版本较新，请升级插件」 |
| 离线 | 顶部 12px 提示条「离线，修改将无法保存」；本地编辑仍可进行，回线后自动 flush |

### 16.3 冲突

`409 conflict` 时：

- 纸面上方出现 44px 提示条（`--dsw-alias-state-warn-tertiary`、12px 圆角、13px 文字）：「这张周记在别处被修改了。」
- 两个动作：「重新载入」（丢弃本地）/「保留我的修改」（用返回的 `note.updatedAt` 作新基线重发一次）。
- 冲突未决期间停止自动保存（避免打转），输入仍可继续。

### 16.4 错误码文案

| code | 文案（zh） | 文案（en） |
|---|---|---|
| `invalid-request` | 请求格式不正确 | Invalid request |
| `invalid-item` | 有条目内容不合法 | An item is invalid |
| `too-large` | 内容过大，请精简后再保存 | Content is too large |
| `note-not-found` | 这张周记已不存在 | This note no longer exists |
| `conflict` | 这张周记在别处被修改了 | This note changed elsewhere |
| `storage-failed` | 保存失败，请重试 | Could not save |
| `schedule-unavailable` | 自动化任务服务不可用 | Automation tasks are unavailable |
| `schedule-failed` | 创建任务失败（`details.hostCode`） | Could not create the task |
| `not_future` | 时间必须晚于当前时间 | Time must be in the future |
| `invalid_rule` | 重复规则无法解析 | Invalid repeat rule |
| `invalid_time_zone` | 时区无效 | Invalid time zone |

---

## 17. 键盘与可访问性

### 17.1 快捷键

| 键 | 场景 | 行为 |
|---|---|---|
| `/` | 焦点不在输入控件内 | 聚焦搜索框 |
| `Esc` | 搜索框有内容 | 清空搜索 |
| `Esc` | 菜单 / 对话框 | 关闭并把焦点还给触发元素 |
| `Enter` | 条目文本域 | 在下方新建条目 |
| `Shift+Enter` | 条目文本域 | 换行 |
| `Backspace` | 空条目行首 | 删除该条，焦点移到上一条末尾 |
| `Ctrl/Cmd+Enter` | 条目文本域 | 切换完成 |
| `Enter` | 搜索框 | 跳到下一处命中并短暂描边（1s） |
| `Alt+↑` / `Alt+↓` | 条目文本域 | 上移 / 下移（M4 可选） |
| `Tab` | 任意 | 保存态（不可聚焦）→ ⋯ → 标题 → 条目1 文本域 → checkbox → ⋯ → … → 新增序号 |

`/` 与 `Esc` 的监听注册在面板容器上（不是 `document`），卸载时清理。

### 17.2 语义与 ARIA

| 元素 | 要求 |
|---|---|
| 页面 | `<section aria-labelledby="wj-title">`，`<h1 id="wj-title">周记</h1>` |
| 纸面名字 | `<h2>`，内容为日期区间；它是纸面的可访问名称 |
| 搜索 | `<input type="search" aria-label="搜索周记">`；结果数 `aria-live="polite"` |
| 进度 | `aria-label="6 条中已完成 3 条"` |
| 条目 | 文本域 `aria-label="第 3 条内容"`；checkbox `aria-label="完成第 3 条"`；⋯ `aria-label="第 3 条更多操作"`、`aria-haspopup="menu"`、`aria-expanded` |
| 折叠行 | `<button aria-expanded="false" aria-controls="wj-previous">`，内容含「上一周」与日期区间 |
| 上一周纸面 | `role="region" aria-readonly="true" aria-labelledby="wj-previous-title"`；勾选框 `disabled` |
| 菜单 | `role="menu"` / `role="menuitem"`；↑↓ 移动，`Home/End`，`Enter` 触发，`Esc` 关闭 |
| 对话框 | 原生 `<dialog>` + `<h2>` + `aria-describedby`；初始焦点在第一个输入框（确认框在「取消」） |
| 状态播报 | 保存结果、清空撤销、自动删除提示用 `role="status"` 隐藏区域播报 |
| 对比度 | 正文 ≥ 4.5:1；`label-tertiary` 仅用于辅助信息且字号 ≥ 12px |

### 17.3 触屏

- 可点元素最小 44×44 命中区（视觉可更小，用 padding 扩展）。
- 条目 ⋯ 在 `(hover: none)` 下常显。
- 文本域与标题输入在 `@media (pointer: coarse)` 下提升到 16px，避免 iOS 聚焦缩放。

---

## 18. 文案表（中 / 英）

Locale 命名空间：`weeklyJournal`；插件元数据用 `locale/zh.json`、`locale/en.json` 的 `meta` 段。

| key | zh | en |
|---|---|---|
| `panel` | 周记 | Weekly journal |
| `page.title` | 周记 | Weekly journal |
| `note.dateRange` | {start} – {end} | {start} – {end} |
| `note.meta` | {year}年 · {done}/{total} 已完成 | {year} · {done}/{total} done |
| `note.metaNone` | {year}年 | {year} |
| `note.titlePlaceholder` | 标题（可选） | Title (optional) |
| `note.emptyHint` | 从第一条开始记：这周要做什么？ | Start with your first entry |
| `note.addItem` | 新增序号 | Add entry |
| `note.saving` | 正在保存… | Saving… |
| `note.saved` | 已保存 | Saved |
| `note.saveFailed` | 未保存 | Not saved |
| `note.retry` | 重试 | Retry |
| `note.conflict` | 这张周记在别处被修改了。 | This note changed elsewhere. |
| `note.reload` | 重新载入 | Reload |
| `note.overwrite` | 保留我的修改 | Keep mine |
| `note.itemPlaceholder` | 写点什么… | Write something… |
| `note.clear` | 清空内容 | Clear content |
| `note.clearConfirm.title` | 清空这张周记的内容？ | Clear this journal? |
| `note.clearConfirm.body` | 将删除全部 {count} 条内容，标题与日期会保留。此操作可以在 5 秒内撤销。 | All {count} entries will be removed. The title and the date stay. You can undo for 5 seconds. |
| `note.clearConfirm.confirm` | 清空 | Clear |
| `note.cleared` | 已清空 {count} 条内容 | Cleared {count} entries |
| `note.undo` | 撤销 | Undo |
| `note.deleted` | 已删除第 {n} 条 | Entry {n} deleted |
| `note.delete` | 删除这一条 | Delete entry |
| `note.copyText` | 复制文本 | Copy text |
| `note.copied` | 已复制 | Copied |
| `note.copyMarkdown` | 复制为 Markdown | Copy as Markdown |
| `note.moveUp` | 上移 | Move up |
| `note.moveDown` | 下移 | Move down |
| `note.limitItems` | 单张周记最多 200 条 | Up to 200 entries per journal |
| `prev.label` | 上一周 | Previous week |
| `prev.readonly` | 上一周只能查看 | Previous week is read-only |
| `prev.deletesOn` | {date} 自动删除 | Deleted automatically on {date} |
| `prev.expand` | 展开 | Expand |
| `prev.collapse` | 收起 | Collapse |
| `search.placeholder` | 搜索本周与上周的内容 | Search this and last week |
| `search.count` | 本周 {current} 条 · 上周 {previous} 条 | {current} this week · {previous} last week |
| `search.none` | 没有匹配的内容 | No matches |
| `search.expandPrev` | 展开上周查看 | Show last week |
| `search.clear` | 清除搜索 | Clear search |
| `item.toTask` | 设为自动化任务 | Create automation task |
| `item.taskExists` | 已创建（重新创建…） | Created (create again…) |
| `item.taskChip` | {schedule} | {schedule} |
| `item.taskChipHint` | 已创建自动化任务 · 点击查看 | Automation task created · open it |
| `task.dialog.title` | 设为自动化任务 | Create automation task |
| `task.dialog.desc` | 任务会在设定时间把这条内容发送到会话里。创建后可以在「自动化任务」中继续修改。 | The task sends this entry to a conversation at the scheduled time. You can edit it later in Automation tasks. |
| `task.field.title` | 任务名称 | Task name |
| `task.field.prompt` | 指令 | Instruction |
| `task.field.repeat` | 重复 | Repeat |
| `task.field.time` | 时间 | Time |
| `task.field.zone` | 时区 | Time zone |
| `task.field.target` | 目标会话 | Conversation |
| `task.target.newOnce` | 新会话（复用同一个） | New conversation (reused) |
| `task.target.new` | 每次新建会话 | New conversation each run |
| `task.repeat.daily` | 每天 | Every day |
| `task.repeat.weekdays` | 工作日 | Weekdays |
| `task.repeat.weekly` | 每周 | Every week |
| `task.repeat.monthly` | 每月 1 日 | Monthly |
| `task.repeat.custom` | 自定义… | Custom… |
| `task.create` | 创建任务 | Create task |
| `task.creating` | 创建中… | Creating… |
| `task.cancel` | 取消 | Cancel |
| `task.created` | 已创建自动化任务 | Automation task created |
| `task.view` | 查看 | View |
| `task.openFailed` | 请到「自动化任务」查看 | Open Automation tasks to view it |
| `common.delete` | 删除 | Delete |
| `common.cancel` | 取消 | Cancel |
| `offline.hint` | 离线，修改将无法保存 | Offline, changes cannot be saved |
| `error.load` | 读取周记失败 | Could not load the journal |
| `error.create` | 无法创建本周周记 | Could not create this week's journal |
| `error.outdated` | 数据版本较新，请升级插件 | Your data is newer than this plugin |

**插件元数据**

```json
// locale/zh.json
{
  "meta": {
    "title": "周记",
    "description": "左侧栏「周记」里只有本周一张纸：按序号写下这周要做的事，勾选完成，把任意一条变成自动化任务。上周的纸默认收起、只读，更早的会自动清除。",
    "detail": "docs/DETAIL.zh.md"
  }
}
```

```json
// locale/en.json
{
  "meta": {
    "title": "Weekly journal",
    "description": "Weekly journal in the left sidebar keeps just this week's page: numbered entries you can check off and turn into automation tasks. Last week stays collapsed and read-only; older weeks are deleted automatically.",
    "detail": "docs/DETAIL.md"
  }
}
```

---

## 19. 响应式与平台差异

| 断点 | 布局 |
|---|---|
| ≥1280px | 960 列居中；纸面 672 居中 |
| 1024–1279 | 同上，列宽随 `clamp(24px, 4vw, 48px)` 收缩 |
| 768–1023 | 纸面 100% 宽，内边距 32px |
| <768px | 页面内边距 20px；纸面去圆角去阴影、贴边铺满（像手机全屏备忘录）；纸面内边距 20px；条目行 ≥48px；⋯ 常显；搜索框与页头各占一行（不吸附） |
| <480px | 页头 20px 标题；保存态只显示图标（12px 对勾/感叹号，`aria-label` 保留文字） |

平台：

| 平台 | 处理 |
|---|---|
| macOS（`html[data-platform='darwin']`） | 页头 `padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px))`，避免被红绿灯遮挡；页头可作 `data-window-drag` 拖拽区（照抄宿主一级页面做法） |
| Windows（`html[data-windows-titlebar]`） | 无需额外处理，主面板自带标题栏高度预留 |
| Web 浏览器 | 无窗口栏，28px 顶边距即可 |
| 侧栏折叠 | 与面板无关，宿主处理 |

---

## 20. 插件技术方案

### 20.1 包结构

```
weekly-journal/
├── package.json
├── cordis.patch.yml
├── index.js                 # Host：路由 + notes.json 读写 + 保留清理 + schedule 调用
├── client.js                # 构建产物（唯一被浏览器加载的模块）
├── src/
│   ├── host/
│   │   ├── store.js         # 原子读写、乐观锁、保留清理、校验
│   │   ├── week.js          # 本地周一/周日计算（纯函数，可单测）
│   │   └── routes.js        # connection.fetch 路由
│   └── client/
│       ├── index.tsx        # apply：locale / main / sidebar.panellist
│       ├── JournalPage.tsx  # 页头 + 搜索 + 本周纸面 + 上一周折叠区
│       ├── NoteSheet.tsx    # 可编辑纸面（本周）
│       ├── PastSheet.tsx    # 只读纸面（上一周）
│       ├── ItemRow.tsx      # 序号行
│       ├── TaskDialog.tsx   # 设为自动化任务
│       ├── ConfirmDialog.tsx
│       ├── Toast.tsx
│       ├── store.ts         # 纸张/保存状态/搜索状态
│       ├── format.ts        # 日期区间与年份的本地化格式化
│       ├── week.ts          # 与 host 同算法的副本（纯函数）
│       ├── api.ts           # fetch 封装
│       ├── locales.ts       # zh/en 字典
│       ├── JournalIcon.tsx  # 侧栏 16px 图标
│       └── *.module.css
├── locale/{zh,en}.json      # meta.title / meta.description / meta.detail
├── docs/
│   ├── DETAIL.md            # 一行图片
│   ├── DETAIL.zh.md
│   └── preview.svg          # 640×300，无文字插图
├── icon.svg                 # 插件管理页图标
└── README.md
```

### 20.2 `package.json`

```json
{
  "name": "dsh-weekly-journal",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "description": "A single-page weekly journal in the DSH sidebar, with automation-task hand-off.",
  "exports": {
    ".": "./index.js",
    "./client": "./client.js",
    "./locale/*.json": "./locale/*.json",
    "./icon": "./icon.svg",
    "./package.json": "./package.json"
  },
  "files": ["index.js", "client.js", "cordis.patch.yml", "locale/*.json", "docs", "icon.svg", "README.md"],
  "dsh": {
    "bundle": { "patch": "./cordis.patch.yml" },
    "client": {
      "platform": "web",
      "immediately": true,
      "inject": [
        "@deepseek-ai/dsh-client-locale",
        "@deepseek-ai/dsh-client-ui-layout",
        "@deepseek-ai/dsh-client-ui-sidebar"
      ]
    }
  },
  "scripts": { "build": "node build.mjs" }
}
```

> `inject` 只影响激活顺序，不是依赖声明；关键 slot 的声明由宿主包提供，`ctx.slots.inject()` 会等待声明出现。

### 20.3 `cordis.patch.yml`

```yaml
- insert:
    - id: weekly-journal
      name: 'dsh-weekly-journal'
      config: {}
```

### 20.4 Host 入口（`index.js`）要点

```js
// 只声明真正必需的连接服务；schedule 是可选的，用 ctx.get('schedule') 按需取
export const inject = ['connection']

// 不声明 export const Config（需要 schemastery 依赖与版本对齐）。
// 行的 config 仍会作为第二个参数传入，可调项照样由 cordis.patch.yml 覆盖。
const DEFAULTS = {
  retentionWeeks: 2,        // 本周 + 上一周；最小 2
  defaultTime: '09:00',
  maxItemsPerNote: 200,
  maxNotes: 8,              // 防御性上限（正常的 2）
  scheduleEnabled: true,
}

export function apply(ctx, config = {}) {
  const options = { ...DEFAULTS, ...config }
  // 1. 懒加载 notes.json（原子读写 + 串行队列）
  // 2. 每次读/写前执行 retain()：删除 weekStart < 上周 weekStart 的记录并原子写回
  // 3. ctx.effect(() => connection.fetch.register({ path: '/api/weekly-journal/notes', ... }), '...')
  // 4. ctx.effect(() => connection.fetch.register({ path: '/api/weekly-journal/schedule', ... }), '...')
  // 5. schedule 服务按需 ctx.get('schedule')，缺失时 /schedule 返回 503
}
```

- 只注册上述两条路由；不监听 Session 事件，不写 Session 日志，不注册模型 Tool。
- 所有可释放资源用 `ctx.effect` 包裹并返回 disposer。
- 日志用 `ctx.logger.warn`，只打印 `noteId` / `op` / 错误码，**不打印用户内容**。

### 20.5 Client 注册（关键代码形状）

```js
window.__ModuleLoader__.load({
  id: 'dsh-weekly-journal',
  factory(require) {
    const React = require('react')
    return {
      inject: ['slots', 'locale', 'layout'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register('weeklyJournal', { zh, en }), 'weekly-journal: dictionaries')
        const t = ctx.locale.bind('weeklyJournal')

        // 主面板：key 必须等于侧栏 id
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'weekly-journal',
          locale: 'weeklyJournal',
          inject: () => ({ api, t }),
        }, JournalPage))

        // 侧栏入口：order 11 紧跟自动化任务（10）
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'weekly-journal',
          order: 11,
          locale: 'weeklyJournal',
          label: () => t('panel'),
        }, JournalIcon))
      },
    }
  },
})
```

要点：

- 页面组件**不接收 `ctx`**；服务与回调通过注册项的 `inject` 工厂闭包注入。
- 不在组件里到处 `fetch`；统一走 `api.ts`。
- 加一层错误边界：崩溃时渲染 13px「周记面板出错」+ 重试，不拖垮整个槽。
- 不使用 `@deepseek-ai/dsh-client-ui-primitives` 等宿主 Client 包；按钮、菜单、折叠自绘，样式取自 token 与实测规格。

### 20.6 构建

`client.js` 目标格式即 `window.__ModuleLoader__.load({ id, factory(require) })`。

**做法**：esbuild 打成 CJS（`react` external，运行时由模块表提供），再用 `build.mjs` 包进 loader 外壳——外壳必须让 `require` 在作用域内可见。

```js
// build.mjs（示意）
import { buildSync } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'

buildSync({
  entryPoints: ['src/client/index.tsx'],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  target: 'chrome120',
  jsx: 'automatic',
  external: ['react', 'react-dom', 'react/jsx-runtime'],
  outfile: 'build/client.cjs',
  logLevel: 'info',
})

const body = readFileSync('build/client.cjs', 'utf8')
writeFileSync('client.js', `window.__ModuleLoader__.load({
  id: 'dsh-weekly-journal',
  factory(require) {
    const module = { exports: {} }
    ;(function (module, exports, require) {
${body}
    })(module, module.exports, require)
    return module.exports
  },
})
`)
```

必须保证：只从 `require('react')` / `require('react/jsx-runtime')` 取 React；不引入 Node 内置模块；产物无残留 `import`/`export`；`client.js` 提交进包，安装时不跑构建。

---

## 21. 验收标准

逐条可测；全部通过才视为交付完成。

**入口与整体**

- [ ] AC-01 左侧栏在「自动化任务」正下方出现「周记」，16px 图标，展开态 label 可读，折叠态显示 tooltip。
- [ ] AC-02 点击后主面板切换到周记页；不新建会话、不改变当前会话。
- [ ] AC-03 页面没有卡片列表、没有返回按钮、没有「新建」按钮；进入即一张可编辑纸面。

**日期命名**

- [ ] AC-04 纸面名字为日期区间（如 `11月23日 – 11月29日`），18/26/600，不可编辑。
- [ ] AC-05 跨月周显示 `11月30日 – 12月6日`；跨年周显示 `2025年12月29日 – 2026年1月4日`。
- [ ] AC-06 元信息行显示 `2026年 · 3/6 已完成`，完成度随勾选即时更新，全部完成时变绿并带对勾。
- [ ] AC-07 界面任何位置都不再出现「第 N 周」字样（中文与英文皆然）。

**编辑**

- [ ] AC-08 标题留空时显示占位「标题（可选）」，输入后落盘，刷新不丢。
- [ ] AC-09 `Enter` 新建下一条、`Shift+Enter` 换行、空行 `Backspace` 删除并回收焦点。
- [ ] AC-10 删除中间条目后序号连续重排。
- [ ] AC-11 勾选后文字置灰加删除线，元信息与折叠行进度同步，刷新后保持。
- [ ] AC-12 单纸 200 条、标题 200 字、单条 5000 字限制生效且有提示。
- [ ] AC-13 保存失败显示「未保存 · 重试」，重试成功恢复；数据不丢。
- [ ] AC-14 两窗口同时编辑同一纸时，后保存者收到冲突提示，两个动作都符合 §16.3。

**上一周与保留**

- [ ] AC-15 上一周纸面默认不展开；折叠行显示「上一周 · 日期区间 · 5/5」。
- [ ] AC-16 展开后内容只读（文本不可编辑、勾选框 disabled、无 ⋯），并显示「11月30日 自动删除」。
- [ ] AC-17 展开状态刷新后保持（localStorage 偏好）。
- [ ] AC-18 把系统时间调到下周后重新打开：旧本周变为上一周（折叠），新本周空白；`notes.json` 中仍有 2 条。
- [ ] AC-19 把系统时间调到下下周后重新打开：更早那条已从界面与文件中消失，且 `notes.json` 只剩 2 条。
- [ ] AC-20 离开 3 周再打开：只生成当前周，之前的记录全部不存在（无列表、无残留键、无错误提示）。
- [ ] AC-21 文件里残留"未来周"数据时，接口只返回 current/previous，不显示未来纸面，也不误删。

**搜索**

- [ ] AC-22 搜索命中本周条目时高亮片段、非命中行变淡、序号不变、命中计数正确。
- [ ] AC-23 仅上周命中且折叠时，出现「展开上周查看」，点击后展开并滚到命中处。
- [ ] AC-24 `Esc` 清空搜索并恢复全部不透明度；`/` 聚焦搜索框。

**清空**

- [ ] AC-25 清空需二次确认；确认后条目清零、标题与日期保留；5 秒内撤销可完整还原（含完成状态与任务徽标）。
- [ ] AC-26 没有「删除整张纸」入口（按设计不存在）。

**自动化任务**

- [ ] AC-27 条目 ⋯ →「设为自动化任务」打开对话框，名称/指令/重复/时间/时区预填正确。
- [ ] AC-28 创建成功后条目出现徽标，点击跳到「自动化任务」页，且任务确实存在（以宿主数据为准）。
- [ ] AC-29 非法 cron、过去时间、无 `schedule` 服务三种情况下给出对应文案且不丢输入。
- [ ] AC-30 重复规则映射正确：每天 / 工作日 / 每周（指定周几）/ 每月，落地后显示的时间与所选一致。

**视觉 / 可访问性 / 平台**

- [ ] AC-31 浅色纸面纯白并带轻阴影；深色为层级色 + 发丝边；手动切换主题即时生效。
- [ ] AC-32 上周纸面视觉降一档（无阴影、字号小一档），与本周区分明显。
- [ ] AC-33 全键盘可完成「写一条 → 勾选 → 清空 → 撤销 → 展开上周」全流程，焦点环始终可见。
- [ ] AC-34 `prefers-reduced-motion` 下无动画。
- [ ] AC-35 390px 宽无横向滚动；纸面全屏；触控目标 ≥44px。
- [ ] AC-36 macOS 下页头不被红绿灯遮挡。
- [ ] AC-37 语言切换后所有可见文案（含插件管理页标题/描述）跟随；无缺 key、无英文残留。

**数据**

- [ ] AC-38 `notes.json` 为合法 JSON 且结构符合 §13.2；手工改坏后启动能进入恢复流程且原文件被改名保留。
- [ ] AC-39 强杀进程（写入过程中）不产生半个 JSON；重启后数据可读。
- [ ] AC-40 保留清理只发生在读/写时，且清理后立即落盘（`notes.json` 中不留过期键）。

---

## 22. 测试计划

| 层 | 内容 |
|---|---|
| 单元（Node） | `week.js`：周一边界、跨月、跨年、DST、时钟回退；`store.js`：乐观锁、`retain()` 删除边界（恰好 2 周 / 3 周）、损坏恢复、原子写 |
| 接口（集成） | 临时 `DSH_HOME` 起 Host，覆盖 5 类请求的正常/冲突/非法/超大；断言 `notes.json` 字节与保留清理结果 |
| 组件（可选） | `JournalPage` 渲染：骨架、空纸、搜索高亮、折叠展开；`ItemRow` 键盘行为 |
| 手工（必做） | AC-31~AC-37 视觉与平台；真实跨周（改系统时间）验证 AC-18~AC-21；实际创建一个自动化任务并在「自动化任务」页核对 |
| 回归 | 禁用插件后侧栏入口消失、宿主其他页面无影响；`notes.json` 保留；重新启用后数据仍可读 |

---

## 23. 里程碑

| 阶段 | 内容 | 完成标志 |
|---|---|---|
| M1 骨架与保留 | bundle 可安装、侧栏入口、主面板单纸面只读渲染、日期命名、`GET /notes` + `ensureWeek` + `retain()` | 能装、能打开、看到本周纸面；改系统时间后只剩两张 |
| M2 编辑 | 标题、条目 CRUD、勾选、自动保存、序号重排、上限 | AC-08~AC-13、AC-18~AC-21 |
| M3 任务与清理 | 设为自动化任务、任务徽标、清空/撤销、冲突处理 | AC-25~AC-30 |
| M4 打磨 | 上一周折叠区、搜索、空/错/骨架态、a11y、动效、响应式、插件元数据与预览图 | AC-01~AC-07、AC-15~AC-17、AC-22~AC-24、AC-31~AC-40 |

---

## 24. 风险、取舍与已定默认

### 24.1 已定默认（如需改变请提出）

| # | 决策点 | 默认 | 理由 |
|---|---|---|---|
| D1 | 一周几张纸 | 一张，`id = weekStart` | 与「一周一张」一致，天然唯一 |
| D2 | 保留范围 | 本周 + 上一周（`retentionWeeks: 2`） | 明确要求「最多上一周，超过就删」 |
| D3 | 上一周是否可编辑 | 只读 | 7 天内即消失，编辑无意义；也避免两个编辑态 |
| D4 | 上一周默认状态 | 收起 | 明确要求「默认不显示」 |
| D5 | 删除是否可撤销 | 不可撤销、无回收站 | 明确要求「不留痕迹」 |
| D6 | 卡片命名 | 日期区间，不可编辑 | 明确要求「以日期命名」 |
| D7 | 标题是否保留 | 保留为可选输入行 | 原始需求里的「编辑标题」仍然成立 |
| D8 | 清空是否保留标题 | 保留 | 「清空内容」字面不含标题 |
| D9 | 已完成条目 | 不隐藏，仅置灰 + 删除线 | 保留序号语义与回顾价值 |
| D10 | 自动化任务默认重复 | 每周（周一）09:00 | 周记语境下最常见的周期 |
| D11 | 自动化任务默认目标 | `new_once`（新会话、复用同一个） | 避免每条都刷出新会话 |
| D12 | 数据位置 | `<DSH_HOME>/storages/weekly-journal/notes.json` | 与宿主存储目录惯例一致，可备份/手改 |
| D13 | 是否用 `storageDomain` | 不用，自己做原子 JSON | 避免 `dsh-storage-domain` + zod 的依赖与版本耦合；数据量极小 |
| D14 | 是否需要「保存」按钮 | 不需要 | 自动保存 + 状态提示 |

### 24.2 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| **两周即删导致意外丢失** | 用户离开 14 天以上，中间周记消失 | 已用文案明确告知（§2、§12.3、插件描述）；`retentionWeeks` 可调大；README 提示手动备份 `notes.json` |
| 宿主升级导致 `sidebar.panellist` / `main` 契约变更 | 入口或页面失效 | 只用公开槽位；注册失败时留清晰日志；插件可独立禁用 |
| `connection.fetch` 路由契约变化 | 数据不可用 | 路由集中在 `routes.js`；错误时面板显示可读提示而非白屏 |
| Schedule `create` 入参漂移 | 任务创建失败 | 统一走 cron；失败透传 `details.code` 给用户可读文案 |
| `body[data-ds-dark-theme]` 选择器变化 | 白纸面在深色下过亮 | 默认用 token；白色仅作浅色增强，属性不匹配时退回 token |
| 时钟回退产生的"未来周"数据 | 文件里出现第 3 条 | 接口只返回 current/previous；不展示、不误删 |
| 单文件 JSON 极端并发 | 丢一次编辑 | 宿主串行化 + 乐观锁 + 冲突提示 |

---

## 25. 附录

### 25.1 术语

| 词 | 含义 |
|---|---|
| 纸面 / Sheet | 一张周记，覆盖一个周一至周日 |
| 本周纸面 | `id === 本周 weekStart`，可编辑 |
| 上一周纸面 | `id === 本周 weekStart − 7 天`，只读、折叠 |
| 序号条目 / Item | 纸面内一行「序号 + 内容」，有序 |
| 自动化任务 | 宿主 Schedule 的定时任务（`schedule` 服务） |
| 保留清理 / retain | 删除早于"上一周"的记录（§12.3） |

### 25.2 参考实现（本机已核实）

| 参考 | 用途 |
|---|---|
| `@deepseek-ai/dsh-client-ui-schedule` `src/client/index.ts` | `sidebar.panellist` + `main` 双注册的权威写法；`order: 10` |
| 同包 `TaskManagerPage.module.css` | 一级页面骨架：960 列、28px 顶距、20/28/500 标题、36px 搜索框、0.5px 发丝线 |
| `dsh-session-delete`（本机已装） | `connection.fetch.register` + `/api/<plugin>/<action>` 路由 + 客户端 `fetch` 的完整范例 |
| `dsh-client-ui-theme/src/styles/base.css` | 圆角阶梯（4/8/12/16/20/28）与字体栈 |

### 25.3 待实现前确认的 3 个技术点

1. `ctx.layout.selectPanel('schedules')` 在第三方 Client 插件中是否可直接注入 `layout` 调用（若不行，徽标跳转降级为 toast）。
2. `schedule.create` 的返回结构（任务 id 字段名）以当前安装版本为准，实现时读一次 `dsh-schedule` 的 `/client` 类型或源码确认。
3. `<dialog>` 在宿主层叠上下文中是否会被侧栏遮挡（预期 top-layer 不会被遮挡，实现后实测）。

---

*文档结束。确认后按 M1 → M4 实现，并把每阶段验收结果回填到 §21。*
