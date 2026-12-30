# 绘影 AI-CRE｜完整使用与维护手册

> 面向站长的统一说明文档。适用于当前 AI-CRE 静态网站结构，包括提示词图库、画廊、个人作品、视频、专题多图、二级菜单、内容管理与 GitHub Pages 发布。
>
> 文档核对日期：2026-12-29（太平洋时间）。本次更新 P0 体验优化说明（见下）。

「管理后台」入口在主网页页脚。此入口仅为导航，不提供登录或访问控制。

**常用入口：** [正式网站](https://ai.wyfing.top/) · [内容管理后台](https://ai.wyfing.top/manage.html) · [GitHub 仓库](https://github.com/Gage0149/AI-CRE) · [Actions 部署记录](https://github.com/Gage0149/AI-CRE/actions) · [Pages 设置](https://github.com/Gage0149/AI-CRE/settings/pages)

备用 GitHub Pages 地址：[gage0149.github.io/AI-CRE/](https://gage0149.github.io/AI-CRE/)（配置自定义域名后可能重定向）。

## 2026-12-29 P0 体验优化

- **图片缩略图**：画廊/作品卡片、详情图、参考图已接入 Cloudflare Images Transformations 缩略图代码（卡片 480px WebP、详情 1280px）。**还需要在 Cloudflare 控制台开启一次**：进入 wyfing.top 域名 → Images → Transformations → Enable（免费版可用），并确认允许 img.wyfing.top 来源。开启前网站自动回退原图、功能不受影响；开启后作品页图片流量从每张 1.7–6.5MB 降到几十 KB。开启后刷新页面即可验证（浏览器开发者工具 Network 里图片应为 webp 且体积明显变小）。
- **分页加载**：画廊/作品每批渲染 36 个，底部「加载更多」继续，不再一次加载全部。
- **首页保持原样**：整屏大图背景，不加其它内容区。
- **空栏目/空分类隐藏**：视频没有内容时导航不显示「视频」，添加第一条视频后自动出现；画廊/作品/视频的分类按钮只显示有内容的分类并带数量。
- **草稿不进前台**：分类为「待审核」或「草稿」（或带 `"draft": true`）的内容，任何开关下都不在前台显示；审核通过后改成正式分类即可发布。作品中现有 13 条「待审核」已按此规则隐藏。
- **管理后台入口**从顶栏移到页脚；示例图库改名为「场景灵感」「家具参考」；分享卡片图改用站内 og.png。

## 2026-12-30 高端 UI 升级（Premium 层）

参考 MagicUI / Radix / Motion / cmdk / react-dropzone 的设计语言与交互，用原生 CSS/JS 实现（不引入 React 等框架，体积只增加约 20KB）：毛玻璃顶栏、胶囊导航、卡片悬停上浮与图片微缩放、主按钮渐变光泽、弹窗弹性入场、滚动显现动效，以及 **Ctrl/Cmd+K 命令面板**（键盘搜索作品、画廊、分类和操作，回车直达详情）。ECharts 不适用于本站（前台没有统计图表页），未引入。**首页保持原样**：整屏大图背景，内容未改。新增文件 `premium.css`、`premium.js`；不想要这层效果时，删掉 index.html 里对这两个文件的引用即可回退。

## 2026-12-30 五项调整（保留原站）

1. 「提示词」页改名为「参考图库」；创作台（工作台入口、底部创作托盘、生成记录）已移除，旧 #studio 链接自动回到参考图库。
2. TAG 页优化：标签更大更好点、分类与已选区更易查看，新增「只看已选」开关，复制按钮加大（prompt-generator/optimize.css、optimize.js）。
3. 「管理后台」入口移到顶栏右侧红色按钮，显眼易进。
4. 后台简化：默认打开「内容编辑」，快捷操作只留新增画廊/新增作品/发布导出，图床迁移与 Eagle 导入收进「高级」页签，页签改名更直白；功能无删减。
5. 页脚「绘影素材库 · 基于 PoseWear 改造」整行已删除（素材来源与许可折叠项保留）。

## 目录

- [1. 网站如何工作](#1-网站如何工作)
- [2. 日常操作速查](#2-日常操作速查)
- [3. 全部文件及用途](#3-全部文件及用途)
- [4. 后台管理与发布](#4-后台管理与发布)
  - [4.6 TAG 提示词工作区](#46-tag-提示词工作区)
  - [TAG 分类与文件对应表：要修改哪个文件？](#tag-分类与文件对应表要修改哪个文件)
- [5. 新增画廊和作品](#5-新增画廊和作品)
- [6. 多图专题与封面](#6-多图专题与封面)
- [7. 二级菜单管理](#7-二级菜单管理)
- [8. 提示词图库管理](#8-提示词图库管理)
- [9. 视频管理](#9-视频管理)
- [10. 图床与批量迁移](#10-图床与批量迁移)
- [11. 数据格式与编辑规则](#11-数据格式与编辑规则)
- [12. 前台使用与创作工作台](#12-前台使用与创作工作台)
- [13. 修改界面和功能](#13-修改界面和功能)
- [14. GitHub Pages 与 Cloudflare](#14-github-pages-与-cloudflare)
- [15. 故障排查](#15-故障排查)
- [16. 备份安全与发布检查](#16-备份安全与发布检查)

## 1. 网站如何工作

AI-CRE 是基于 [PoseWear](https://github.com/atuizz/posewear) 改造的纯静态网站。GitHub 保存网页程序和 JSON 数据，GitHub Pages 发布网页，浏览器读取 JSON 后生成卡片、分类、提示词和图片专题。图片、视频本体可以继续存放在 K-Vault、Cloudflare R2 等外部存储。

日常添加内容不需要安装 Node.js、不需要服务器或数据库，也不需要修改网页程序。生图工作台属于另外的功能，使用相应服务商 API 时需要自行配置可用接口。

```mermaid
flowchart LR
    A["图床 / R2：存放媒体"] --> B["后台 manage.html：录入直链"]
    B --> C["导出完整 JSON"]
    C --> D["GitHub main：提交文件"]
    D --> E["GitHub Pages：发布"]
    E --> F["正式网站：读取 JSON"]
    A --> F
```

**最重要的区别：后台保存不等于网站发布。** 管理页面只在当前浏览器编辑会话中保存修改，未自动写入 GitHub。必须导出并提交对应文件，线上网站才会读取新版本。

### 主导航和数据来源

| 中文栏目 | 页面地址 | 内容来源 |
| --- | --- | --- |
| 首页 | [#home](https://ai.wyfing.top/#home) | index.html 中的首页布局 |
| 提示词 | [#pose](https://ai.wyfing.top/#pose) 等 | 根目录原始图库 JSON、自定义 gallery/ 数据及 config/prompt-menus.json |
| 画廊 | [#gallery](https://ai.wyfing.top/#gallery) | content/gallery.json |
| 作品 | [#portfolio](https://ai.wyfing.top/#portfolio) | content/portfolio.json |
| 视频 | [#video](https://ai.wyfing.top/#video) | content/videos.json |
| TAG | [#tags](https://ai.wyfing.top/#tags) | prompt-generator/ 内置词库、content/tags.json 发布内容 |
| 内容管理 | [/manage.html](https://ai.wyfing.top/manage.html) | manage.html、manage.js、manage.css |

旧版 `#works` 和 `#work` 地址仍兼容作品页；新链接统一使用 `#portfolio`。

### 三种菜单不要混淆

1. 网站主导航：首页、提示词、画廊、作品、视频、TAG。它们是网页功能，由 HTML、JS、CSS 管理。
2. 提示词一级菜单及二级图库：例如摄影技巧 → 摄影构图。配置在 `config/prompt-menus.json`，每个自定义图库有独立数据文件。
3. 画廊、作品、视频二级菜单：例如作品 → 人像。这是对已有内容的分类筛选，配置在 `config/collection-menus.json`，不需要为每个分类创建独立 JSON。

## 2. 日常操作速查

| 我想做什么 | 后台操作 | 发布哪些文件 |
| --- | --- | --- |
| 新增或修改画廊图片 | 03 → 画廊 | content/gallery.json |
| 新增或修改个人作品 | 03 → 作品 | content/portfolio.json |
| 同一条内容增加多张图片 | 03 → 图片地址 → 批量添加图片 | 对应画廊或作品 JSON |
| 独立展示相同提示词的图片 | 03 → 专题归组方式 → 独立展示 | 对应内容 JSON |
| 指定专题封面、标题 | 03 → 专题分组 | 对应内容 JSON |
| 新增视频 | 03 → 视频 | content/videos.json |
| 新增 TAG 标签、短句、角色或预设 | 07 → TAG 管理 | content/tags.json |
| 新增画廊/作品/视频二级菜单 | 02 → 选择页面 → 新建 | config/collection-menus.json |
| 重命名二级菜单 | 02 → 选择原分类并改名 | 菜单配置及受影响的内容文件 |
| 新增提示词一级菜单 | 01 → 新增一级菜单 | config/prompt-menus.json |
| 新增提示词二级图库 | 01 → 二级图库 | config/prompt-menus.json 和新建 gallery/*.json |
| 修改原始图库素材 | 03 → 原图库 | 对应根目录 JSON |
| 批量更换图片地址 | 04 → 图床迁移 | 被修改的 JSON |
| 更换首页背景或主导航文字 | 修改 index.html | index.html |
| 改卡片布局、字体、间距 | 修改 style.css | style.css，必要时更新资源版本 |
| 改后台表单及交互 | 修改 manage.html / manage.js / manage.css | 对应程序文件 |

## 3. 全部文件及用途

以下覆盖当前仓库全部保留文件（含新 README），不是仅列常用文件。相同文件名位于不同目录时，**完整路径才是唯一标识**。

### 3.1 菜单配置、内容和自定义图库

| 文件 | 用途 | 什么时候使用 |
| --- | --- | --- |
| [config/prompt-menus.json](config/prompt-menus.json) | 提示词一级菜单 groups、二级图库 categories | 新建、排序、移动、删除提示词菜单 |
| [config/collection-menus.json](config/collection-menus.json) | 画廊、作品、视频三类二级筛选菜单 | 修改分类名称或分类 R18 |
| [content/gallery.json](content/gallery.json) | 收藏的 AI 图片、参考作品及提示词 | 增删改画廊、专题与附加图片 |
| [content/portfolio.json](content/portfolio.json) | 自己创作的 AI 作品 | 增删改作品及多图专题 |
| [content/videos.json](content/videos.json) | 视频直链、封面、分类、介绍和提示词 | 增删改视频 |
| [content/tags.json](content/tags.json) | TAG 发布数据：标签、短句、角色、预设 | 后台 TAG 管理 |
| [gallery/inspiration.json](gallery/inspiration.json) | 自定义「场景灵感·示例」图库 | 管理该提示词图库的素材 |
| [gallery/furniture.json](gallery/furniture.json) | 自定义「家具参考·示例」图库 | 管理该自定义图库；不同于根目录 furniture.json |

`config/` 只保存菜单配置；`content/` 保存独立页面实际内容；`gallery/` 保存自定义提示词图库。新增自定义图库时会在 gallery/ 下增加英文或拼音命名的 JSON。

旧版 `gallery/categories.json`、`gallery/collection-menus.json`、`gallery/gallery.json`、`gallery/works.json`、`gallery/video-assets.json` 已迁移或整合，不再是当前发布目标。不要重新创建这些旧文件来更新内容。

### 3.2 原始提示词图库（根目录）

这些文件由 app.js 读取，原始字段与 content/ 的新内容格式不同。

| 文件 | 对应图库 | 内部标识 |
| --- | --- | --- |
| [poses.json](poses.json) | 姿势库 | pose |
| [depths.json](depths.json) | 深度姿势 | depth |
| [costumes.json](costumes.json) | 服装库 | costume |
| [anime.json](anime.json) | 动画服装库 | anime |
| [portraits.json](portraits.json) | 人像库 | portrait |
| [expressions.json](expressions.json) | 表情库 | expr |
| [hair.json](hair.json) | 发型库 | hair |
| [dynasties.json](dynasties.json) | 历代服饰 | dyn |
| [scenes.json](scenes.json) | 场景库 | scene |
| [lights.json](lights.json) | 光影库 | light |
| [props.json](props.json) | 道具库 | prop |
| [furniture.json](furniture.json) | 原始家具库 | furn |

建议用后台 03 选择原图库、搜索素材、修改既有条目并导出完整文件。后台限制原始图库的新建/删除操作，新增自己的素材建议使用自定义图库。不要擅自改原始 ID、角度结构、短字段或路由标识，否则可能影响收藏、引用、筛选和工作台。

### 3.3 网页与程序文件

| 文件 | 作用 | 修改场景 |
| --- | --- | --- |
| [index.html](index.html) | 前台网页结构，首页、导航、各栏目、弹窗、工作台和脚本入口 | 修改页面文字、布局结构、首页背景或 SEO |
| [style.css](style.css) | 前台样式，瀑布流、卡片、主题、弹窗及响应式布局 | 修改外观 |
| [site-shell.js](site-shell.js) | 首页、画廊、作品、视频路由；菜单筛选、专题归组、多图弹窗及视频交互 | 修改独立栏目功能 |
| [app.js](app.js) | 原始与自定义提示词图库加载、筛选、搜索、收藏、参考素材等基础逻辑 | 修改提示词页及核心交互 |
| [manage.html](manage.html) | 后台编辑器的表单、菜单、预览和发布界面 | 新增或调整后台输入项 |
| [manage.css](manage.css) | 后台布局及样式 | 修改后台视觉 |
| [manage.js](manage.js) | 后台加载、编辑、校验、专题、分类、导出和图床迁移逻辑 | 修改后台数据处理 |
| [prompt-generator/](prompt-generator/) | TAG 工作区、内置词库、角色、预设、AI 选词 | 修改 TAG 页面功能和样式 |
| [tag-content.js](tag-content.js) | 前后台共用 TAG 数据格式、分类和发布内容合并 | 修改发布数据规则 |
| [tag-library.js](tag-library.js) | 旧 Tag 图库兼容文件，新 TAG 页面不再调用 | 仅维护历史兼容 |
| [tag-manager.js](tag-manager.js) | TAG 发布标签、角色、预设编辑和批量添加 | 修改后台录入逻辑 |
| [eagle-import.js](eagle-import.js) | Eagle CSV 解析、链接匹配、审核与去重 | 修改批量导入规则 |
| [theme.js](theme.js) | 深色、浅色和跟随系统主题设置 | 修改主题切换 |
| [i18n.js](i18n.js) | 界面多语言文字及翻译映射 | 调整语言显示 |
| [references.js](references.js) | 参考素材信息、引用和提示词简报格式 | 调整素材引用输出 |
| [extras.js](extras.js) | 扩展交互、动效及部分下载辅助功能 | 调整附加体验 |
| [studio.js](studio.js) | 创作工作台、参考图、模型设置和生图操作 | 调整工作台 |
| [image-providers.js](image-providers.js) | 工作台共用的生图服务商接口、模型列表、请求与连接检测 | 调整 API 接口适配 |
| [history.js](history.js) | 本机生成记录读取、展示、下载与删除 | 调整历史记录功能 |
| [zip.js](zip.js) | 浏览器端 ZIP 打包工具 | 调整批量导出 |
| [sw.js](sw.js) | Service Worker，静态缓存、离线回退和缓存版本管理 | 修改缓存策略或发布重大前端更新 |

程序文件不是日常内容文件，不要把图片 JSON 粘贴到这些文件中。

### 3.4 部署与资源文件

| 文件 | 用途 |
| --- | --- |
| [CNAME](CNAME) | GitHub Pages 自定义域名，当前为 ai.wyfing.top |
| [_headers](_headers) | 声明响应头及缓存规则，供支持该格式的静态托管平台使用；GitHub Pages 不应假定会应用它 |
| [manifest.webmanifest](manifest.webmanifest) | PWA 应用名称、启动路径、显示方式、主题色与图标配置 |
| [favicon.svg](favicon.svg) | 网站标签页 SVG 图标 |
| [apple-touch-icon.png](apple-touch-icon.png) | Apple 设备添加到主屏幕时使用的图标 |
| [icon-192.png](icon-192.png) | PWA 192×192 图标 |
| [icon-512.png](icon-512.png) | PWA 512×512 图标 |
| [icon-maskable-512.png](icon-maskable-512.png) | 支持系统图标裁切的 PWA 图标 |
| [logo-mono.svg](logo-mono.svg) | 单色品牌 SVG 图形资源 |
| [og.png](og.png) | 社交分享图片资源；当前 index.html 的 og:image 实际指向外部图片，若要启用本文件需修改元信息 |
| [README.md](README.md) | 本项目唯一的统一说明文档 |

## 4. 后台管理与发布

进入 [内容管理后台](https://ai.wyfing.top/manage.html)。页面顶部有新增画廊图片、新增作品、新增视频和复制 JSON 发布等快捷入口。

| 标签 | 功能 |
| --- | --- |
| 01 提示词分类 | 自定义提示词一级菜单、二级图库、排序及归属 |
| 02 二级菜单管理 | 画廊、作品、视频分类按钮的新增、改名、删除、R18 |
| 03 图片、视频与提示词 | 编辑实际内容、图片和视频直链、专题、提示词、标签 |
| 04 图床迁移 | 预览及批量替换图片直链 |
| 05 导出与部署 | 复制完整 JSON、下载单文件、下载修改文件 ZIP |
| 06 Eagle 批量导入 | CSV 读取、图床链接匹配、批量审核及增量导入 |
| 07 TAG 管理 | 发布标签、短句、角色和预设，批量添加标签 |

### 4.1 最简单的单文件发布方法

1. 在后台填写内容，点击「保存当前条目」或相应菜单的保存按钮。
2. 进入「05 导出与部署」，查看「本次待发布的文件」。
3. 选择正确的文件，例如 `content/portfolio.json`。
4. 点击「复制此文件完整 JSON」。不要只复制预览框中的文字，长文件的预览可能被截断。
5. 点击「在 GitHub 编辑此文件」，确认仓库是 **Gage0149/AI-CRE**，路径正确。
6. 在 GitHub 编辑器中全选旧内容，再粘贴完整 JSON。
7. 点击 Commit changes，填写易于辨认的提交说明，例如「新增窗边光影作品」。
8. 选择提交到 main（若仓库要求 PR 则先提交分支并合并）。
9. 到 Actions 查看与本次提交对应的部署结果，成功后刷新网站验证。

如果在 03 中只编辑了图片，也可以直接点击「复制整个图库 JSON」，然后到对应文件的 GitHub 编辑页提交。

**不要**把「复制当前条目的 JSON」得到的单个对象直接覆盖整个图库文件；这是单条记录，不是整个数组。

### 4.2 多文件发布

一次操作同时改变菜单和图片时，可能有多个待发布文件。例如重命名作品分类，会同时修改 `config/collection-menus.json` 和 `content/portfolio.json`。

在 05 下载批量 ZIP，解压后按照原路径上传或逐个复制完整文件到 GitHub。尽量在一次提交中发布相关文件。不要把 ZIP 本身作为内容文件上传。解压包内的更新说明只供阅读，不需要提交。

对于新建的提示词图库，先在 GitHub gallery/ 目录创建对应 JSON 文件，再发布引用它的菜单配置（或一起提交）。完整路径必须与后台登记一致。

### 4.3 快捷工具：返回顶部与一键清空内容

管理后台右下角固定显示「返回顶部」和「一键清空内容」。返回顶部不会改变当前表单。

清空按钮默认清除画廊、作品、视频、TAG 发布内容（content/tags.json）和所有已登记的自定义提示词图库中的全部记录，不区分添加时间、导入方式、是否已经发布、成人标记、当前栏目或搜索条件。可勾选同时清空原始姿势、服装、人像等内置图库；默认不勾选以保护原始参考素材。保留所有菜单定义（自定义图库计数更新为 0）、网站程序、图床文件。当前表单和 Eagle 导入预览也会清空。

点击后先选择范围，后台加载所有对应数据文件，再显示待清空记录数并二次确认。读取失败时停止，不进行部分删除。确认后自动进入 05 导出与部署；请下载本次修改 ZIP 或复制各待发布的完整 JSON，按原路径提交 GitHub。清空数组导出为 []，原来带 items 的对象保留外层结构。后台操作本身不会写入 GitHub，不会删除图床原图。刷新未发布的后台会重新读取线上数据。建议操作前备份，发布后需要恢复时从 GitHub 历史提交恢复相应文件。

### 4.4 防止覆盖其他内容

- 后台修改暂存在当前页面会话，未导出前不要刷新或关页。
- 多人或多个标签同时编辑可能用旧快照覆盖新提交；发布前对照 GitHub 最新文件。
- 文件已成功提交后，重新打开后台读取最新版本，再开始下一批编辑。
- 标记为「待导出」不代表上传成功，也不代表 GitHub Pages 已发布。

### 4.5 Eagle CSV 批量导入

1. 在 Eagle 选择图片并导出 CSV，先将图片批量上传 K-Vault/R2。
2. 在 CSV 的 URL 列替换为实际图床直链，或直接打开 06 Eagle 批量导入，选择原始 CSV。支持 UTF-8 BOM、逗号、引号及多行提示词。
3. 选择画廊或作品。Name 为标题；Annotation 优先作为提示词，其次明确提示词标签、描述性名称或长标签；根据语言分配中英文，可手动修正。Tags 为标签；Folders 可匹配已有分类。原始来源网页、Comments 和 File Path 不写入公开 JSON。
4. 如 URL 未填好，将图床直链每行一个粘贴到后台，按照选中条目在 CSV 的原始顺序匹配，数量必须一致。顺序不确定时使用每行 Eagle ID + Tab + 图床直链（可部分匹配），或逐条填写。可复制 ID/名称顺序辅助核对。
5. 审核图片预览、提示词、分类、R18。默认相同提示词自动归组，可设独立展示。缺少提示词不编造。
6. 点击「审核完成，追加选中内容」。稳定 ID（eagle- 加原 ID 小写）或目标栏目已有图片直链重复时跳过，不覆盖现有数据；新增记录可通过一键清空内容移除。进入 05 导出与部署提交对应完整 JSON。需要修改已导入内容或专题封面，用 03 编辑器。
7. 发布成功后重新打开后台读取最新数据。功能不直接上传图片，不使用图床 Token。未自动识别的无后缀图链可手动填写，预览失败时需检查真实链接。不要把本地 CSV 或私人路径提交到仓库。

### 4.6 TAG 提示词工作区

主导航「TAG」替代旧版图片式 Tag 图库。使用主站顶部搜索框、R18 开关和主题；各二级页面保持同一个已选提示词工作区。

| 二级页面 | 地址 | 用途 |
| --- | --- | --- |
| 标签组合 | [#tags](https://ai.wyfing.top/#tags) | 左侧分类浏览、搜索和选择中英文提示词 |
| AI 选词 | [#tags/ai](https://ai.wyfing.top/#tags/ai) | 根据描述辅助选词，需配置可用 AI 服务 |
| 随机组合 | [#tags/random](https://ai.wyfing.top/#tags/random) | 随机生成一组标签，应用至已选提示词 |
| 角色库 | [#tags/characters](https://ai.wyfing.top/#tags/characters) | 按游戏/作品筛选，点击角色卡片选中，再点取消 |
| 预设 | [#tags/presets](https://ai.wyfing.top/#tags/presets) | 点击预设卡片选中或取消整组提示词 |
| 新增 | [#tags/custom](https://ai.wyfing.top/#tags/custom) | 识别、整理和添加个人自定义提示词 |
| 设置 | [#tags/settings](https://ai.wyfing.top/#tags/settings) | 输出语法、翻译、自动保存等本机偏好 |

**前台使用：** 点击标签选中或取消；角色和预设整卡点击，不再有套用按钮和确认框。右侧可切换正向/负面、调整权重、复制组合提示词；清空即时生效、可撤销。多个角色和预设的共用标签、独立手选标签在取消其他卡片时会保留。页面内新增、编辑角色/预设以及个人设置属于当前浏览器，不会修改 GitHub 公开数据。切换 R18 时隐藏已知受限标签及标记的角色/预设，不删除本机已选内容；需正确标注发布数据，不能依赖自动内容审核。AI 选词密钥由用户在浏览器本机配置，不要提交到仓库。

#### 后台发布新的 TAG 内容

1. 打开 [管理后台 TAG](https://ai.wyfing.top/manage.html#tags)，选择「07 TAG 管理」和「新增」。
2. 在「添加到」选择目标类型，按下表填写。无需图片、图片链接或来源网址。
3. 点击「保存记录」。左栏可按类型筛选、搜索、编辑或删除已发布及待发布记录。
4. 点击「导出与部署」，复制完整 `content/tags.json`，替换 GitHub 同名文件并提交，等待部署后刷新 TAG。后台无服务器写入权限，保存仅在当前编辑会话。
5. 标签和短句可批量添加，每行 `英文|中文`，例如 `soft lighting|柔和光线`；兼容旧版中文 Tab 英文，沿用上方分类、类型与 R18，重复英文跳过，缺少英文的行保留待修正。

| 添加类型 | 必填字段 | 可选字段 | 前台位置 |
| --- | --- | --- | --- |
| 标签 / 短句 | 英文提示词 | 分类（默认绘影精选）、中文、备注、R18 | 标签组合，分类可选择已有名称或新建 |
| 角色 | 角色名称、角色英文提示词 | 作品/游戏、中文释义、外观标签、R18 | 角色库 |
| 预设 | 预设名称、至少一个组合标签 | 预设说明、R18 | 预设 |

角色外观、预设组合每行使用 `英文|中文` 或仅英文；例如 `white hair|白发`。后台发布的记录叠加至网站内置词库。原有发布记录的中英文和分类仍可使用；旧版图片、来源、备注等历史字段保留但不再作为前台图卡展示。发布标签与内置英文标签重复时，发布记录的分类与翻译优先，以免重复显示。全站一键清空仅清空 `content/tags.json` 发布记录，不会删除内置词库与浏览器本机数据。

#### 直接修改 GitHub 数据

`content/tags.json` 为 JSON 数组，保留已有记录，只添加新对象；每条 `id` 唯一且发布后不要更改。示例：

```json
[
  {"id":"tag-example-1","type":"tag","category":"光影与氛围","en":"soft lighting","zh":"柔和光线","adult":false},
  {"id":"tag-example-2","type":"character","name":"原创旅行者","game":"原创角色","en":"original traveler","zh":"原创旅行者","tags":[{"en":"brown hair","zh":"棕发"},{"en":"backpack","zh":"背包"}],"adult":false},
  {"id":"tag-example-3","type":"preset","name":"森林晨光","description":"清晨自然光","tags":[{"en":"forest","zh":"森林"},{"en":"morning light","zh":"晨光"}],"adult":false}
]
```

此示例仅展示格式，不要用它覆盖已有完整数组。标为 R18 的单独标签进入受限分类；角色或预设的 R18 标记控制整张卡片，组合中的单独受限标签也应在词库正确标记。

#### TAG 分类与文件对应表：要修改哪个文件？

TAG 的内置分类不需要修改 HTML。仓库根目录下的 `prompt-generator/` 存放内置词库，按下表选择相应文件；后台发布的内容则存放在 `content/tags.json`。

| 想修改的前台分类或内容 | 对应文件 |
| --- | --- |
| 质量与风格、画师风格、构图与取景、镜头与渲染、光影与氛围 | [tags-core.js](prompt-generator/tags-core.js) |
| 人物基础、身材体型、姿势动作、表情情绪、发型发色、面部特征 | [tags-character.js](prompt-generator/tags-character.js) |
| 服饰、配饰、场景、天气、道具、负面 | [tags-world.js](prompt-generator/tags-world.js) |
| 服饰与道具（补充） | [tags-extra.js](prompt-generator/tags-extra.js) |
| 文本提示词（自然英文长句） | [tags-text.js](prompt-generator/tags-text.js) |
| R18 相关分类 | [tags-nsfw.js](prompt-generator/tags-nsfw.js) |
| 背景 / 描边（内置特殊分类） | [generator.js](prompt-generator/generator.js)，搜索 `isolateCategory` |
| 角色库的角色、游戏和外观标签 | [characters.js](prompt-generator/characters.js) |
| 预设的名称、说明和组合标签 | [presets.js](prompt-generator/presets.js) |
| 管理后台新增的标签、短句、角色和预设 | [content/tags.json](content/tags.json) |

##### 1. 修改已有分类、新增或删除单个标签

例如要修改「服饰」，在 GitHub 打开 [tags-world.js](prompt-generator/tags-world.js)，点击铅笔图标编辑，搜索 `id:"clothing"`。分类结构如下（仅截取示例，不要替换整个原有分类）：

```javascript
{id:"clothing", name:"服饰", icon:"👗", tags:`
dress|连衣裙
shirt|衬衫
skirt|半身裙
`},
```

| 字段 | 含义 | 修改规则 |
| --- | --- | --- |
| `id` | 程序使用的分类唯一编号 | 已有分类尽量不要修改；新分类必须使用不重复的编号 |
| `name` | 前台显示的分类名称 | 可改成「服装搭配」等名称 |
| `icon` | 分类左侧显示的图标 | 可换成其他合适的 Emoji |
| `tags` | 分类里的全部标签 | 反引号之间每行一个 `英文标签\|中文释义`，英文必填、中文可选 |

- **新增标签**：在 `tags` 的两处反引号之间增加一行，例如 `linen jacket|亚麻夹克`。保留已有其他标签。
- **删除标签**：删除对应的整行，例如删除 `shirt|衬衫`，不要误删反引号或分类括号。
- **修改翻译**：只修改竖线 `|` 右侧中文，例如 `skirt|裙子` 改为 `skirt|半身裙`。
- **修改分类名称**：修改 `name`，例如 `name:"服饰"` 改为 `name:"服装搭配"`。如果已有后台发布记录的 `category` 使用旧名称，也应同步修改，否则旧分类仍可能显示。
- **移动标签至其他分类**：从原分类剪切整行，再粘贴至目标分类的 `tags` 中。跨文件移动同样适用。不要单纯复制，因为内置标签会按英文去重，可能仍显示在原分类。
- **删除内置分类**：删除整个分类对象（从 `{id:` 到对应的反引号、右花括号及逗号），但不要删除文件的外层数组。对内置特殊分类，例如 `style`、`negative` 或 `isolate`，优先修改标签而不是直接删除分类，以免影响默认导航、随机选词和语义排序。

##### 2. 新建独立的内置分类（修改 JS 文件）

例如增加「摄影风格」分类。打开 [tags-core.js](prompt-generator/tags-core.js)，在现有分类对象之间或最后一个分类之后、文件结尾的 `]);` 之前，插入以下完整对象：

```javascript
{id:"photography_style", name:"摄影风格", icon:"📸", tags:`
portrait photography|人像摄影
fashion photography|时尚摄影
street photography|街头摄影
film photography|胶片摄影
studio photography|影棚摄影
documentary photography|纪实摄影
`},
```

例如文件尾部应保持类似以下结构：

```javascript
window.PG_TAGS = (window.PG_TAGS || []).concat([
  // 原有分类对象仍保留在这里
  {id:"photography_style", name:"摄影风格", icon:"📸", tags:`
portrait photography|人像摄影
film photography|胶片摄影
`},
]);
```

这只是结构示意，**不要用整个示例覆盖原文件**。分类对象之间以英文逗号分隔，保留文件最后的 `]);`。提交后网页会自动显示新分类及其标签，不需要在导航 HTML 中另外增加按钮。

- 同一文件中分类对象的排列次序决定该部分分类的显示次序；不同文件的加载顺序由 [prompt-generator/index.html](prompt-generator/index.html) 的脚本顺序决定。
- 新分类的 `id` 推荐英文小写和下划线，例如 `photography_style`，不得与现有 ID 重复；避免使用已有特殊 ID，如 `all`、`custom`、`negative`。
- R18 内置分类放在 `tags-nsfw.js`，其 ID 以 `nsfw_` 开头，主站 R18 关闭时会隐藏。不要把受限标签归入普通分类。
- 直接改内置脚本后，可同步增加相关 HTML 脚本引用的版本号，更新 `sw.js` 的缓存版本及预缓存 URL，再提交部署。旧版本缓存可能导致刷新后暂时看不到结果。

##### 3. 不修改代码：通过管理后台创建新分类

适合日常新增公开标签或短句。打开 [TAG 管理后台](https://ai.wyfing.top/manage.html#tags)：

1. 选择「07 TAG 管理」→「新增」。
2. 「添加到」选择「标签组合 · 标签」或「标签组合 · 提示词短句」。
3. 分类输入框可以选择已有分类，也可以输入新名称，例如「摄影风格」。与已有分类名称完全一致时会加入该分类；不同名称则会创建新分类。
4. 填写英文提示词和中文释义；如内容需要 R18 限制，勾选 R18。
5. 点击「保存记录」。新建分类不需要单独保存分类配置。
6. 同一分类的多条标签可以使用下方「批量添加」。沿用上方选好的分类、类型和 R18 设置，例如：

   ```text
   portrait photography|人像摄影
   film photography|胶片摄影
   studio photography|影棚摄影
   ```

7. 点击「导出与部署」，选择并复制完整的 [content/tags.json](content/tags.json)，到 GitHub 编辑同名文件，替换为导出的完整 JSON 并提交。
8. 等待 GitHub Pages 部署成功后刷新 [TAG 页面](https://ai.wyfing.top/#tags)，在左侧分类查看新内容。

通过后台录入不需要修改内置 JS 文件。新分类由发布数据自动生成；如果删除了该自定义分类中的全部发布标签且没有同名内置分类，该分类也不会再显示。后台只能编辑和删除 `content/tags.json` 中的发布记录，不能直接删除内置 JS 中的标签。

##### 4. 排查标签重复、删除后仍显示等情况

- 先确定是内置标签还是后台发布标签，可在分类对应 JS 和 [content/tags.json](content/tags.json) 中搜索英文标签。
- 如果两处存在相同英文标签，发布记录优先指定分类和翻译。只删发布记录时，内置标签可能恢复显示；想彻底删除，必须检查两处，以及其他可能重复的内置分类。
- 角色外观、预设组合、本机自定义标签是独立数据。删除标签组合中的标签不会自动删除这些数据中的同名提示词，也不会强制清空用户已选提示词。
- 分类改名或移动后仍显示原分类：检查旧的发布分类名称是否还有记录、英文标签是否在其他文件重复，以及缓存和部署是否已经更新。
- 修改后检查 GitHub Pages 部署结果，再刷新网页；需要时使用浏览器强制刷新（Ctrl+F5 / Cmd+Shift+R）。检查分类名称、标签中英文、R18 开关是否符合预期。

**推荐操作方式：** 日常增加标签和新分类使用后台；修改、删除、重新整理内置词库时按上表直接编辑对应文件。不要为新增分类重复创建页面，也不需要另建一个 JSON 文件。

#### TAG 代码与其他数据维护

内置数据与代码维护：

| 文件 | 修改方式 |
| --- | --- |
| `prompt-generator/tags-core.js`、`tags-character.js`、`tags-world.js`、`tags-extra.js`、`tags-text.js`、`tags-nsfw.js` | 分类对象的 tags 多行字符串每行 `英文|中文`，新增分类给唯一 id |
| `prompt-generator/characters.js` | 角色对象包含 game、name、tag、charZh，auto 用英文分号分隔多个 `英文|中文` |
| `prompt-generator/presets.js` | 预设对象包含 name、desc、tags，tags 用英文分号分隔多个 `英文|中文` |
| `prompt-generator/generator.js` | 已选提示词、角色预设联动、搜索与 R18 筛选 |
| `prompt-generator/index.html`、`studio.css`、`base.css` | TAG 页面结构和视觉 |
| `index.html`、`site-shell.js`、`style.css` | 主导航、二级路由、顶部搜索以及统一页面边距 |
| `tag-content.js`、`tag-manager.js`、`manage.html` | 发布数据合并及后台编辑方式 |

内置列表原有编号与本机历史编辑关联，直接新增角色/预设时尽量追加到末尾，不要随意重排。日常新增推荐使用后台，稳定 ID 不依赖顺序。修改静态脚本和样式后同步更新 HTML 引用版本及 `sw.js` 缓存版本。公开部署第三方词库前请确认再分发授权。更多实现细节见 [TAG 子目录说明](prompt-generator/README.md)。


## 5. 新增画廊和作品

画廊与作品使用相同的记录格式和专题浏览方式，但分别保存数据，不会跨栏目自动合并。

### 操作示例：新增一张作品

1. 先把 AI 图片上传到自己的图床，复制公开可访问的 HTTPS 直链。
2. 打开后台 → 03 → 作品 → 新增图片。
3. 填写标题，选择二级分类（选填）。
4. 填写中文/英文提示词、介绍、标签（按需）。
5. 在图片地址区输入或批量粘贴一张或多张图床直链；如有参考图，在参考图框每行填写一个链接。
6. 专题方式默认自动识别；可预览、排序并选任意一张为封面，不选时默认专题第一张。
7. 按实际内容设置 R18，保存当前条目。
8. 发布 `content/portfolio.json` 完整文件。

### 单图记录示例

以下示例 URL 是占位地址，必须换成自己的真实链接。新增内容应追加到原有数组，不应删除其他记录。

```json
[
  {
    "id": "window-portrait-001",
    "title": "窗边光影",
    "subcategory": "人像",
    "image": "https://img.example.com/window-01.webp",
    "prompt_zh": "自然窗光，真实摄影，柔和色调",
    "prompt_en": "Natural window light, realistic photography, soft colors",
    "description": "一组自然光人像创作",
    "tags": ["人像", "自然光"],
    "adult": false,
    "reference_images": ["https://img.example.com/reference.webp"]
  }
]
```

画廊使用同样格式，发布到 `content/gallery.json`。

## 6. 多图专题与封面

专题以一张卡片代表一组图片，点击卡片打开大图弹窗。可以点击缩略图或左右箭头切换，键盘方向键也可以切换，ESC 关闭。弹窗打开时优先展示指定的封面。

### 6.1 推荐：一次录入同一提示词生成的多张图

在后台 03 创建一条图片记录，填写共同标题和提示词。在「图片地址」区域批量粘贴图片直链（每行一张），点击「添加图片链接」；也可用「＋ 添加一张」逐张添加。每张图都有完整比例预览、上移、下移、移除和「设为封面」按钮。无需单独开启多图开关。附加图片共享当前条目的提示词、分类、介绍、标签及成人标记。参考图和附加作品图是不同字段。

例如展示图为第 1 张，附加图有第 2、3 张：

```json
{
  "id": "window-series-001",
  "title": "窗边光影",
  "subcategory": "人像",
  "image": "https://img.example.com/window-01.webp",
  "additional_images": [
    "https://img.example.com/window-02.webp",
    "https://img.example.com/window-03.webp"
  ],
  "prompt_zh": "自然窗光，真实摄影",
  "collection_mode": "independent",
  "collection_title": "窗边光影系列",
  "collection_description": "三张同系列作品",
  "adult": false
}
```

此例明确设置独立展示，所以这条三图记录不会与其他同提示词记录合并。若希望继续自动合并，则删除 `collection_mode`。

可直接点击任意预览卡片的「设为封面」，无需调换图片顺序。点击「恢复默认封面」取消本条指定；如整个专题都未手动指定封面，默认使用专题第一张图片。已自动或手动归组的其他条目也可通过分别编辑选择其封面；新选择会取消同组旧标记。图片顺序与封面独立保存。点击预览图可在新标签页查看完整原图。

### 6.2 三种专题归组方式

| 模式 | 实际规则 |
| --- | --- |
| 自动识别（默认） | 无手动专题 ID 时，中文提示词规范化后相同即归组；中文为空时比较英文 |
| 独立展示 | collection_mode 为 independent，不与其他记录合并；本条附加多图仍可在同一弹窗内切换 |
| 手动指定专题 ID | collection_id 相同的记录归为同一组，可使用不同提示词 |

自动匹配不是语义相似度匹配：只忽略首尾空白、连续空白及英文大小写差异。内容略有差异的提示词不会自动合并。没有有效提示词和专题 ID 的记录各自展示。

### 6.3 每张图需要独立提示词时

分别创建记录，将专题归组方式设为「手动指定专题 ID」，每条填写同一个专题 ID，例如 `window-set-01`。每张图片可保存各自的提示词、参考图、标签。选择其中一条，在图片地址区点击任意一张的「设为封面」，后台保存时会取消同组其他封面标记。

```json
[
  {
    "id": "window-001",
    "title": "窗边正面",
    "image": "https://img.example.com/a.webp",
    "prompt_zh": "正面，自然光",
    "collection_id": "window-set-01",
    "collection_title": "窗边写真",
    "collection_cover": true,
    "adult": false
  },
  {
    "id": "window-002",
    "title": "窗边侧面",
    "image": "https://img.example.com/b.webp",
    "prompt_zh": "侧面，自然光",
    "collection_id": "window-set-01",
    "adult": false
  }
]
```

专题标题和简介使用组内首个非空设置，未指定封面时使用组内第一张图片。建议同组标题和简介只在一条主记录中填写，避免冲突。图片先经过 R18 过滤，再进行分组。

### 6.4 编辑、拆分或删除旧专题

- 已有同提示词图片无需重新上传，也不必迁移为附加多图格式。
- 如果希望将已有自动组中的某一条拆开，编辑该条记录并选独立展示。
- 如果要合并不同提示词的已有图片，给每条设置同一个手动专题 ID。
- 删除某张图片：点击对应卡片的「移除」并保存；至少保留一张。可用上移/下移调整顺序。
- 删除单独的一条记录：选择该条后使用删除操作，再导出完整数据。删除带有附加图的主记录会同时移除该记录下的附加图展示；不会自动删除图床上的物理文件。
- 复制新增记录会分配新的 ID，复制操作不会直接沿用原封面标记或附加图片列表。

## 7. 二级菜单管理

画廊、作品、视频的菜单统一从 [config/collection-menus.json](config/collection-menus.json) 读取。三个页面相互独立。内容的 subcategory 或 tags 不会自动创建菜单。

### 7.1 新增作品分类「电影感」

1. 后台 → 02 二级菜单管理。
2. 选择页面「作品」，点击新建。
3. 输入「电影感」，决定是否仅开启 R18 后显示。
4. 保存分类规则。
5. 点击「发布此菜单配置」，复制完整 JSON 到新仓库对应文件并提交。
6. 在 03 → 作品编辑图片，选择「电影感」并保存。
7. 同时发布 `content/portfolio.json`（如果尚未设置该分类）。

空分类也可以作为已登记的菜单按钮显示。没有内容时，前台会提示当前分类暂时没有内容。

### 7.2 配置格式

下面仅示范结构；修改时在原列表中追加，不要覆盖现有分类。

```json
{
  "gallery": [
    {"name": "艺术", "adult": false}
  ],
  "portfolio": [
    {"name": "人像", "adult": false},
    {"name": "电影感", "adult": false}
  ],
  "video": [
    {"name": "AI短片", "adult": false}
  ]
}
```

分类名要和对应内容的 subcategory 一致。顶部的「全部」为系统保留选项，无需也不能新建同名分类。

### 7.3 修改与删除

选择现有分类后可以修改名称及分类 R18 规则。改名时后台同步修改该页面已有记录的分类名称，因此要发布菜单配置与受影响的内容文件。

移除分类菜单只移除筛选按钮，不会删除相关图片或视频；这些记录仍可在「全部」中展示（受独立 R18 设置和搜索条件影响）。后台会提示未配置的分类名称，可按需重新登记。

## 8. 提示词图库管理

提示词页中，原始姿势、服装等固定图库与自定义图库并存。自定义菜单由 [config/prompt-menus.json](config/prompt-menus.json) 的 groups、categories 数组管理。

### 8.1 新建独立一级菜单和二级图库

以「摄影技巧 → 摄影构图」为例：

1. 后台 → 01 提示词分类 → 新增一级菜单，填写名称「摄影技巧」及 ID `photography`。
2. 保存一级菜单。
3. 新建二级图库，填写名称「摄影构图」、ID `composition`、文件路径 `/gallery/composition.json`，所属一级菜单选择摄影技巧。
4. 保存后，后台建立新图库数据。
5. 到 03 选择自定义图库，新增图片及提示词。
6. 到 05 导出两个文件：`config/prompt-menus.json` 和 `gallery/composition.json`。
7. 在 GitHub 创建新图库文件并提交菜单配置。

若不选择一级菜单，自定义图库将进入默认「环境与物件 → 自定义图库」区域。

```json
{
  "groups": [
    {"id": "photography", "name": "摄影技巧"}
  ],
  "categories": [
    {
      "id": "composition",
      "name": "摄影构图",
      "group": "photography",
      "file": "/gallery/composition.json",
      "count": 1,
      "suggestions": ["三分法", "对称构图"]
    }
  ]
}
```

示例必须合并进实际配置，保留原有自定义图库。ID 使用小写英文、数字、连字符且不重复；文件路径必须在 gallery/ 下，支持小写字母、数字、下划线、连字符和子目录，不允许 .. 路径。

新建的 `gallery/composition.json` 可为：

```json
[
  {
    "id": "composition-001",
    "title": "三分法构图",
    "subcategory": "人物构图",
    "image": "https://img.example.com/composition.webp",
    "prompt_zh": "主体位于画面右侧三分线",
    "prompt_en": "Subject placed on the right third",
    "tags": ["构图"],
    "adult": false
  }
]
```

### 8.2 编辑自定义菜单

- 修改显示名称：保留原 ID 和文件路径，避免历史引用失效。
- 调整顺序：使用列表上/下移动操作，发布菜单配置。
- 删除一级菜单：其下二级图库移回默认区域。
- 删除二级图库菜单：不会自动删除 GitHub 数据文件；如确认不需要再另行清理文件。
- 已有自定义图库如需改图，只需发布对应 gallery/*.json；新增或改变菜单定义时还需发布配置。

### 8.3 原始图库如何编辑

进入 03，在来源选择原图库，搜索已有记录并修改。不同图库使用不同分类字段；后台会根据图库读取适用字段。不要批量替换字段名。

尤其注意 depths.json 是包含 pack 等元信息及 items 数组的对象，应保留原始外层结构。poses.json 等记录可能含 angles 多视角结构。原图库使用 a 字段表示成人内容，而新内容使用 adult。

## 9. 视频管理

视频页读取 [content/videos.json](content/videos.json)。先取得浏览器可直接播放的媒体文件直链（建议 HTTPS MP4/WebM），再准备封面图片。视频分享页或短视频平台普通页面链接不是视频文件直链。

1. 后台 → 新增视频，或 03 选择视频。
2. 填写标题、视频分类、视频文件直链。
3. 填写封面图直链、描述、中文/英文视频提示词、标签及 R18。
4. 使用编辑器预览，保存当前条目。
5. 发布 `content/videos.json`。如果新增分类，还要发布菜单配置。

```json
[
  {
    "id": "video-001",
    "title": "室内生活场景",
    "subcategory": "AI短片",
    "video_url": "https://media.example.com/video-001.mp4",
    "thumbnail": "https://img.example.com/video-001-cover.webp",
    "description": "AI 场景展示短片",
    "prompt_zh": "自然光，缓慢镜头运动",
    "prompt_en": "Natural light, slow camera movement",
    "tags": ["AI视频"],
    "adult": false
  }
]
```

视频使用浏览器播放器，实际能否播放取决于链接可访问性、媒体格式、编码和存储服务响应。批量图床迁移会处理封面图片等图片字段，但不会替换 video_url，视频直链需要单独编辑。

## 10. 图床与批量迁移

GitHub 负责网站数据；图床负责媒体文件。当前作品数据已经包含自定义图床域名 img.wyfing.top 等链接。可以继续采用 K-Vault 或 Cloudflare R2 存储媒体，不必把所有图片文件上传到 GitHub 仓库。

### 10.1 直链检查

将图片链接粘贴到浏览器无痕窗口。应直接显示图片而不是登录页、预览网页或错误页面。推荐 HTTPS，常见图片格式为 WebP、JPG、PNG。带签名参数的链接可能过期，长期作品库优先稳定公开直链。

参考图、展示图、附加作品图用途不同：

| 类型 | 字段 | 作用 |
| --- | --- | --- |
| 展示图 | image | 卡片和专题中的主图 |
| 附加图 | additional_images | 同一条内容下的其他作品 |
| 参考图 | reference_images | 生成时使用的参考素材，详情内单独展示 |

### 10.2 批量替换前缀

后台 04 → 选择图库 → 输入旧 URL 前缀与新 URL 前缀 → 预览命中数量 → 确认并应用 → 导出对应 JSON。

例如旧前缀 `https://old.example.com/images/` 替换为 `https://img.example.com/images/`。仅在文件名和后续路径完全对应时使用。

### 10.3 精确映射

路径不一致时，使用旧地址到新地址的 JSON 对象：

```json
{
  "https://old.example.com/a.png": "https://img.example.com/new-a.webp",
  "https://old.example.com/b.png": "https://img.example.com/new-b.webp"
}
```

预览确认后再应用。迁移工具可处理常见图片字段、多视角中的图片字段、字符串形式的参考图数组和附加图片数组。它只替换 JSON 中的地址，不会下载、上传或转换实际文件。视频地址及写在自由文本提示词中的 URL 不属于此迁移流程。

## 11. 数据格式与编辑规则

### 11.1 新内容字段对照

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| id | 字符串 | 唯一记录 ID，同一文件内不能重复 |
| title | 字符串 | 内容标题 |
| subcategory | 字符串 | 对应页面分类名称，可省略 |
| image | 字符串 | 图片展示地址 |
| thumbnail | 字符串 | 缩略图或视频封面 |
| prompt_zh | 字符串 | 中文提示词 |
| prompt_en | 字符串 | 英文提示词 |
| description | 字符串 | 介绍 |
| tags | 字符串数组 | 标签，仅用于说明及搜索 |
| adult | 布尔值 | 成人向内容标记 |
| reference_images | 字符串数组 | 参考图链接 |
| additional_images | 字符串数组 | 同条目附加作品图片 |
| collection_mode | 字符串 | independent 表示独立展示；默认自动归组可省略 |
| collection_id | 字符串 | 手动专题 ID |
| collection_title | 字符串 | 专题标题 |
| collection_description | 字符串 | 专题简介 |
| collection_cover | 布尔值 | true 指定该条记录内的图片为专题封面 |
| collection_cover_index | 整数 | 0 表示第一张（可省略），1 表示第一张附加图，以此类推；配合 collection_cover 使用 |
| video_url | 字符串 | 视频文件直链 |
| preview / original | 字符串 | 部分图库的预览图及原图 |
| demo | 布尔值 | 画廊/作品的示例标记 |

字段按具体内容类型使用，不要求每条全部填写。新建内容优先使用后台，让程序处理必要的格式转换。

### 11.2 原始图库字段对照

| 字段 | 含义 |
| --- | --- |
| id / no | ID、编号 |
| ti | 部分原始图库标题 |
| zh / en | 中英文描述或提示词 |
| cat / sec / emo / era 等 | 各图库原有分类字段 |
| t / m / i / o | 缩略图、中图、高清图、原图 |
| angles | 多视角数组，内部可能包含描述及图片地址 |
| a | 原始素材的成人向标记 |

保留其他已有字段，不要用新内容模板整段替换原始图库。修改 ID 可能影响收藏及引用。

### 11.3 JSON 语法

JSON 必须使用英文双引号，属性之间用英文逗号，最后一项不加尾逗号；布尔值 true/false 不加引号。不支持注释。长提示词在字符串中应使用转义换行 `\n`，不能直接插入原始换行。后台普通文本框可直接输入多行，导出时会自动转义。

图库通常是由多个对象组成的数组 `[{}, {}]`。不要把新数组嵌入原数组形成 `[{}, [{}, {}]]`，也不要只把单个对象粘贴到 GitHub 覆盖整个文件。深度图库等已有特殊外层结构须保持原状。

### 11.4 R18 显示规则

顶部成人向开关控制当前浏览器的显示状态。新图库使用 adult，部分旧格式兼容 r18/nsfw，原始图库用 a。

菜单的 adult 仅控制该分类按钮是否显示，内容的 adult 控制该条记录是否显示。两者相互独立。标签名及分类名不会自动替代素材标记。附加图与主记录共享成人标记。

**R18 开关不是登录或访问控制。** 公开仓库的 JSON、公开图床地址均可能被直接访问。不应上传需要保密或无权公开发布的素材。

## 12. 前台使用与创作工作台

### 12.1 浏览与收藏

提示词页可按图库、分类和搜索筛选，打开素材大图查看中英文提示词，按界面提供的操作复制、收藏或加入参考素材。画廊/作品可按二级分类和顶部搜索浏览，点击专题浏览组内图片、参考图、标签及提示词。视频在视频页播放。

原始提示词图库的收藏、最近浏览和工作台状态主要依赖当前浏览器存储，不保证跨设备同步。画廊专题并不等同于原始图库的收藏功能。

### 12.2 生图工作台

从前台的创作工作台或浮动工作台入口进入，可以选择/上传人物、服装等参考图，选择姿势和其他素材，编辑生成提示词。

如需直接生成：

1. 打开 API 设置。
2. 按使用的服务选择 OpenAI、Gemini、豆包 Seedream 或自定义中转（本地引擎需对应额外运行环境，当前静态部署不自带该服务）。
3. 根据服务实际要求填入 API 地址、模型、密钥及相关请求设置。
4. 测试连接并保存配置。
5. 选择参考素材、填写提示词，使用生成按钮。

服务商及模型名称是当前程序内置选项，不代表每个模型目前均可在你的账户使用。API 是否支持图片输入、请求协议、跨域访问、配额及费用以实际服务商和账户为准。

配置中的密钥可能保存在浏览器 localStorage（wbCfg），生成记录使用浏览器 IndexedDB。不要将 API Key、R2 Secret Access Key、GitHub Token 等提交到仓库或公开分享。浏览器端直连可能向你指定的服务商发送参考素材与提示词。使用可信服务，避免在共享电脑保存密钥。

生成结果不会自动上传到图床或变成网站作品；要发布为作品，仍需保存结果、上传到图床、在后台添加并发布对应 JSON。

## 13. 修改界面和功能

内容维护优先通过后台完成；只有功能与布局变化才改代码。

| 需求 | 主要位置 |
| --- | --- |
| 首页背景 | index.html 搜索 class="home-photo"，修改 src |
| 网站名称、页面介绍 | index.html 的标题、可见文案及 meta 标签；必要时 site-shell.js 的页面标题 |
| 主导航 | index.html 的 data-view-link、site-shell.js 的路由、style.css 的页面显示规则；提示词旧路由兼容由 app.js 处理 |
| 卡片列数 | site-shell.js 的列数计算及 style.css 瀑布流样式 |
| 专题详情与缩略图 | index.html 的 collectionDialog、site-shell.js、style.css |
| 二级菜单横向滚动 | site-shell.js 分类导航及 style.css |
| 后台编辑字段 | manage.html、manage.js、manage.css 三者同步 |
| 深浅色主题 | theme.js、style.css |
| 生图接口 | image-providers.js；工作台界面及配置见 studio.js/index.html |
| 分享预览图片 | index.html 的 og:image，可改为实际可访问的 og.png 或外部直链 |

改动 CSS 或 JS 后，应同步更新引用该资源的版本查询参数（例如 index.html 中 style.css?v=...、site-shell.js?v=...，或 manage.html 中 manage.js?v=...），需要时更新 sw.js 的 VERSION，避免浏览器沿用旧缓存。修改数据 JSON 通常不必每次改程序版本。

新增主导航是功能开发，不是后台添加二级菜单。应同时验证 HTML 元素 ID、JS 路由、CSS 可见性、数据读取及旧链接兼容。

## 14. GitHub Pages 与 Cloudflare

### 14.1 发布设置

当前项目面向 GitHub Pages 静态部署。若重新创建仓库或部署未配置，进入 Settings → Pages，在采用分支发布时设置 Deploy from a branch、main、/(root)，保存。若未来改为自定义 Actions 工作流，则应按实际工作流设置来源，而不是同时维护两套冲突配置。

自定义域名填写 `ai.wyfing.top`，与 CNAME 文件保持一致。Cloudflare DNS 中子域名 ai 通常用 CNAME 指向 `gage0149.github.io`（主机名，不包含 /AI-CRE/ 路径）。根据 GitHub Pages 域名验证和 HTTPS 状态检查 DNS；排查证书时可先使用 DNS only，配置变更前保留原记录。

R2 图片域名和网站域名用途不同；图片卡片缺失不应首先删除 R2、修改密钥或重建域名。

### 14.2 发布确认

在 [Actions](https://github.com/Gage0149/AI-CRE/actions) 查看最新 Pages 任务，确认提交 SHA 对应刚才的 main 提交。Success 才表明该次任务成功；旧提交的成功记录不能证明新内容已经发布。

打开对应网页或数据文件检查：

- [菜单配置](https://ai.wyfing.top/config/collection-menus.json)
- [提示词配置](https://ai.wyfing.top/config/prompt-menus.json)
- [画廊数据](https://ai.wyfing.top/content/gallery.json)
- [作品数据](https://ai.wyfing.top/content/portfolio.json)
- [视频数据](https://ai.wyfing.top/content/videos.json)

直接访问 JSON 可区分「数据尚未部署」与「数据已部署但页面未显示」。若部署任务异常排队，先检查最新 attempt、GitHub 状态及是否存在实际 job，不要连续重跑旧提交或删除仓库。

### 14.3 本地预览（可选）

下载仓库或使用 Git 克隆。安装 Python 3 后，在仓库根目录启动仅本机访问的静态服务器：

```bash
git clone https://github.com/Gage0149/AI-CRE.git
cd AI-CRE
python -m http.server 8000 --bind 127.0.0.1
```

打开 http://127.0.0.1:8000/ 或 /manage.html。直接双击 HTML 可能因浏览器限制无法 fetch JSON。结束本地服务器按 Ctrl+C。本地预览不会自动发布到 GitHub；本地工作台可能仍受 API 跨域等限制。

## 15. 故障排查

优先按「后台保存 → GitHub 文件 → Pages 部署 → 线上 JSON → 前台过滤/媒体」的顺序检查，避免不必要的重装。

| 现象 | 优先检查 |
| --- | --- |
| 保存后网站完全没有变化 | 后台是否导出完整 JSON、是否提交 main、最新 Pages 任务是否成功 |
| 新图片卡片没有出现 | 线上对应内容 JSON 是否包含新 ID；是否选错栏目、分类、搜索条件或 R18；是否已自动归入旧专题 |
| 同提示词只看到一个卡片 | 正常自动分组行为；点开看内部缩略图。若不想合并，使用独立展示 |
| 附加图没有显示 | additional_images 是否已发布、URL 是否重复/无效、是否在正确记录上 |
| 分类按钮不出现 | 是否写入 config/collection-menus.json 的正确页面键；是否标记为仅 R18；是否发布最新配置 |
| 分类按钮有但内容为空 | subcategory 与分类名是否一致、内容是否被 R18/搜索过滤 |
| 提示词自定义菜单不显示 | config/prompt-menus.json 是否有合法 groups/categories；新图库路径是否存在 |
| 后台初始化报错 | 检查两个 config 文件是否被误覆盖，JSON 是否可解析、prompt-menus 是否含 categories 数组 |
| 图片卡片存在但图片不显示 | 单独打开 image 或 thumbnail 直链，检查状态码、权限、过期签名、图床防盗链 |
| 视频无法播放 | video_url 是否是真正文件直链、编码是否兼容，存储是否支持正常媒体读取 |
| 提示词过长导致 JSON 报错 | 使用后台正常文本框导出，检查引号、逗号和换行转义 |
| 提示素材 ID 重复 | 为重复记录分配新的唯一 ID；不要用标题或提示词当作唯一 ID |
| 后台发布链接错误 | 确认仓库为 Gage0149/AI-CRE，文件路径为新版 config/content/gallery 路径 |
| 新旧界面混用 | 强制刷新，检查资源版本和 Service Worker |
| GitHub Pages 显示 Queued | 核对最新 attempt 与提交；排队不是已完成发布，必要时查看 GitHub 状态及支持渠道 |
| API 生图失败 | 检查实际服务地址、模型、密钥、额度、跨域和 API 返回错误 |

### 浏览器进一步诊断

Windows Chrome：按 F12 → Network，刷新并查找相关 JSON、图片及 JS 请求；查看 Status 和 Response。Console 中的 JSON 解析错误、404、跨域错误等有助于定位。

- 404：文件或地址不存在，也可能是路径大小写不符。
- 403：可能是权限、防盗链或访问策略。
- 429：请求频率或配额可能受限。
- 200 但不显示：检查返回是否真的为 JSON/图片/视频，而不是 HTML 登录页或错误页。

先用 Ctrl+Shift+R 强制刷新，再用无痕窗口测试。仍有旧缓存时，可在 F12 → Application → Service Workers 对本站注销旧 worker，并重新打开网页。不要轻易清除全部站点数据：这可能同时删除本机收藏、API 配置或生成记录。Cloudflare 若启用了额外缓存规则，也需检查对应路径；不必默认清除整个主域名缓存。

## 16. 备份安全与发布检查

- 每次大规模迁移、分类改名或程序修改前，保留 GitHub 提交记录或建立备份分支。
- 不删除不相关 JSON；只发布本次待修改的文件。
- 图床迁移前确认新地址有效，保留旧文件直到验证成功。
- 公共仓库不要保存密钥、私密素材或无权分发的内容。确认原 PoseWear 及第三方素材的授权和署名要求；保留网页中的来源与许可说明。
- 出错时优先从 GitHub 历史提交恢复对应文件或回退错误提交，避免强制重写历史或删除仓库。

### 每次发布检查清单

- [ ] 确认已上传媒体，直链可打开。
- [ ] 确认图片或视频位于正确栏目，ID 唯一。
- [ ] 确认专题归组方式、封面和附加图正确。
- [ ] 确认二级菜单已登记，内容分类一致，R18 设置正确。
- [ ] 保存所有条目，导出完整 JSON。
- [ ] 核对 GitHub 仓库、目标文件及所有受影响文件。
- [ ] 提交 main，并核对最新 GitHub Pages 部署结果。
- [ ] 检查线上 JSON 和前台页面，测试筛选、弹窗及图链。

**日常维护记住：菜单写 config，实际作品写 content，自定义提示词图库写 gallery，原图库保留原始格式。后台保存之后还必须发布到 GitHub。**
