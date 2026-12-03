# 绘影 AI-CRE｜网站使用与内容维护手册

> **适用版本：2026-11-29 · GitHub Pages 静态部署版**
> 本手册根据当前仓库的真实文件、字段和页面行为编写，面向以后长期维护分类、AI 绘画提示词、画廊、作品、视频及外链素材的站长。

**常用入口：** [正式网站](https://gage0149.github.io/AI-CRE/) · [内容管理页面](https://gage0149.github.io/AI-CRE/manage.html) · [后台管理详细使用手册](MANAGE_GUIDE.md) · [GitHub 仓库](https://github.com/Gage0149/AI-CRE) · [详细维护说明](CONTENT_GUIDE.md)

本项目基于开源 [PoseWear](https://github.com/atuizz/posewear) 改造。网页为纯静态 HTML/CSS/JavaScript；图片和视频通过外部可访问的媒体直链加载，分类、提示词及媒体地址主要保存在 JSON 文件中。**不需要单独的服务器、数据库、Node.js 构建流程或后端部署。**

## 目录

- [1. 先看这几条：最重要的规则](#1-先看这几条最重要的规则)
- [2. 网站有什么页面、数据怎么流转](#2-网站有什么页面数据怎么流转)
- [3. 仓库文件结构与作用](#3-仓库文件结构与作用)
- [4. 需求速查：改哪个文件](#4-需求速查改哪个文件)
- [5. 推荐方式：用管理页面编辑并发布](#5-推荐方式用管理页面编辑并发布)
- [6. 给「画廊」增加图片、提示词和 TAG](#6-给画廊增加图片提示词和-tag)
- [7. 给「作品」和「视频」增加内容](#7-给作品和视频增加内容)
- [8. 给「提示词」新增独立一级菜单和二级图库](#8-给提示词新增独立一级菜单和二级图库)
- [9. 在「环境与物件」下增加自定义图库](#9-在环境与物件下增加自定义图库)
- [10. 修改原有 12 个提示词图库](#10-修改原有-12-个提示词图库)
- [11. 使用自己的 K-Vault / R2 图床与批量迁移](#11-使用自己的-k-vault--r2-图床与批量迁移)
- [12. R18 开关：新内容如何标记](#12-r18-开关新内容如何标记)
- [13. JSON 编写规则：尤其是长提示词](#13-json-编写规则尤其是长提示词)
- [14. 页面文字、菜单和视觉样式在哪里改](#14-页面文字菜单和视觉样式在哪里改)
- [15. GitHub Pages 发布与更新检查](#15-github-pages-发布与更新检查)
- [16. 常见故障与解决方法](#16-常见故障与解决方法)
- [17. 备份、回退与安全注意事项](#17-备份回退与安全注意事项)
- [18. 每次发布前的检查清单](#18-每次发布前的检查清单)
- [19. 所有操作对应的文件总表](#19-所有操作对应的文件总表)
- [20. 新手从零到上线的完整流程](#20-新手从零到上线的完整流程)

---

## 1. 先看这几条：最重要的规则

1. **只增加画廊或作品的图片**：优先打开[内容管理页面](https://gage0149.github.io/AI-CRE/manage.html)，编辑后可直接复制完整 JSON；无需修改 `app.js` 或 `index.html`。
2. **画廊、作品、视频新增二级菜单**：在后台「02 二级菜单管理」中选择页面，逐项新建、修改或移除；独立保存到 `config/collection-menus.json`。图片或视频的 `subcategory` 选择已登记的菜单，tags 不会创建菜单。分类标题 R18 与单条素材 R18 独立管理。
3. **提示词页面新增一级菜单/子图库**：使用管理页面「分类配置」，或者同时修改 `config/prompt-menus.json`、新建对应的 `gallery/xxx.json`。
4. **内容管理页面不等于在线数据库**：点击「保存当前条目」只保存到当前浏览器编辑会话；**必须复制完整 JSON 粘贴到 GitHub 同名文件并提交**，或下载 ZIP、解压后上传对应 JSON，正式网站才会更新。
5. **图片文件不必放进 GitHub**：先上传到 K-Vault、Cloudflare R2 等图床，在 JSON 中填写可公开访问的 HTTPS 图片直链。
6. **手工修改长提示词时必须注意 JSON 换行格式**：JSON 字符串中不能直接输入裸换行，应该写 `\n`；使用管理页面普通文本框则可以直接回车换行。
7. **视频栏目**：在后台点击「新增视频」，填写视频文件直链和封面，数据保存在 `content/videos.json`；视频分类先在「02 二级菜单管理」登记，再在视频编辑器中选择。
8. **R18 不是权限保护**：关闭开关只是网页隐藏对应记录，公开 JSON、图片和视频直链仍能被访问。

## 2. 网站有什么页面、数据怎么流转

| 页面 | 网页入口 | 主要功能 | 数据来源 |
| --- | --- | --- | --- |
| 首页 | `/#home` | 全屏背景图、网站标题、「探索 AI」跳转 | `index.html`、`style.css` |
| 提示词 | `/#pose` 等 | 姿势、服装、人物造型、环境与物件、自定义图库 | 仓库根目录的原始 JSON；`config/prompt-menus.json` 与自定义 JSON |
| 画廊 | `/#gallery` | 收藏的 AI 绘画图像与提示词，瀑布流展示 | `content/gallery.json` |
| 作品 | `/#portfolio` | 自己生成的 AI 绘画作品，瀑布流展示 | `content/portfolio.json` |
| 视频 | `/#video` | 独立视频栏目，支持分类筛选、浏览器播放器和提示词展示 | `content/videos.json` |
| 内容管理 | `/manage.html` | 编辑分类、图片、视频直链、提示词和 R18，批量迁移图片地址、导出 JSON | 读取以上 JSON；编辑不会自动回写 GitHub |

实际发布流程：

```text
K-Vault / R2 / 视频存储上传图片或视频 → 得到可公开访问的直链
                         ↓
             内容管理页面填写图片、视频与提示词
                         ↓
           保存 → 复制完整 JSON（或下载 ZIP）
                         ↓
         粘贴到 GitHub 同名文件（或解压后上传）
                         ↓
             提交 main → GitHub Pages 发布
                         ↓
              正式网页读取新的 JSON 内容
```

正式网站和 `manage.html` 管理页面部署在同一套 GitHub Pages 文件中；管理页面**不需要单独部署**。当前没有自动发布接口，也不要把 GitHub Token 写在公开网页中。

## 3. 仓库文件结构与作用

下面只列出日常维护中最重要的文件；实际仓库还有图标、PWA 和工作台相关文件。

```text
AI-CRE/                       ← GitHub 仓库根目录
├── README.md                   ← 总使用与内容维护手册（GitHub 首页显示）
├── MANAGE_GUIDE.md             ← 后台管理详细使用手册（含视频管理）
├── CONTENT_GUIDE.md            ← 辅助维护说明
├── index.html                  ← 首页、主导航、提示词菜单、画廊/作品/视频页面结构与详情弹窗
├── style.css                   ← 前台排版、主题与弹窗样式
├── site-shell.js               ← 首页/画廊/作品/视频路由、瀑布流和播放器逻辑
├── app.js                      ← 提示词图库加载、筛选、动态分类菜单
├── manage.html                 ← 内容管理页面结构
├── manage.css                  ← 内容管理页面样式
├── manage.js                   ← 分类/图片/视频编辑、图床替换、JSON 导出
├── zip.js                      ← 后台导出 ZIP 的功能
├── i18n.js                      ← 网站界面文字的多语言映射
├── references.js                ← 参考图库及素材辅助逻辑
├── extras.js                    ← 扩展页面交互
├── theme.js                     ← 深浅色主题及主题偏好
├── studio.js                    ← 创作/试穿工作台逻辑
├── history.js                   ← 生成记录相关逻辑
├── sw.js                        ← Service Worker：运行时缓存、离线资源与版本更新
├── poses.json                  ← 原有「姿势」数据
├── depths.json                 ← 原有「深度姿势」数据
├── costumes.json               ← 原有「服装」数据
├── anime.json                  ← 原有「动画服装」数据
├── portraits.json              ← 原有「人像」数据
├── expressions.json            ← 原有「表情」数据
├── hair.json                   ← 原有「发型」数据
├── dynasties.json              ← 原有「历代服饰」数据
├── scenes.json                 ← 原有「场景」数据
├── lights.json                 ← 原有「光影」数据
├── props.json                  ← 原有「道具」数据
├── furniture.json              ← 原有「家具」数据
├── config/
│   ├── prompt-menus.json
│   └── collection-menus.json
├── content/
│   ├── gallery.json
│   ├── portfolio.json
│   └── videos.json
└── gallery/
    ├── inspiration.json
    └── furniture.json
```

> `gallery/composition.json` 等新文件只有在你实际创建对应自定义图库时才会出现。根目录 `furniture.json` 与 `gallery/furniture.json` 是两个不同用途的文件，不要混淆。

### 各类代码什么时候需要动？

- **只新增图片和提示词**：改 JSON 即可，通常不用改网页代码。
- **只新增提示词一级/二级图库**：配置 JSON + 新图库 JSON，通常不用改 HTML/CSS/JS。
- **调整首页标题/背景、顶栏主导航**：改 `index.html`，必要时配合 `site-shell.js` / `style.css`。
- **改变画廊的瀑布流布局或弹窗**：涉及 `style.css`、`site-shell.js`，弹窗结构在 `index.html`。
- **改变原提示词库的数据规则或筛选逻辑**：可能涉及 `app.js`，不建议在日常加图时修改。

## 4. 需求速查：改哪个文件

| 想实现的操作 | 最主要的修改位置 | 是否需要修改前台代码 |
| --- | --- | --- |
| 画廊增加一张图片 | `content/gallery.json` | 否 |
| 作品增加一张图片 | `content/portfolio.json` | 否 |
| 为画廊 / 作品添加参考图 | 每条记录的 `reference_images` 数组；后台每行填写一个直链 | 否 |
| 视频增加一条记录 | `content/videos.json` | 否 |
| 视频增加二级菜单 | `config/collection-menus.json` 的 `video`，视频 `subcategory` 选择对应名称 | 否 |
| 画廊增加「艺术」「人物写真」筛选 | `config/collection-menus.json` 的 `gallery`，图片 `subcategory` 选择对应名称 | 否 |
| 作品增加「电影感」筛选 | `config/collection-menus.json` 的 `portfolio`，图片 `subcategory` 选择对应名称 | 否 |
| 画廊/作品/视频增加 TAG（不会增加菜单） | 对应内容记录的 `tags` 数组 | 否 |
| 单独控制画廊/作品/视频二级菜单标题的 R18 | `config/collection-menus.json` 对应页面的菜单条目 `adult` | 否 |
| 增加中文或英文提示词 | `prompt_zh` / `prompt_en` | 否 |
| 增加独立的提示词一级菜单 | `config/prompt-menus.json` 的 `groups` | 否 |
| 在一级菜单下增加二级图库 | `config/prompt-menus.json` 的 `categories` + 新 JSON | 否 |
| 在「环境与物件」下增加子图库 | `config/prompt-menus.json` 中不填 `group` + 新 JSON | 否 |
| 给新增素材设置 R18 | 新图库记录的 `adult` 或原图库记录的 `a` | 否 |
| 替换图片图床链接 | 图片 JSON 的图片字段，或管理页面「图床迁移」 | 否 |
| 修改首页背景图/主文案 | `index.html` | 是 |
| 修改画廊/作品卡片列数 | `site-shell.js` + `style.css` | 是 |
| 修改详情弹窗折叠高度/视觉 | `style.css`、必要时 `site-shell.js` | 是 |
| **增加与首页/提示词/画廊/作品/视频平级的主导航页面** | `index.html` + `site-shell.js` + `style.css`；如要在后台编辑，还要扩展 `manage.html` + `manage.js` | **是，属于功能开发** |

### 4.1 先判断你要增加的是哪一种「菜单」

这个网站里有三种容易混淆的菜单。**先判断目标位置，再修改对应文件**，不要把三个配置文件混在一起。

| 菜单类型 | 网站上出现的位置 | 负责文件 | 日常新增是否需要改代码 |
| --- | --- | --- | --- |
| **A. 顶部主导航页面** | 网站最上方：首页、提示词、画廊、作品、视频 | `index.html`、`site-shell.js`、`style.css`；需要后台编辑时还涉及 `manage.html`、`manage.js` | **需要开发页面功能** |
| **B. 提示词一级菜单 / 二级图库** | 提示词页面内，例如一个独立的「摄影技巧」下拉菜单，下面有「摄影构图」 | `config/prompt-menus.json` + 对应的 `gallery/xxx.json` | **不需要**，管理页面 01 可创建 |
| **C. 画廊 / 作品 / 视频二级筛选菜单** | 进入画廊、作品或视频后，页面上方的「全部、艺术、人像」等横向筛选 | `config/collection-menus.json` + 内容记录的 `subcategory` | **不需要**，管理页面 02 可创建 |

还有第四种容易被误认为菜单的东西：提示词原有图库里的「分类、颜色、角度、系列」等筛选项。这些筛选值通常从原始 JSON 数据自动统计，不是独立菜单；它们的显示规则在 `app.js` 的 `FDEF`、`FLAB`、`SUGG` 等配置中。

#### A 类：增加网站顶部主导航页面

例如，要在顶部「视频」右侧再增加一个全新页面「教程」，这属于新增网站功能。只在 `index.html` 增加一个导航链接是不够的，还要有页面 HTML 节点、路由识别、数据读取/渲染和页面显示规则。具体文件与步骤见[第 14.2.1 节](#1421-新增顶部主导航页面需要开发前端功能)。

#### B 类：增加提示词菜单

例如，想要「摄影技巧 → 摄影构图」：

- 在管理页面「01 提示词分类」中创建一级菜单「摄影技巧」。
- 在同一页面创建二级图库「摄影构图」，选择所属一级菜单并填写 `/gallery/composition.json`。
- 在「03 图片、视频与提示词」里向新图库添加图片和提示词。
- 发布时至少要更新 `config/prompt-menus.json` 和新建/更新 `gallery/composition.json`。

这不是顶部主导航，不会把「摄影技巧」放到网站最上方。

#### C 类：增加画廊 / 作品 / 视频筛选菜单

例如，想在「作品」页面增加「电影感」：

- 在管理页面「02 二级菜单管理」选择「作品」，新建「电影感」。
- 在「03 图片、视频与提示词」选择一条作品，把「二级分类」选为「电影感」。
- 发布 `config/collection-menus.json` 和 `content/portfolio.json`。

仅给图片添加 `tags: ["电影感"]` 不会生成「电影感」按钮；`tags` 是标签，`subcategory` 才是归类字段，且按钮名称必须先登记到 `config/collection-menus.json`。

#### 哪些情况绝对不要改代码？

- 只增加一张画廊图片、作品图片或视频。
- 只增加一个画廊、作品、视频二级分类。
- 只增加一个提示词自定义一级菜单或二级图库。
- 只修改已有素材的标题、图片直链、中文/英文提示词、介绍、TAG、参考图或 R18。
- 只替换旧图床域名。

这些工作都可以通过后台编辑 JSON 完成。只有当你要改变页面结构、导航路由、原有固定图库的数据模型或筛选逻辑时，才需要修改 HTML/CSS/JavaScript。

## 5. 推荐方式：用管理页面编辑并发布

打开：[**AI-CRE 内容管理中心**](https://gage0149.github.io/AI-CRE/manage.html)。

### 5.1 五个管理标签的用途

| 管理标签 | 主要操作 |
| --- | --- |
| **01 提示词分类** | 新建/调整提示词一级菜单和二级图库 |
| **02 二级菜单管理** | 画廊、作品、视频分别管理筛选菜单；每个菜单可单独新增、修改、删除，并独立设置分类 R18 |
| **03 图片、视频与提示词** | 选择画廊、作品、视频、自定义图库或原提示词图库；编辑图片 / 视频直链、封面和文字；可复制单条对象或完整 JSON |
| **04 图床迁移** | 预览或批量替换旧域名/路径，也可用旧 URL → 新 URL 精确映射 |
| **05 导出与部署** | 预览并**复制任意待发布 JSON 的完整内容**，直接在 GitHub 编辑；也可下载单个 JSON 或批量 ZIP |

注意几个界面规则：

1. 每编辑完一张图片，要点 **「保存当前条目」**；否则不能直接导出尚未保存的表单。
2. 左上角「**N 个文件待导出**」是本次修改的文件数量，不代表已经发布。
3. 复制/导出完成以后仍然要在 GitHub 提交。**未复制/导出前不要刷新或关闭管理页面**，否则可能丢失本次浏览器中的修改。
4. 管理页面允许编辑原有 12 个提示词图库中的现有记录，但为了不破坏原仓库的数据结构，**不允许直接在这些原图库中新建或删除记录**；如要新增内容，请建自定义图库。
5. 在「高级：直接编辑该条目的 JSON」中，需要粘贴**单个对象** `{ ... }`；在 `content/gallery.json` 这样的**完整文件**中，外层通常是数组 `[ { ... }, ... ]`。

### 5.2 推荐：不用下载，直接复制 JSON 发布

1. 如果需要新的画廊、作品或视频筛选按钮，先在「02 二级菜单管理」选择对应页面，点击「新建」，填写菜单名称并保存。
2. 在「03 图片、视频与提示词」新增或编辑内容：有对应分类时从下拉框选择；没有二级分类时保持「不设置二级分类」即可，内容仍会在「全部」中显示。`tags` 只用于说明，不会创建菜单。
3. 点击「保存当前条目」（每张图片或视频都需要保存）。
4. 如果只编辑了素材，可以直接复制整个图库 JSON；如还改过菜单，进入「05 导出与部署」，选择 `config/collection-menus.json` 并复制完整 JSON。
5. 在 GitHub 仓库找到对应文件，例如 `content/gallery.json`，点击编辑按钮，**全选原文件内容**，粘贴刚复制的**完整 JSON**，点击 `Commit changes`。
6. 每个待发布文件分别复制、提交一次；如果有多个文件，也可以采用下方 ZIP 发布方式。刷新正式站点验证即可。

> **注意：**「复制这条图片的 JSON」仅复制单个 `{ ... }` 对象，适合手工追加到已有 JSON 数组；它不能直接覆盖整个 `content/gallery.json`。要在 GitHub 一次性替换文件内容，请选「复制整个图库 JSON」或「复制此文件完整 JSON」。

### 5.3 多文件发布：ZIP 方式

1. 在管理页面完成分类、图片或提示词编辑，逐条点击保存。
2. 打开「05 导出与部署」，核对「本次待发布的文件」。
3. 点击 **「下载本次修改 ZIP」**，将下载到的文件先保存为本地备份。
4. **解压 ZIP**，注意保留文件夹结构。ZIP 里的 `更新说明.txt` 只是说明，不需要上传为数据文件。
5. 打开 [GitHub 仓库](https://github.com/Gage0149/AI-CRE)，确保当前分支是 `main`。
6. **严格按 ZIP 中的相对路径上传或覆盖 JSON**。例如 `content/gallery.json` 上传至仓库 `gallery/` 文件夹；`poses.json` 上传至仓库根目录。
7. 点击 `Commit changes` 提交（例如提交说明填写「新增摄影构图图片」）。
8. 等待 GitHub Pages 重新发布，打开[正式网站](https://gage0149.github.io/AI-CRE/)确认分类、图片、提示词、R18 是否正确。

**绝对不要只把 ZIP 压缩包上传到仓库！** GitHub Pages 不会替你把 ZIP 解压成网站需要的 JSON 文件。

### 5.4 上传目录的对应关系

| ZIP 解压后的相对路径 | 应放到 GitHub 哪儿 |
| --- | --- |
| `config/prompt-menus.json` | 仓库的 `gallery/` 文件夹 |
| `content/gallery.json` | 仓库的 `gallery/` 文件夹 |
| `content/portfolio.json` | 仓库的 `gallery/` 文件夹 |
| `gallery/composition.json` | 仓库 `gallery/` 下新建/更新 `composition.json` |
| `poses.json`、`costumes.json` 等 | **仓库根目录**，不在 `gallery/` 内 |

GitHub 网页端通常可以在目标目录点击 `Add file → Upload files` 上传；遇到同名文件冲突时，打开原文件用编辑按钮修改，或者使用 GitHub Desktop 等方式提交。不要把 `content/gallery.json` 错传成 `gallery/content/gallery.json`。

## 6. 给「画廊」增加图片、提示词和 TAG

**推荐：** 管理页面 →「03 图片、视频与提示词」→「画廊」→「新增图片」。先从你的 K-Vault/R2 复制图片直链，在普通文本框中录入多行中文/英文提示词、分类和 TAG，保存后导出。

如果选择手动修改文件，打开：[**content/gallery.json**](content/gallery.json)。当前主画廊中的每张图片是一个 JSON 对象，整个文件是对象数组。

### 6.1 可以复制的单张图片模板

以下是一份**完整单条记录的示例**（地址需要换成你自己的真实图片直链）：

```json
{
  "id": "gallery-0002",
  "title": "午后庭院人像",
  "subcategory": "艺术",
  "image": "https://img.example.com/gallery/0002.webp",
  "description": "温暖阳光下的东方庭院人像参考",
  "prompt_zh": "主体：\n一位成年东方女性，站在阳光明媚的庭院中。\n\n构图：\n竖版 3:4，全身摄影。",
  "prompt_en": "An adult woman in a sunlit courtyard, full-body portrait, vertical 3:4 composition.",
  "adult": false,
  "tags": ["人像", "艺术", "庭院", "自然光"]
}
```

添加到现有数组时，需要用英文逗号分隔对象，例如：

```json
[
  {"id": "gallery-0001", "title": "第一张", "subcategory": "人像", "image": "https://img.example.com/1.webp", "prompt_zh": "示例", "adult": false, "tags": []},
  {"id": "gallery-0002", "title": "第二张", "subcategory": "艺术", "image": "https://img.example.com/2.webp", "prompt_zh": "示例", "adult": false, "tags": ["艺术"]}
]
```

第二段仅为**说明数组语法的示例**，不能覆盖你已经收集的数据。新增时应在原来的数组中追加一项，并保留旧内容。

### 6.2 常用字段解释

| 字段 | 用途 | 建议/规则 |
| --- | --- | --- |
| `id` | 图片唯一编号 | 同一文件中不能重复，例 `gallery-0002` |
| `title` | 瀑布流卡片及弹窗标题 | 建议简洁、可搜索 |
| `subcategory` | 图片所归属的已配置二级分类 | 例「艺术」「人物写真」；**单独修改它不会新增菜单** |
| `image` | **画廊卡片和详情弹窗实际显示的主图地址** | 填可访问的 HTTPS 图片直链 |
| `thumbnail` | `image` 缺失时的备用主图地址 | 可不填 |
| `description` | 可选的图片介绍 | 不需要时可用空字符串或省略 |
| `prompt_zh` | 中文完整提示词 | 支持长文本；手写 JSON 时用 `\n` 换行 |
| `prompt_en` | 英文完整提示词 | 可为 `""`，空时不显示英文区块 |
| `adult` | R18 标记 | `true` 表示关闭 R18 时隐藏，`false` 表示正常显示 |
| `tags` | 图片详情弹窗下方的说明标签及搜索关键词 | 必须是数组，如 `["人像", "胶片"]`；**不会生成筛选按钮** |
| `demo` | 示例素材提示 | `true` 时卡片显示「示例 · 可替换」，正式素材可省略 |

> 注意：目前画廊/作品的弹窗使用 `image`（若缺失则使用 `thumbnail`）作为显示图片和「查看原图」链接。即使数据中另有 `preview`、`original`，**主画廊详情弹窗暂不会自动改用它们**。更换主图时请优先改 `image`。

### 6.3 长中文/英文提示词如何显示？

- 画廊、作品卡片里只显示简短摘要。
- 点击图片进入详情弹窗，中文和英文提示词分别有边框和高度限制；长内容默认约显示前 5 行。
- 点击「展开全文」后，在该提示词框内滚动阅读；点击「收起内容」恢复预览。
- TAG 和底部操作按钮不会因为某段提示词非常长而无限向下移动。
- 当前「复制提示词」按钮复制**完整中文提示词**；没有中文时复制完整英文提示词。不会复制图片 URL，也不会只复制折叠后可见的文字。

### 6.4 画廊、作品、视频新增二级菜单：先建菜单，再关联内容

二级菜单与提示词分类分开保存。进入后台 **「02 二级菜单管理」**，选择「画廊」「作品」或「视频」，点击「新建」，填写名称并保存；需要时勾选「仅在开启 R18 时显示这个分类按钮」。每个菜单都是独立条目，可单独修改或移除。

菜单数据保存在独立文件 **`config/collection-menus.json`**：

```json
{
  "gallery": [
    {"name": "艺术", "adult": false},
    {"name": "性感", "adult": true},
    {"name": "东方美学", "adult": false}
  ],
  "portfolio": [],
  "video": [
    {"name": "AI短片", "adult": false}
  ]
}
```

保存菜单后，到「03 图片、视频与提示词」编辑对应内容，从二级分类下拉框选择已经登记的名称。对应记录写入：

```json
"subcategory": "东方美学"
```

网站只根据 **`config/collection-menus.json`** 中对应页面的菜单列表生成二级菜单。没有登记的 `subcategory` 不会自动生成按钮；该内容仍可在「全部」中浏览。分类自身的 R18 与图片 / 视频自身的 R18 完全独立；TAG 只作说明和搜索，不创建菜单。

删除菜单只移除菜单配置，不会删除已有图片或视频。


### 6.5 给画廊 / 作品添加「参考图」

参考图不是主展示图片。它们会在点击画廊或作品卡片后，显示在详情弹窗中的「参考图」区域。

**后台操作：**

1. 先把每张参考图上传到图床，取得可公开访问的 HTTP(S) 直链。
2. 管理页面 →「03 图片、视频与提示词」→ 选择「画廊」或「作品」。
3. 选择或新增一条记录，在「参考图地址（每行一个）」文本框中，每行粘贴一张图片直链。
4. 点击「保存当前条目」。
5. 导出并发布对应的 `content/gallery.json` 或 `content/portfolio.json`。

数据保存格式为数组：

~~~json
{
  "reference_images": [
    "https://img.example.com/reference/pose.webp",
    "https://img.example.com/reference/outfit.webp"
  ]
}
~~~

也兼容单条字符串或带有 `url` 属性的对象，但后台普通文本框导出时会保存成**字符串数组**。没有参考图时可以留空，系统会移除 `reference_images` 字段，不会留下空链接。

**请区分三个地址：**

- `image`：画廊 / 作品卡片和详情弹窗显示的主图。
- `reference_images`：弹窗中单独显示的参考图组。
- `thumbnail`：当 `image` 没有填写时，作为主图备用地址。

目前画廊 / 作品详情弹窗的「查看原图」链接也使用 `image`（缺失时使用 `thumbnail`），并不会自动从 `original` 或 `preview` 字段选择更高清的图。因此，若你需要弹窗显示高清图，请把高清图地址填入 `image`；若希望卡片和弹窗都显示同一张图片，也只需填写 `image`。

## 7. 给「作品」和「视频」增加内容

### 7.1 给「作品」增加图片及新的二级筛选

数据文件：[**content/portfolio.json**](content/portfolio.json)。编辑方式和画廊一致，但建议只存放**你自己使用 AI 生成的作品**。

示例：

```json
[
  {
    "id": "work-0001",
    "title": "夜色旅人",
    "subcategory": "电影感",
    "image": "https://img.example.com/portfolio/night-traveler.webp",
    "description": "AI 生成的电影感夜景作品",
    "prompt_zh": "雨后的城市夜景，一位成年旅人站在霓虹灯下，电影摄影质感。",
    "prompt_en": "A traveler under neon lights after the rain, cinematic photography.",
    "adult": false,
    "tags": ["电影感", "夜景", "人物"]
  }
]
```

如果 `portfolio.json` 目前是 `[]`，可以把**整个数组示例**当作起点，再替换图片地址和内容；如果已有作品，应追加对象、保留旧数据。

要增加「国风」「插画」「写实」等分类，在不同记录的 `subcategory` 中直接填写即可。作品的 TAG 同样显示在详情弹窗中。


### 7.2 给「视频」增加视频、封面和提示词

视频是独立的顶部主导航页面，视频数据不放在 `content/gallery.json` 或 `content/portfolio.json`，而是单独保存在 **`content/videos.json`**。

**后台操作步骤：**

1. 把视频文件上传到可公开访问的存储空间，取得视频文件直链。推荐 MP4（H.264 视频编码 + AAC 音频）或 WebM；链接必须是视频文件地址，而不是网盘分享页、播放网页或需要登录的地址。
2. 把视频封面图上传到图床，取得公开 HTTPS 图片直链。
3. 打开管理页面，点击顶部「新增视频」，或进入「03 图片、视频与提示词」后把「选择图库」切换为「视频」。
4. 点击「+ 新增视频」。
5. 填写视频标题、视频分类、R18、视频文件直链、封面地址、中文/英文视频提示词、视频介绍和标签。
6. 视频分类是选填的。如果要有筛选按钮，先到「02 二级菜单管理」选择「视频」并登记分类名称，再回到编辑器选择该名称；不设置分类时，视频仍会在「全部」中显示。
7. 点击「保存当前条目」。
8. 到「05 导出与部署」复制 `content/videos.json` 完整 JSON，粘贴到 GitHub 同名文件并提交。

**视频记录示例：**

~~~json
[
  {
    "id": "video-0001",
    "title": "雨夜城市短片",
    "subcategory": "AI短片",
    "video_url": "https://media.example.com/videos/rainy-city.mp4",
    "thumbnail": "https://img.example.com/video-covers/rainy-city.webp",
    "description": "雨夜霓虹与城市街景的短片",
    "prompt_zh": "雨夜城市街道，霓虹灯倒映在湿润路面，电影感镜头运动。",
    "prompt_en": "A cinematic moving shot of a neon-lit city street after rain.",
    "adult": false,
    "tags": ["城市", "夜景", "电影感"]
  }
]
~~~

**视频字段说明：**

| 字段 | 作用 | 说明 |
| --- | --- | --- |
| `id` | 唯一编号 | 同一视频文件中不能重复 |
| `title` | 视频标题 | 显示在视频卡片上 |
| `subcategory` | 视频二级分类 | 必须与 `config/collection-menus.json` 中已登记的分类名称一致；可留空 |
| `video_url` | 视频文件直链 | 必填，必须可公开访问；前台也兼容 `video` 或 `src` |
| `thumbnail` | 视频封面图 | 建议填写；前台也兼容 `cover` 或 `image` |
| `description` | 视频介绍 | 显示在视频卡片上 |
| `prompt_zh` / `prompt_en` | 视频提示词 | 视频卡片可展开查看提示词；当前显示优先使用中文，中文为空时使用英文 |
| `adult` | 单条视频的 R18 标记 | `true` 时关闭 R18 后隐藏该视频 |
| `tags` | 视频标签和搜索词 | 用于搜索匹配；不要把它当作二级菜单 |

**视频无法播放时：**

- 检查 URL 是否直接指向 `.mp4` / `.webm` 等媒体文件，而不是分享页面。
- 在浏览器新标签页直接打开视频 URL，确认无需登录且可以播放。
- 检查存储服务是否支持视频 Range 请求、正确的 Content-Type，以及跨域/防盗链设置。
- 封面能显示但视频不能播放，通常说明图片地址有效，但 video_url 或视频服务设置有问题。

## 8. 给「提示词」新增独立一级菜单和二级图库

**重要区分：** 此处是**提示词页面内部**的一级下拉菜单和二级图库，不会把新菜单加到顶栏的「首页｜提示词｜画廊｜作品」旁边。

### 8.1 推荐：使用管理页面（无需写代码）

假设希望新增「摄影技巧 → 摄影构图」：

1. 管理页面 →「01 分类配置」。
2. 在「新增一级菜单」填写名称 **摄影技巧**、英文 ID **`photography`**，点击「保存一级菜单」。
3. 在「二级图库」填写名称 **摄影构图**、ID **`composition`**、所属一级菜单 **摄影技巧**、文件位置 **`/gallery/composition.json`**。
4. 点击「保存二级图库」。
5. 进入「03 图片、视频与提示词」，选择新建的 **摄影构图**，点击「新增图片」并逐张保存。
6. 进入「05 导出与部署」下载 ZIP。确保解压后包含 `config/prompt-menus.json` **和** `gallery/composition.json`。
7. 将两个文件上传到 GitHub 对应位置并提交。刷新网站，在「提示词」区域查看新菜单。

只有一级菜单、没有任何二级图库时，**一级菜单仍会在正式网站显示**。点击后会显示「暂无二级分类」，并可从菜单进入内容管理页面添加子分类。这样可以先规划「摄影技巧」「镜头知识」等提示词菜单，后期再逐步填充内容。视频是独立主导航栏目，不需要在这里创建提示词菜单。

### 8.2 手动编辑 JSON 的方法

打开：[**config/prompt-menus.json**](config/prompt-menus.json)。格式如下：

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

**这只是结构示例，不要整段覆盖当前的 `config/prompt-menus.json`！** 正式修改时应保留文件中现有的 `categories`，只向 `groups` 和 `categories` 数组追加新对象。

字段解释：

| 配置字段 | 含义 |
| --- | --- |
| `groups[].id` | 一级菜单内部 ID，小写英文、数字、`-`，不能重复 |
| `groups[].name` | 一级菜单显示名称 |
| `categories[].id` | 二级图库内部 ID，不能与其他子图库重复 |
| `categories[].name` | 二级图库显示名称 |
| `categories[].group` | 所属一级菜单 ID；不写则归入默认的「环境与物件 → 自定义图库」 |
| `categories[].file` | 对应的 JSON 数据路径，必须在 `gallery/` 下，以 `.json` 结尾 |
| `categories[].count` | 菜单里显示的参考数量，建议与实际记录数一致；管理页面保存自定义图库内容时会更新 |
| `categories[].suggestions` | 搜索建议数组，可为空数组 |

然后在仓库的 [`gallery/`](gallery/) 目录中**新建** `composition.json`（完整路径为 `gallery/composition.json`），内容例如：

```json
[
  {
    "id": "composition-001",
    "title": "三分法构图",
    "subcategory": "人物构图",
    "image": "https://img.example.com/composition/001.webp",
    "prompt_zh": "人物位于画面右侧三分线，自然光，浅景深。",
    "prompt_en": "Rule of thirds, subject on the right third, natural light, shallow depth of field.",
    "adult": false,
    "tags": ["构图", "三分法"]
  }
]
```

路径必须严格一致：配置写 `/gallery/composition.json`，仓库里就必须真的有 `gallery/composition.json`。只添加配置不添加数据文件，会造成加载失败。

**旧版 gallery 兼容配置不再需要；画廊数据由独立 content/gallery.json 管理。

### 8.3 重命名、排序、删除自定义分类

- **改显示名称**：在管理页面点击对应项目再编辑名称，或手动修改 `name`；一般无需更改 ID/文件名。
- **调整顺序**：使用管理页面的上/下箭头，最后导出 `config/prompt-menus.json`。
- **删除一级菜单**：管理页面会把原来属于它的二级图库移回默认「环境与物件」，**不会删除图片**。
- **从菜单移除二级图库**：只移除 `categories` 配置；已上传到 GitHub 的 JSON 文件**不会自动删除**。
- **不要轻易改 ID 和文件路径**：可能影响收藏、链接和其他数据引用；建议新建分类并逐步迁移，而不是直接改已投入使用的 ID。

**关于现有四个固定提示词菜单的限制：** 当前管理页面「01 提示词分类」的「所属一级菜单」下拉框，选项是「环境与物件（默认）」和你通过 `groups` 新建的自定义一级菜单；它不会把新图库直接挂到原有固定的「姿势」「服装」「人物造型」三个菜单下面。如果你只是想新增一个独立的「摄影技巧」菜单，请用本节的 `groups` 方法；如果必须把新图库嵌入现有固定菜单，需要按[第 14.2.2 节](#1422-新增提示词原生固定图库不是自定义图库)扩展前端和管理后台代码。

## 9. 在「环境与物件」下增加自定义图库

如果不需要新一级菜单，只想沿用「提示词 → 环境与物件 → 自定义图库」，可以：

1. 管理页面 →「01 分类配置」→「二级图库 → 新建」。
2. 「所属一级菜单」选 **环境与物件（默认）**。
3. 填写图库名称、英文 ID、`/gallery/你的文件名.json`。
4. 在「03 图片、视频与提示词」里为该图库新增图片。
5. 导出两个 JSON 文件并提交 GitHub。

手动写配置时，**不需要 `group` 字段**：

```json
{
  "id": "lighting-reference",
  "name": "布光参考",
  "file": "/gallery/lighting-reference.json",
  "count": 1,
  "suggestions": ["逆光", "侧光"]
}
```

把这个对象追加到 `config/prompt-menus.json` 的 `categories` 数组中，并创建对应的 `gallery/lighting-reference.json`。注意这里的「布光参考」属于**新自定义图库**；并不是在原来的 `lights.json` 中增加数据。

## 10. 修改原有 12 个提示词图库

它们是原始 PoseWear 风格的固定图库，与新建的 `gallery/*.json` **数据格式可能不同**。建议只用管理页面编辑现有记录，避免破坏原有筛选、视角、关联内容。

| 提示词菜单 | 子项 | 原始 JSON 路径 |
| --- | --- | --- |
| 姿势 | 姿势 | [`poses.json`](poses.json) |
| 姿势 | 深度姿势 | [`depths.json`](depths.json) |
| 服装 | 服装 | [`costumes.json`](costumes.json) |
| 服装 | 动画服装 | [`anime.json`](anime.json) |
| 服装 | 历代服饰 | [`dynasties.json`](dynasties.json) |
| 人物造型 | 人像 | [`portraits.json`](portraits.json) |
| 人物造型 | 表情 | [`expressions.json`](expressions.json) |
| 人物造型 | 发型 | [`hair.json`](hair.json) |
| 环境与物件 | 场景 | [`scenes.json`](scenes.json) |
| 环境与物件 | 光影 | [`lights.json`](lights.json) |
| 环境与物件 | 道具 | [`props.json`](props.json) |
| 环境与物件 | 家具 | [`furniture.json`](furniture.json) |

### 10.1 原图库常见字段

| 字段 | 一般用途 |
| --- | --- |
| `id`、`no` | 素材唯一 ID、显示编号 |
| `ti` | 标题（部分图库使用） |
| `zh`、`en` | 中文、英文提示词/描述 |
| `cat`、`sec` 等 | 原始分类字段（不同图库不同） |
| `t` | 缩略图 URL |
| `m` | 中图/预览图 URL |
| `i` | 高清图 URL |
| `o` | 原图 URL |
| `angles` | 多视角数组，数组内也可能包含 `t` / `i` / `o` |
| `a` | 成人向标记，`true` 时受 R18 开关过滤 |

例如有些「姿势」「表情」记录不是一张图，而是：

```json
{
  "id": "pose-demo",
  "cat": "坐姿",
  "zh": "坐姿参考",
  "en": "sitting pose reference",
  "a": false,
  "angles": [
    {"zh": "正面", "t": "https://img.example.com/p/front-thumb.webp", "i": "https://img.example.com/p/front.webp", "o": "https://img.example.com/p/front.png"},
    {"zh": "侧面", "t": "https://img.example.com/p/side-thumb.webp", "i": "https://img.example.com/p/side.webp", "o": "https://img.example.com/p/side.png"}
  ]
}
```

这里只是字段示意，不是要求你覆盖原始数据。特别地，`depths.json` 是包含 `pack` 等元信息及 `items` 数组的对象，不要误改成普通数组；管理页面会保留它的原始外层结构。

### 10.2 最安全的修改方法

1. 打开管理页面 →「03 图片、视频与提示词」。
2. 在「选择图库」里选择「原图库 · 姿势」等。
3. 使用搜索框按编号或标题定位条目。
4. 修改对应缩略图、高清图、原图或各个视角的图片地址；需要时编辑中文、英文描述及 R18。
5. 点击「保存当前条目」，导出 JSON，并上传到仓库**根目录**。

在原始图库中擅自增加或重命名 `id`、删除 `angles`、删掉外层元信息，可能造成关联、收藏或多视角显示异常。

## 11. 使用自己的 K-Vault / R2 图床与批量迁移

### 11.1 图片应该存放在哪里？

推荐将**实际图片文件**上传到你已经搭建的 K-Vault / Cloudflare R2；网页仓库只保存链接和文字。

建议自己在图床中按类型组织：

```text
gallery/          ← 收藏的画廊参考图
portfolio/            ← 自己生成的作品
composition/      ← 摄影构图图库
poses/            ← 逐步迁移的姿势参考
costumes/         ← 逐步迁移的服装参考
```

这些只是**建议的图床路径**，不代表需要在 GitHub 仓库中创建同名图片文件夹。

### 11.2 复制什么链接？

- 使用打开后**直接显示图片**的完整 HTTPS 直链，而不是 K-Vault 后台管理页 URL。
- 在无痕浏览器中测试链接，确认不依赖登录状态。
- 确认链接没有短时间到期的限制；带签名的图片地址需要核实是否长期有效。
- 对大陆用户还应检查实际访问速度及可达性；HTTPS 和正确的域名不能保证所有网络都能正常加载。
- 如果有独立缩略图和原图，优先给原提示词库的 `t`、`m`、`i`、`o` 等字段填对应分辨率的 URL。

### 11.3 少量图片：逐条修改

管理页面 →「03 图片、视频与提示词」→ 选择图库 → 搜索条目 → 修改图片地址 → 保存 → 导出。

### 11.4 大量图片：图床迁移

管理页面 →「04 图床迁移」，选中目标图库后可以：

**方式一：替换 URL 前缀**

```text
旧地址前缀：https://old.example.com/poses/
新地址前缀：https://img.example.com/poses/
```

先点击「预览可替换数量」，确认每张对应的图片确实上传到新图床后，再点击「应用前缀替换」。

**方式二：精确映射（图片重命名、目录不同）**

```json
{
  "https://old.example.com/a001.webp": "https://img.example.com/poses/001.webp",
  "https://old.example.com/a002.webp": "https://img.example.com/poses/002.webp"
}
```

批量迁移只检查图片字段：`image`、`thumbnail`、`preview`、`original`、`t`、`m`、`i`、`o`，包括 `angles` 等嵌套对象里的对应字段。**不会自动下载、搬运图片，不会修改提示词正文中的网址，也不会主动删除旧图片**。

### 11.5 怎样让网站彻底不再读取旧图床？

1. 先把有权使用的旧素材真实上传到自己的图床。
2. 对所有相关图库逐个替换图片字段，并导出对应 JSON。
3. 提交到 GitHub，部署后打开页面检查。
4. 在浏览器开发者工具 `F12 → Network → Img` 查看是否仍请求旧域名。
5. 不要因为一份 JSON 已改好就直接删除旧素材：先确认首页背景、其他图库、角度图和缩略图都不再引用它。

老仓库中可能仍有外部图源。即使你替换了画廊图片，也不会自动替换原 `poses.json`、`costumes.json` 等文件中的第三方链接。

## 12. R18 开关：新内容如何标记

顶部 R18 开关在首页、提示词、画廊、作品、视频之间共用同一状态，默认关闭；当前浏览器会记住你的开关选择。

### 12.1 图片 R18：单张图片自己控制

| 内容位置 | 成人向字段 | 示例 | 关闭 R18 后 |
| --- | --- | --- | --- |
| 画廊 `content/gallery.json` | `adult` | `"adult": true` | 该图片隐藏 |
| 作品 `content/portfolio.json` | `adult` | `"adult": true` | 该图片隐藏 |
| 新建自定义提示词图库 | `adult` | `"adult": true` | 该素材隐藏 |
| 原有 12 个提示词图库 | `a` | `"a": true` | 该素材隐藏 |

管理页面统一提供「R18 成人向」复选框，会按图库类型写成正确字段。自定义提示词图库的前台还兼容 `a`、`r18`、`nsfw` 等标记；画廊、作品、视频前台兼容 `adult`、`r18`、`nsfw`。

### 12.2 画廊、作品、视频二级菜单标题 R18：与素材完全分开

进入管理页面 **「02 二级菜单管理」**：

1. 选择管理「画廊」「作品」还是「视频」。
2. 点击已有菜单，或点击「新建」添加一个菜单名称。
3. 勾选「仅在开启 R18 时显示这个分类按钮」，即可设置菜单自身的 NSFW 状态；不勾选即为普通菜单。
4. 到「05 导出与部署」选择 `config/collection-menus.json`，复制完整 JSON，粘贴到 GitHub 同名文件并提交。

菜单配置独立保存在 **`config/collection-menus.json`**，例如：

```json
{
  "gallery": [
    {"name": "艺术", "adult": false},
    {"name": "性感", "adult": true}
  ],
  "portfolio": [
    {"name": "成人写真", "adult": true}
  ],
  "video": [
    {"name": "AI短片", "adult": false}
  ]
}
```

两套开关分别决定：

| 分类自身 `adult` | 图片 / 视频自身 `adult` | R18 关闭时 | R18 开启时 |
| --- | --- | --- | --- |
| `false` | `false` | 菜单按钮和素材都显示 | 都显示 |
| `false` | `true` | **菜单按钮仍显示**，该素材隐藏 | 都显示 |
| `true` | `false` | **菜单按钮隐藏**，非成人素材仍可在「全部」中看到 | 都显示 |
| `true` | `true` | 菜单按钮和素材都隐藏 | 都显示 |

分类配置不会自动修改素材的 R18 标记；素材的 R18 标记也不会自动决定菜单按钮是否显示。只有明确登记在 `config/collection-menus.json` 的分类才会生成按钮；未登记的内容分类不会生成菜单，但内容本身不受影响。提示词页面的菜单仍由 `config/prompt-menus.json` 中的 `groups` / `categories` 控制。

R18 不提供私密访问保护；不应把需要真正保密的图片、视频或提示词放在公开的 GitHub Pages JSON 或公开图床中。

## 13. JSON 编写规则：尤其是长提示词

这是目前最容易导致「画廊内容读取失败」的问题。

### 13.1 直接换行会让 JSON 无效

**错误：**

```text
"prompt_zh": "主体：
一位成年女性……

构图：
竖版人像……"
```

上面的示例刻意展示错误格式：**双引号之间有实际换行**，JSON 解析会失败。

**正确：**

```json
{
  "prompt_zh": "主体：\n一位成年女性……\n\n构图：\n竖版人像……"
}
```

管理页面的普通「中文提示词」文本框可以直接按 Enter 换行；导出时由 `JSON.stringify` 自动处理，不必手动添加反斜杠。

### 13.2 其他常见语法问题

- JSON 对象的字段之间要有英文逗号 `,`，**最后一个字段后面不要多加逗号**。
- 字符串要使用英文双引号 `"`，不是中文引号 `“”` 或单引号。
- 提示词中若确实出现英文双引号，手写 JSON 时要使用 `\"` 转义。
- `adult` 是布尔值 `true` / `false`，**不是** `"true"` / `"false"` 字符串。
- `tags` 必须是数组：`["人像", "艺术"]`，不能随便写成无引号的文字。
- `id` 不能在同一个图库文件里重复。
- `content/gallery.json`、`content/portfolio.json` 等完整文件应保持合法数组 `[]`；原 `depths.json` 属于含有 `items` 的对象结构，不能一概套用。
- 在 GitHub 编辑已有文件时，**不要误将原来的多条记录全部覆盖为一条**。

如果电脑安装了 Node.js，可在仓库根目录执行以下只读语法检查（把文件名换成你正在修改的 JSON）：

```bash
node -e "JSON.parse(require('fs').readFileSync('content/gallery.json','utf8')); console.log('JSON 格式正确')"
```

如果没有 Node.js，也可以直接使用管理页面的普通表单编辑，尽量减少手写 JSON 的需求。

## 14. 页面文字、菜单和视觉样式在哪里改

一般内容更新不用动这些文件；以下只适合需要修改页面布局、文案时使用。

### 14.1 首页背景、标题、按钮

文件：[`index.html`](index.html)。搜索这些内容：

```html
<img class="home-photo" src="https://你的背景图直链" ...>
<h1 id="homeTitle">探索 AI 摄影与视觉叙事的边界</h1>
<a class="home-cta" href="#pose">探索 AI</a>
```

上面省略号 `...` 是**定位说明**，不是可以直接复制覆盖的完整 HTML。实际修改时只改对应 `src` 或文字，保留其他属性即可。首页推荐使用宽幅、高分辨率背景图。首页布局的 CSS 在 `style.css` 中搜索 `.page-home`、`.home-photo`、`.home-content`、`.home-cta`。

### 14.2 主导航「首页 / 提示词 / 画廊 / 作品 / 视频」

文件 `index.html` 中搜索 `.site-main-nav` 和 `data-view-link`。当前路由由 `site-shell.js` 的 `viewForHash()` / `sync()` 管理，同时 `style.css` 根据 `body[data-view=...]` 控制显示哪个板块。

**如果只是想为「提示词」增加「摄影技巧」「画风」等一级分类，不要改这里！** 应按[第 8 节](#8-给提示词新增独立一级菜单和二级图库)配置 `groups`。只有确实要新增**与「画廊」平级的全新主页面**时，才需要同时开发 HTML 页面节点、路由、可见性样式与数据加载逻辑；单独在主导航插入一个 `<a>` 不足以完成新页面。


### 14.2.1 新增顶部主导航页面（需要开发前端功能）

本节说的是在网站顶部主导航增加一个与「画廊」「作品」「视频」平级的新页面，不是提示词内部增加一级菜单，也不是在画廊上增加一个二级筛选按钮。

例如：准备新增顶部主导航「教程」，页面地址为 `#tutorial`，数据文件为 `gallery/tutorial.json`。

**需要修改的文件：**

| 文件 | 必须做的事情 |
| --- | --- |
| `index.html` | 在 `.site-main-nav` 中增加导航链接；新增 `id="pageTutorial"` 的页面容器；如需要横向分类，增加分类 `<nav>`；加载/引用需要的脚本 |
| `site-shell.js` | 在 `datasets` 中登记数据文件；在 `viewForHash()` 识别 `tutorial`；在 `sync()` 设置页面标题并触发加载；在 `load()` / `render()` 中增加数据读取、筛选和内容渲染；接入搜索与 R18 过滤 |
| `style.css` | 增加 `body[data-view="tutorial"] #pageTutorial` 显示规则；调整页面专属排版、卡片、手机端样式 |
| `gallery/tutorial.json` | 新页面实际读取的内容数据；只有在前端加载逻辑已经支持后，单独创建此文件才会生效 |
| `config/collection-menus.json` | 如果新页面也需要独立的二级筛选菜单，需要增加 `tutorial` 对应配置；当前加载逻辑只内置 `gallery`、`portfolio`、`video` 三个页面，新增第四个页面时必须同步扩展 `site-shell.js` |
| `manage.html` + `manage.js` + `manage.css` | **可选但推荐**：如果希望以后在后台直接编辑新页面内容，需要增加图库选择项、编辑字段、保存/导出路径和相应的表单布局；只改前台不会自动让后台认识新数据文件 |
| `sw.js` | 如果希望新数据文件在首次访问前就预缓存，加入 `PRECACHE`；更新缓存策略或静态资源版本时更新 `VERSION` |
| `i18n.js` | 如果新增页面要支持中/英文/日文界面，增加对应界面文字映射 |

**开发步骤：**

1. 在 `index.html` 的 `<nav class="site-main-nav">` 中加入类似链接：

   ~~~html
   <a href="#tutorial" data-view-link="tutorial">教程</a>
   ~~~

2. 在页面结构中加入对应容器，例如：

   ~~~html
   <section id="pageTutorial" class="collection-page" aria-label="教程">
     <div class="collection-heading"><span id="tutorialCount" class="collection-counter"></span></div>
     <nav id="tutorialFilters" class="collection-filters" data-horizontal-categories aria-label="教程分类"></nav>
     <div id="tutorialMasonry" class="masonry"></div>
     <div id="tutorialEmpty" class="collection-empty" hidden></div>
   </section>
   ~~~

3. 在 `site-shell.js` 中同步增加 `tutorial` 的数据状态、路由识别、页面标题、加载和渲染逻辑。不要只复制导航链接，否则 URL 虽然能变化，页面内容仍不会自动出现。
4. 在 `style.css` 中增加显示选择器：

   ~~~css
   body[data-view="tutorial"] #pageTutorial { display: block; }
   ~~~

5. 如果有二级分类，扩展 `site-shell.js` 中的菜单加载、R18 分类规则、`tutorialFilters` 生成逻辑；同时增加对应 JSON 数据文件。
6. 如果要在内容管理后台编辑教程内容，再扩展 `manage.js` 的 `menuPaths` / `filenames()` / `newItem()` / `valuesFor()` 等数据路径和字段映射，以及 `manage.html` 表单。只新增 `gallery/tutorial.json` 不会自动出现在后台的图库下拉框中。
7. 完成后检查电脑、手机、搜索、R18、分类切换、浏览器前进/后退、直接打开 `#tutorial` 和 GitHub Pages 子路径是否正常。

**横向分类菜单已经有通用交互：** 新页面的分类容器使用 `.collection-filters`、`.horizontal-category-nav` 或 `data-horizontal-categories` 其中一种即可。`site-shell.js` 会自动为这类容器增加左右箭头、鼠标拖动和触摸横向滚动；但它不会替新页面编写数据加载、筛选或路由功能。

### 14.2.2 新增提示词原生固定图库（不是自定义图库）

一般不推荐新增原生固定图库；优先使用[第 8 节的自定义提示词一级菜单和二级图库](#8-给提示词新增独立一级菜单和二级图库)。只有当你确实要把一个新图库做成与「姿势」「服装」「人像」同等的内置类型，并需要专属字段筛选、工作台类型识别或多视角联动时，才需要改动前端代码。

至少需要检查和同步这些位置：

- `index.html`：新增/修改提示词固定菜单中的 `<details data-library-menu>`、标题和 `data-tab` 按钮。
- `app.js`：更新 `TABS`、`TNAME`、`PFX`、`KT`、`TL`、`load()` 的数据文件映射；按需更新 `FDEF`（筛选维度）、`FLAB`（筛选名称）、`SUGG`（热门搜索建议）和 `val()`（筛选值的计算规则）。
- `manage.js`：更新 `builtins`，让管理后台能识别该图库文件；当前内置图库在后台只允许编辑已有条目，不允许通过后台新增或删除原始条目。
- `manage.html` / `manage.css`：只有后台需要增加专属字段、专属编辑控件或布局时才修改。
- `i18n.js`：增加新增菜单标题、筛选标签及相关按钮的多语言文字（如网站启用对应语言）。
- `sw.js`：如需首次访问前离线预缓存该 JSON，把文件加入 `PRECACHE`；并按需要更新缓存版本。

原生固定图库的 JSON 结构必须符合 `app.js` 对该类型的读取和筛选规则。不要直接复制 `content/gallery.json` 的格式去覆盖 `poses.json`、`depths.json` 等原始文件。

### 14.3 画廊/作品瀑布流列数

- `site-shell.js` 的 `render()` 和窗口 `resize` 处理根据宽度决定列数：当前宽区域最多 **6 列**，较窄屏幕自动减为 5/4/3/2 列。
- `style.css` 中搜索 `.masonry`、`.masonry-column`、`.masonry-card` 调整卡片间距、文字与图像表现。
- 对于不足以容纳 6 列的手机/平板，自动减少列数是正常的响应式行为。

### 14.4 长提示词弹窗与 TAG

- `index.html`：搜索 `id="collectionDialog"`，里面有中文提示词、英文提示词、TAG、复制提示词和查看原图控件。
- `site-shell.js`：`openCard()` 填充弹窗；`resetPromptPanel()`、`updatePromptOverflow()` 控制展开/折叠。
- `style.css`：`.collection-prompt-box` 默认最大高度约 `158px`；`.collection-prompt-box.expanded` 是展开后的内部滚动高度上限；`.collection-dialog-tags` 控制 TAG 排列。
- 提示词很长时系统自动检测溢出才显示「展开全文」；**不需要给 JSON 增加 `collapsed` 或其他特殊字段**。

### 14.5 全站横向分类菜单（包括以后新增的页面）

目前提示词页面的筛选行，以及画廊、作品、视频页面的二级分类，统一使用单行横向分类交互：点击左右箭头滚动、鼠标按住拖动、触摸屏左右滑动；没有溢出的分类行会自动隐藏箭头。

如果以后新增与画廊、作品、视频类似的分类页面，分类导航容器请使用下面任意一种标记：

- 推荐：`<nav class="collection-filters" aria-label="新页面分类"></nav>`
- 或：`<nav class="horizontal-category-nav" aria-label="新页面分类"></nav>`
- 或：`<nav data-horizontal-categories aria-label="新页面分类"></nav>`

分类按钮作为导航容器的直接子元素添加即可，**不需要手工写左右箭头、滚动轨道或拖动代码**。前台 `site-shell.js` 会自动识别这些容器，并为新加入的分类按钮应用统一交互；动态追加的按钮也会自动进入滚动区域。新页面仍需按正常方式实现自己的路由、分类数据和筛选逻辑，这个组件只负责分类菜单的展示与横向操作。

提示词页面的筛选行由 `app.js` 中的 `.frow` 组件生成，新增筛选维度时继续使用该组件结构即可。


### 14.7 管理后台和前台代码分别负责什么？

| 你要改的东西 | 修改文件 | 什么时候才需要改 |
| --- | --- | --- |
| 管理页面上增加一个输入框、按钮、标签页或编辑区域 | `manage.html` | 后台界面结构变化时 |
| 管理页面的颜色、间距、表格和移动端布局 | `manage.css` | 后台外观变化时 |
| 管理页面读取新 JSON、识别新图库、保存字段、复制/下载数据 | `manage.js` | 新增后台可编辑的数据类型或字段时 |
| 提示词图库的加载、筛选、卡片、复制提示词、收藏、工作台联动 | `app.js` | 修改提示词页面内部行为时 |
| 自定义提示词一级菜单和二级图库 | `config/prompt-menus.json` + `gallery/xxx.json` | 日常增加自定义提示词菜单时，不需要改代码 |
| 首页、顶部导航、页面 HTML 结构和弹窗结构 | `index.html` | 增加/删除页面结构或控件时 |
| 画廊、作品、视频页面路由、数据读取、瀑布流、播放器、详情弹窗、横向分类组件 | `site-shell.js` | 修改这些独立页面的行为时 |
| 全站前台颜色、字体、间距、响应式和横向分类样式 | `style.css` | 修改前台视觉效果时 |
| 多语言界面文字 | `i18n.js` | 新增或修改需要翻译的界面文字时 |
| 图片/提示词素材的辅助引用逻辑 | `references.js` | 修改参考图库辅助逻辑时 |
| 主题和主题偏好 | `theme.js` | 修改深浅色主题行为时 |
| 创作工作台 | `studio.js` | 修改生图/试穿工作台时 |
| 生成记录 | `history.js` | 修改生成记录行为时 |
| 扩展功能 | `extras.js` | 修改扩展交互时 |
| Service Worker 预缓存和缓存策略 | `sw.js` | 修改离线资源或缓存策略时 |
| 后台 ZIP 打包 | `zip.js` | 修改 ZIP 导出能力时 |

**普通内容维护不要直接改 `index.html`、`app.js` 或 `site-shell.js`。** 这些文件决定网站如何工作；图片、分类、提示词、标签和 R18 应优先保存在 JSON 中。

### 14.8 修改了 CSS/JS，但浏览器仍显示旧样式

`index.html` 通过 `style.css?v=...`、`site-shell.js?v=...`、`app.js?v=...` 这类带版本号的引用帮助浏览器更新缓存。修改代码行为时可以同步更新相应查询版本号；修改缓存策略时还可能需要调整 `sw.js` 的 `VERSION`。不要为了纯 JSON 录入而随意更改 JS 版本或 Service Worker。

## 15. GitHub Pages 发布与更新检查

### 15.1 GitHub Pages 应怎样设置？

进入仓库 [Settings → Pages](https://github.com/Gage0149/AI-CRE/settings/pages)，检查：

| 选项 | 设置 |
| --- | --- |
| `Source` | `Deploy from a branch` |
| `Branch` | `main` |
| `Folder` | `/(root)` |

本站直接部署静态文件，不需要设置构建命令或输出目录，也不需要另外部署管理后台。

### 15.2 检查是否真的发布成功

1. 在 GitHub 检查文件是否进入 `main` 的正确路径。
2. 查看 [Actions](https://github.com/Gage0149/AI-CRE/actions) 或 Pages 发布状态是否完成。
3. **先打开线上 JSON 验证**：
   - [画廊数据](https://gage0149.github.io/AI-CRE/content/gallery.json)
   - [作品数据](https://gage0149.github.io/AI-CRE/content/portfolio.json)
   - [提示词分类配置](https://gage0149.github.io/AI-CRE/config/prompt-menus.json)
   - [画廊/作品/视频二级菜单](https://gage0149.github.io/AI-CRE/config/collection-menus.json)
   - [视频数据](https://gage0149.github.io/AI-CRE/content/videos.json)
4. 如果线上 JSON 已更新，但前台没变化，用 `Ctrl + Shift + R` 强制刷新。
5. 仍不行时，检查网站的 Service Worker 缓存及开发者工具中的错误信息。

### 15.3 GitHub Pages 路径注意事项

网站真实路径带有项目名前缀：

```text
https://gage0149.github.io/AI-CRE/
```

不要把子图库当成域名根目录的 `/gallery/foo.json` 去手工构造浏览器地址；前端已有项目路径处理逻辑。配置文件的 `file` 使用 `/gallery/xxx.json` 是**本项目约定**，前端会转换到正确的项目路径。

## 16. 常见故障与解决方法

| 问题 | 可能原因 | 首先检查 |
| --- | --- | --- |
| 画廊提示「内容读取失败」 | JSON 语法错误，尤其长提示词包含裸换行 | 在线打开 `content/gallery.json`，检查 `\n`、逗号、双引号 |
| 上传后仍显示旧图片 | 旧 JSON/浏览器缓存，或改错文件 | GitHub 文件内容、线上 JSON、`Ctrl + Shift + R` |
| 新一级菜单不出现 | `groups` 只有菜单，没有关联的有效二级图库 | `categories[].group`、对应 JSON 文件 |
| 二级分类显示但加载失败 | `categories[].file` 路径写错，或忘记上传新 JSON | GitHub 的 `gallery/` 目录及文件名 |
| 画廊/作品/视频没有某个二级菜单 | 该名称尚未登记到 `config/collection-menus.json`、菜单名与 `subcategory` 不一致，或菜单被标记为成人向 | 打开「02 二级菜单管理」检查；添加 tags 不会创建菜单 |
| 图片不显示但文字正常 | 图床 403/404、签名失效、地址不是直链 | 无痕模式单独访问图片 URL，F12 Network → Img |
| 关闭 R18 后内容消失 | 该记录标记了 `adult:true` 或 `a:true` | 正确的 R18 字段及顶部开关 |
| 新增图片后 TAG 没显示 | `tags` 为空、不是数组或没提交修改 | `"tags": ["人像", "艺术"]` |
| 英文提示词区域没出现 | `prompt_en` 为空 | 检查是否填写英文提示词 |
| 弹窗提示词太长 | 旧代码或浏览器缓存 | 当前已支持「展开全文」；刷新检查新版本 |
| 管理页面编辑后网站没变 | 管理页面不会自动写入 GitHub | 「导出 ZIP → 解压 → 上传 JSON → Commit」 |
| 导出按钮不可用 | 没有待导出文件，或当前条目还没保存 | 顶部状态/「保存当前条目」 |
| 切换图库报 404 | 非自定义图库文件缺失，或路径不对 | 检查实际文件；新图库需在配置和 JSON 中配套存在 |
| 原始姿势数据加载异常 | 原文件结构被误改，或 `angles` / `items` 丢失 | 对比 GitHub 历史版本，恢复原结构 |
| 上传后出现多套相同目录 | 解压后上传错了文件夹层级 | 确保 `gallery/xxx.json` 而非 `gallery/gallery/xxx.json` |

### 检查图片失败的具体状态码

- **404**：图片路径不存在，或已从图床删除。
- **403**：图床拒绝访问，可能涉及权限、签名、访问策略或防盗链。
- **网络错误/超时**：可能是网络、域名、证书或地区可达性问题。
- **图片 URL 能打开但网页不显示**：检查浏览器控制台错误、HTTPS 混合内容、缓存及实际 JSON 是否引用正确 URL。

## 17. 备份、回退与安全注意事项

### 17.1 推荐备份策略

- 每次大批量修改前，先在 GitHub 查看当前文件，必要时下载原始 JSON 留底。
- 管理页面每次导出的 ZIP 建议按日期存档，例如 `2026-11-25-gallery-update.zip`。
- 批量替换图床时，保留一份旧 URL → 新 URL 的映射文件，方便检查遗漏。
- 长提示词优先用普通编辑框输入，降低 JSON 格式错误概率。

### 17.2 修改错误怎么恢复？

GitHub 会保存提交历史。打开对应 JSON 文件的历史记录，找到上一个正常版本，检查内容后重新提交恢复即可。避免为了修一个文件而回滚整个仓库，导致其他新提交丢失。

### 17.3 公开网站的安全和素材授权

- `manage.html` 是公开可打开的静态编辑器；**任何访客都可以在自己浏览器里编辑和导出数据，但网页本身没有直接修改 GitHub 的权限**。
- 不要将 GitHub Token、Cloudflare API Token、R2 Secret Key、私密密码写入 JSON、HTML 或前端 JS。
- R18 不是身份验证，不应存储真正需要保密的素材。
- 原 PoseWear 和第三方素材可能有不同来源与授权；迁移到自己的图床前，请核实使用及转载权限。
- 图片直链是否稳定依赖具体图床和服务策略，建议定期检查失效链接。

## 18. 每次发布前的检查清单

**制作内容：**

- [ ] 图片已真实上传至自己的 K-Vault / R2，HTTPS 直链可以独立打开。
- [ ] 视频已上传至可公开访问的存储空间，`video_url` 是视频文件直链而非分享网页，浏览器可以播放。
- [ ] 新图片 `id` 不重复；标题、`subcategory`、提示词和 TAG 都已填写。
- [ ] 画廊、作品、视频的新二级菜单已先在 `config/collection-menus.json` 登记；图片 tags 不会改变菜单。
- [ ] 需要成人向过滤的图片或视频已勾选 R18。
- [ ] 图片 / 视频的 `subcategory` 与已登记的菜单名称完全一致；没有二级分类时可以留空。
- [ ] 需要隐藏的 NSFW **菜单标题**已在「02 二级菜单管理」中单独标记；普通菜单保持公开。
- [ ] 新自定义一级/二级菜单已经关联正确的图库 JSON。
- [ ] 多视角图片的缩略图、预览图、原图地址完整且对应正确。

**导出并上传：**

- [ ] 管理页面的每个修改条目都已「保存当前条目」。
- [ ] 已复制完整 JSON 并粘贴至 GitHub 同名文件，或已下载 ZIP 作为备份。
- [ ] 如使用 ZIP，已经解压，不是直接上传压缩包。
- [ ] 所有 JSON 按原相对路径上传（特别注意根目录 vs `gallery/`）。
- [ ] 已在 GitHub `main` 分支提交变更。

**发布后检查：**

- [ ] GitHub Pages 部署完成；线上 JSON 内容确实是新版本。
- [ ] 首页、提示词、画廊、作品、视频能正常切换。
- [ ] 视频封面、播放器、分类筛选和提示词展示正常。
- [ ] 新分类/筛选按钮正常出现，图片可加载。
- [ ] 长提示词弹窗的中/英文折叠、TAG、复制提示词正常。
- [ ] R18 关闭/开启后内容显示符合预期。
- [ ] 电脑端及手机端布局没有明显溢出。


## 19. 所有操作对应的文件总表

这一章是日常维护时最值得收藏的「文件地图」。遇到任何新增、修改或删除需求，先在表格中找到操作，再打开对应文件。**绝大多数内容更新只改 JSON，不需要改 HTML、CSS 或 JavaScript。**

### 19.1 先分清：数据文件和程序文件

- **数据文件（JSON）**：保存图片地址、视频地址、标题、提示词、分类、TAG、R18 等实际内容。日常增加素材主要修改这一类文件。
- **程序文件（HTML / CSS / JS）**：决定菜单怎样显示、页面怎样切换、图片怎样排列、按钮怎样工作。只有需要增加页面功能或改变网站行为时才修改。
- **后台文件**：决定管理页面有哪些输入框、能编辑哪些 JSON、怎样校验和导出。前台能显示某字段，不代表后台已经有对应的输入框。

### 19.2 网站内容数据文件：每个文件负责什么？

| 文件路径 | 负责的内容 | 什么时候修改 |
| --- | --- | --- |
| `content/gallery.json` | 独立「画廊」页面的图片、标题、提示词、TAG、R18、参考图 | 新增/修改/删除画廊图片 |
| `content/portfolio.json` | 独立「作品」页面的作品图片和说明 | 新增/修改/删除自己的 AI 作品 |
| `content/videos.json` | 独立「视频」页面的视频文件直链、封面、标题、提示词和分类 | 新增/修改/删除视频 |
| `config/collection-menus.json` | 画廊、作品、视频各自的横向二级筛选菜单，以及每个菜单标题的 R18 规则 | 新增/修改/删除这三个页面的筛选按钮 |
| `config/prompt-menus.json` | 提示词页面自定义一级菜单、二级图库的名称、归属、文件路径和搜索建议 | 新增/调整提示词自定义菜单或图库 |
| `gallery/你的图库名.json` | 对应自定义提示词图库中的图片、提示词和 TAG | 新增/修改/删除自定义提示词图库中的素材 |
| `poses.json` | 原有固定提示词菜单「姿势 → 姿势」 | 修改原有姿势记录；不建议直接新增/删除 |
| `depths.json` | 原有固定提示词菜单「姿势 → 深度姿势」 | 修改原有深度姿势记录；保留原文件外层结构 |
| `costumes.json` | 原有固定提示词菜单「服装 → 服装」 | 修改原有服装记录；不建议直接新增/删除 |
| `anime.json` | 原有固定提示词菜单「服装 → 动画服装」 | 修改原有动画服装记录 |
| `dynasties.json` | 原有固定提示词菜单「服装 → 历代服饰」 | 修改原有历代服饰记录 |
| `portraits.json` | 原有固定提示词菜单「人物造型 → 人像」 | 修改原有人像记录 |
| `expressions.json` | 原有固定提示词菜单「人物造型 → 表情」 | 修改原有表情记录 |
| `hair.json` | 原有固定提示词菜单「人物造型 → 发型」 | 修改原有发型记录 |
| `scenes.json` | 原有固定提示词菜单「环境与物件 → 场景」 | 修改原有场景记录 |
| `lights.json` | 原有固定提示词菜单「环境与物件 → 光影」 | 修改原有光影记录 |
| `props.json` | 原有固定提示词菜单「环境与物件 → 道具」 | 修改原有道具记录 |
| 根目录 `furniture.json` | 原有固定提示词菜单「环境与物件 → 家具」 | 修改原有家具记录 |

**特别注意两个同名文件：**

- 根目录的 `furniture.json`：原有固定「家具」图库。
- `gallery/furniture.json`：自定义「家具参考·示例」图库。

它们是两份完全不同的数据，不能互相覆盖。所有路径和文件名都区分目录及大小写。

### 19.3 前台程序文件：修改网站功能时看这里

| 文件 | 实际负责什么 | 哪些需求会涉及 |
| --- | --- | --- |
| `index.html` | 首页 HTML、顶部导航、提示词固定菜单、画廊/作品/视频页面容器、详情弹窗结构、脚本和样式引用 | 增加顶部导航页面、修改页面结构、增加弹窗字段或控件 |
| `style.css` | 前台所有视觉样式：字体、颜色、间距、瀑布流、响应式布局、横向分类菜单、弹窗 | 改配色、卡片大小、列数、手机布局、横向菜单样式 |
| `app.js` | 提示词区域的原有图库和自定义图库加载、筛选、搜索、收藏、复制、R18 过滤 | 改提示词页面的筛选规则、原生图库类型或提示词区域行为 |
| `site-shell.js` | 首页/画廊/作品/视频路由、数据读取、瀑布流、视频播放器、详情弹窗、画廊类页面筛选，以及通用横向分类交互 | 新增与画廊同级的页面、修改画廊/作品/视频功能或详情弹窗 |
| `i18n.js` | 网站界面中文、英文、日文的文字映射 | 新增界面文字并希望它能正确切换语言 |
| `references.js` | 提示词素材的参考图引用、参考信息整理 | 修改参考图库的引用或复制辅助逻辑 |
| `theme.js` | 浅色/深色/跟随系统主题及主题偏好 | 修改主题切换行为 |
| `studio.js` | 创作/试穿工作台、模型调用与工作台交互 | 修改工作台功能 |
| `image-providers.js` | 工作台使用的图像服务商、请求协议和模型配置 | 新增或调整生图服务商适配 |
| `history.js` | 生成记录的展示、读取和操作 | 修改生成记录功能 |
| `extras.js` | 收藏、批量选择、批量下载等扩展交互 | 修改收藏或批量工具 |
| `sw.js` | Service Worker 的缓存策略和预缓存文件清单 | 新增离线预缓存资源或调整缓存策略 |

**不要因为新增一张图片就去修改 `site-shell.js` 或 `app.js`。** 页面程序已经支持的字段，应通过对应 JSON 数据维护。

### 19.4 后台管理文件：什么时候需要改管理页面？

| 文件 | 负责内容 | 需要修改的情况 |
| --- | --- | --- |
| `manage.html` | 后台五个管理标签、表单输入框、按钮、数据列表和导出界面结构 | 想在后台增加一个新的输入框、按钮、标签页或独立管理区 |
| `manage.css` | 后台管理界面的颜色、布局、表单、表格、手机端样式 | 只改变后台页面外观 |
| `manage.js` | 后台读取哪些 JSON、图库下拉框、字段与表单映射、保存校验、删除、图床迁移、JSON 复制和 ZIP 导出 | 增加后台可编辑的数据类型、新字段或新的数据文件 |
| `zip.js` | 把本次修改的多个 JSON 文件打包成 ZIP | 修改 ZIP 导出行为 |

目前后台已识别三种独立内容文件：`content/gallery.json`、`content/portfolio.json`、`content/videos.json`；自定义提示词图库则从 `config/prompt-menus.json` 的 `categories` 自动读取文件路径；原有 12 个固定图库在 `manage.js` 的 `builtins` 列表中登记。

后台表单已经支持常见字段：素材 ID、标题、分类、R18、中文/英文提示词、介绍、TAG、图片地址、视频地址，以及画廊/作品参考图。原有固定图库还可能包含特殊字段和多视角数据，可使用「高级：直接编辑该条目的 JSON」处理；修改前务必保留原结构。

### 19.5 其他资源文件：不要把它们当成内容 JSON

| 文件 | 用途 | 修改时机 |
| --- | --- | --- |
| `favicon.svg` | 浏览器标签页小图标 | 更换网站小图标 |
| `apple-touch-icon.png` | iPhone/iPad 添加到主屏幕时使用的图标 | 更换苹果设备图标 |
| `icon-192.png`、`icon-512.png`、`icon-maskable-512.png` | PWA 安装图标 | 更换可安装网站的图标 |
| `manifest.webmanifest` | PWA 名称、图标和安装显示方式 | 修改网站安装信息 |
| `og.png` | 分享链接时使用的社交预览图（实际引用也要检查 `index.html` 的 Open Graph 标签） | 更换社交分享封面 |
| `_headers` | Cloudflare Pages 等支持该文件的平台的响应头规则 | 需要调整对应平台的缓存/安全响应头时；GitHub Pages 不会按 Cloudflare Pages 的方式执行它 |
| `README.md` | 本教程和仓库首页说明 | 网站维护流程、目录或功能说明发生变化时 |
| `MANAGE_GUIDE.md` | 后台管理的详细操作说明 | 后台操作步骤发生变化时 |
| `CONTENT_GUIDE.md` | 补充内容维护说明 | 相关内容维护规则变化时 |

### 19.6 一项需求到底要改哪些文件？（最常用对照表）

| 你的目标 | 必须修改的数据文件 | 可能涉及的程序文件 | 是否需要写代码 |
| --- | --- | --- | --- |
| 画廊新增一张图片 | `content/gallery.json` | 无 | 否 |
| 画廊新增一个分类按钮 | `config/collection-menus.json` | 无 | 否 |
| 画廊图片归入新分类 | `content/gallery.json` 中该图片的 `subcategory`，并确保菜单已登记 | 无 | 否 |
| 作品新增一张图片 | `content/portfolio.json` | 无 | 否 |
| 作品新增一个分类按钮 | `config/collection-menus.json` | 无 | 否 |
| 视频新增一条内容 | `content/videos.json` | 无 | 否 |
| 视频新增一个分类按钮 | `config/collection-menus.json` | 无 | 否 |
| 给画廊/作品增加参考图 | 对应记录的 `reference_images` | 当前前台已支持，无需改代码 | 否 |
| 修改图片标题、提示词、介绍、TAG | 对应图片/视频 JSON | 无 | 否 |
| 单独控制某张图片/视频是否 R18 | 对应内容记录的 `adult`；原有 12 个提示词图库使用 `a` | 无 | 否 |
| 单独控制某个画廊/作品/视频分类标题是否 R18 | `config/collection-menus.json` 中对应分类的 `adult` | 无 | 否 |
| 提示词新增自定义一级菜单 | `config/prompt-menus.json` 的 `groups` | 无 | 否 |
| 提示词新增自定义二级图库 | `config/prompt-menus.json` 的 `categories` + 新建 `gallery/xxx.json` | 无 | 否 |
| 自定义提示词图库增加一张图片 | 对应的 `gallery/xxx.json` | 无 | 否 |
| 修改原有姿势/服装/人像等提示词记录 | 对应根目录 JSON | 通常无 | 否（仅修改已有记录） |
| 在原有固定提示词菜单中增加一种全新图库类型 | 对应新数据 JSON | `index.html`、`app.js`、`manage.js`，按需加 `manage.html`、`i18n.js`、`sw.js` | 是 |
| 修改首页背景、标题或首页按钮 | 背景图 URL/文字位于 `index.html` | `index.html`、`style.css` | 少量 HTML/CSS 修改 |
| 修改顶部导航文字或顺序 | `index.html` | 如果新增全新页面，还需要 `site-shell.js`、`style.css` 等 | 仅改文字/顺序时少量；新增页面时需要 |
| 新增与画廊平级的顶部主导航页面 | 新页面数据 JSON（若需要数据） | `index.html`、`site-shell.js`、`style.css`；后台编辑时还需 `manage.html`、`manage.js`、`manage.css` | 是 |
| 修改提示词区域筛选维度 | 原图库/自定义图库数据字段 | `app.js`（主要检查 `FDEF`、`FLAB`、`SUGG`、`val()`） | 是 |
| 修改画廊/作品/视频卡片、弹窗或筛选逻辑 | 对应 JSON 数据不变时无需改数据 | `site-shell.js`、`index.html`、`style.css` | 是 |
| 修改后台增加一个表单字段 | JSON 新字段（若要保存） | `manage.html`、`manage.js`，必要时 `manage.css` | 是 |
| 修改全站中英文/日文界面文案 | 通常不改内容 JSON | `i18n.js`，必要时 `index.html` | 是 |
| 更换图床域名 | 对应图库中的图片 URL 字段 | 通常使用后台「04 图床迁移」，不必改程序 | 否 |
| 修改缓存或新增离线资源 | 取决于资源本身 | `sw.js`，并按需更新 HTML 中的资源版本 | 是 |

### 19.7 三种「菜单」绝对不能混淆

| 你看到的菜单 | 例子 | 正确配置位置 |
| --- | --- | --- |
| 顶部主导航 | 首页、提示词、画廊、作品、视频 | `index.html`；新增完整页面还需 `site-shell.js`、`style.css` |
| 提示词内部一级菜单和二级图库 | 摄影技巧 → 摄影构图 | `config/prompt-menus.json` + 对应图库 JSON |
| 画廊/作品/视频页面的横向分类按钮 | 全部、艺术、人像、电影感 | `config/collection-menus.json` + 内容的 `subcategory` |

补充：提示词原有图库里的「分类、颜色、角度、系列」等筛选项，是 `app.js` 按数据字段自动计算的筛选维度，不是上面三种独立菜单。

### 19.8 修改代码后，哪些版本号要更新？

1. 修改前台 `style.css`、`app.js` 或 `site-shell.js` 后，检查 `index.html` 中对应资源引用的 `?v=...`，把版本标记改成一个新的值，避免浏览器继续使用旧文件。
2. 修改后台 `manage.css` 或 `manage.js` 后，检查 `manage.html` 中对应引用的 `?v=...`，同样更新版本标记。
3. 修改 `sw.js` 的预缓存清单或缓存策略时，更新文件顶部的 `VERSION`。**不是每次修改 JSON 都要改 Service Worker 版本。**
4. 只改图片、视频、提示词或分类 JSON 时，一般不需要改任何 HTML/JS/CSS 版本号；提交对应 JSON 即可。

---

## 20. 新手从零到上线的完整流程

本节按「先准备素材 → 后台编辑 → 发布 JSON → 网站验证」来操作。只要遵循这个顺序，就不需要每次重新制作网页。

### 20.1 开始之前：先准备这几样东西

1. 能登录你的 GitHub 账号，并且有权修改 `Gage0149/AI-CRE` 仓库。
2. 确认仓库使用 `main` 分支；GitHub Pages 当前发布目录是仓库根目录 `/(root)`。
3. 图片已经上传到 K-Vault / Cloudflare R2 等图床，视频已经上传到可公开访问的存储空间。
4. 每个素材都准备好：标题、分类、中文提示词、英文提示词（可选）、介绍（可选）、TAG（可选）、R18 状态。
5. 如果要增加筛选菜单，先想好菜单名称；**菜单名称和内容记录里的 `subcategory` 必须完全一致**。
6. 大批量修改前，先下载或复制一份当前 JSON 作为备份。

### 20.2 从后台新增一张画廊图片（最常见）

1. 打开[内容管理页面](https://gage0149.github.io/AI-CRE/manage.html)。
2. 点击顶部快捷入口「新增画廊图片」，或者进入「03 图片、视频与提示词」。
3. 在「选择图库」中选择「画廊」；点击「+ 新增图片」。
4. 填写素材 ID。新建时系统会生成一个 `new-时间戳` 风格的 ID；确认它没有与现有记录重复。
5. 填写图片标题。
6. 如果已经配置了二级分类，从「二级分类」下拉框中选择；没有分类可以保持「不设置二级分类」，图片仍会显示在「全部」中。
7. 勾选或取消「R18 成人向」。
8. 填写中文提示词、英文提示词、图片介绍和标签。标签用英文逗号或中文逗号分隔，例如：`人像, 胶片, 夜景`。
9. 在「图片地址」中填写主图直链。画廊/作品当前主要使用 `image`，若没有 `image` 才会回退到 `thumbnail`。
10. 如果有参考图，在「参考图地址（每行一个）」中一行填写一张参考图直链。
11. 检查右侧/下方图片预览是否正确，点击「保存当前条目」。
12. 点击「复制整个图库 JSON」，或进入「05 导出与部署」选择 `content/gallery.json` 并点击「复制此文件完整 JSON」。
13. 打开 GitHub 的 [content/gallery.json](https://github.com/Gage0149/AI-CRE/blob/main/content/gallery.json)，点击铅笔图标编辑。
14. 在编辑器中全选旧内容，粘贴刚复制的完整 JSON，点击右上方「Commit changes」。
15. 等待提交和 Pages 发布完成，打开正式网站的画廊页面验证图片、标题、分类、提示词和弹窗。

### 20.3 给画廊增加一个新分类，并把图片放进去

这一步需要修改两个数据文件，不需要修改前台程序：

**第一步：登记分类菜单。**

1. 打开后台 →「02 二级菜单管理」。
2. 「选择页面」选择「画廊」。
3. 点击「+ 新建」，填写分类名称，例如「东方美学」。
4. 如果分类按钮本身也属于成人向内容，勾选「仅在开启 R18 时显示这个分类按钮」；否则保持不勾选。
5. 点击「保存分类规则」。

**第二步：给图片指定分类。**

1. 进入「03 图片、视频与提示词」→ 选择「画廊」。
2. 新增图片或编辑已有图片。
3. 在「二级分类」下拉框中选择刚创建的「东方美学」。
4. 保存图片条目。

**第三步：发布两个文件。**

- `config/collection-menus.json`：保存分类菜单。
- `content/gallery.json`：保存图片记录及 `subcategory: "东方美学"`。

只发布菜单文件，按钮会出现，但可能没有图片；只发布图片文件，图片可以在「全部」中出现，但没有已登记的分类按钮。两个文件都要发布才能完成整个分类流程。

### 20.4 新增提示词一级菜单和二级图库

例如新增「摄影技巧 → 摄影构图」：

1. 后台 →「01 提示词分类」。
2. 在「新增一级菜单」中填写菜单名称「摄影技巧」。
3. 英文 ID 填写 `photography`（只能使用小写英文、数字和连字符，且不能重复）。
4. 点击「保存一级菜单」。
5. 在右侧「二级图库」中点击「+ 新建」。
6. 名称填写「摄影构图」，英文 ID 填写 `composition`。
7. 「所属一级菜单」选择「摄影技巧」。
8. 文件位置填写 `/gallery/composition.json`。
9. 搜索建议可填写 `三分法, 对称构图, 居中构图`。
10. 点击「保存二级图库」。
11. 到「03 图片、视频与提示词」的图库选择框中选择「自定义 · 摄影构图」，点击「新增图片」并逐条保存。
12. 到「05 导出与部署」检查待发布文件。至少应包含 `config/prompt-menus.json` 和 `gallery/composition.json`。
13. 复制完整 JSON 并提交到 GitHub 对应路径。新文件 `composition.json` 必须位于 `gallery/` 文件夹内。
14. 刷新提示词页面，打开「摄影技巧」菜单，确认「摄影构图」和内容都正常。

### 20.5 新增一条视频

1. 先把视频上传到可公开访问的存储空间，复制真实视频文件直链；不要使用网盘分享网页。
2. 把封面图片上传到图床，复制 HTTPS 图片直链。
3. 打开后台，点击「新增视频」。
4. 填写视频 ID、标题、视频分类、R18、视频文件直链、封面、介绍、中文/英文提示词和标签。
5. 如需新的视频分类，先在「02 二级菜单管理」选择「视频」并创建分类，再回到视频编辑器选择它。
6. 点击「保存当前条目」。
7. 复制 `content/videos.json` 完整 JSON 并提交到 GitHub。
8. 如果新建了视频分类，还要同时发布 `config/collection-menus.json`。
9. 在新标签页打开视频直链测试是否可播放，再打开网站「视频」页面验证封面、播放和筛选。

### 20.6 修改原有提示词图库中的一张图片

原有姿势、服装、人像、场景等 12 个图库使用旧版字段结构，不能把它们当成 `content/gallery.json` 来编辑。

1. 打开后台 →「03 图片、视频与提示词」。
2. 在「选择图库」选择对应的「原图库 · 姿势」「原图库 · 服装」等。
3. 使用左侧搜索框输入编号或标题，找到需要修改的记录。
4. 修改现有记录的图片地址、提示词或 R18。
5. 如果记录含有多视角，分别检查每个视角的缩略图、预览图、高清图和原图地址。
6. 点击「保存当前条目」。
7. 导出对应的根目录 JSON，例如 `poses.json`，提交到仓库根目录，而不是 `gallery/`。
8. 不要在管理页面中尝试给原始固定图库新增或删除条目；如果需要新增一组可自由维护的图库，优先使用第 8 节的自定义图库方案。

### 20.7 删除或重命名分类、图片时会发生什么？

- **删除画廊/作品/视频分类菜单**：只会从 `config/collection-menus.json` 移除菜单规则，不会自动删除已有图片或视频。原记录仍可在「全部」中看到，但不会再有对应筛选按钮。
- **删除图片/视频记录**：在后台选中记录，点击「删除条目」，再导出并发布对应 JSON 后才会真正从网站数据中移除。
- **重命名画廊/作品/视频分类**：除了修改 `config/collection-menus.json` 中的名称，还要把对应内容记录的 `subcategory` 全部改成完全相同的新名称；否则旧记录不会进入新分类。
- **重命名提示词自定义一级菜单**：修改 `config/prompt-menus.json` 中对应 group 的 `name` 即可，通常不要改 `id`。
- **重命名提示词自定义二级图库**：修改对应 category 的 `name` 即可；不要随意改 `id` 和 `file` 路径。
- **从提示词菜单移除自定义图库**：移除 `config/prompt-menus.json` 中的 category 配置不会自动删除 JSON 文件；如果确定不再需要，先备份，再单独删除不再引用的数据文件。
- **删除提示词一级菜单**：管理页面会把它下面的二级图库移回默认「环境与物件」，不会删除图库数据。

### 20.8 直接在 GitHub 网页端修改文件的操作步骤

如果你不想通过后台，也可以直接在 GitHub 编辑 JSON：

1. 打开仓库：[Gage0149/AI-CRE](https://github.com/Gage0149/AI-CRE)。
2. 确认当前分支为 `main`。
3. 根据本教程的文件对照表，进入正确目录。例如画廊图片打开 `content/gallery.json`；姿势数据打开根目录 `poses.json`。
4. 点击文件右上方铅笔图标（Edit this file）。
5. **先确认自己要修改的是正确文件**，尤其不要把根目录 `furniture.json` 和 `gallery/furniture.json` 搞混。
6. 如果只是追加一条记录，在原有数组最后一个对象后面补英文逗号，再追加新对象；不要删除原有数组。
7. 如果从后台复制的是完整 JSON 文件内容，则在 GitHub 编辑器中全选旧内容，再粘贴完整文件；不要只粘贴单条对象来覆盖整个文件。
8. 检查 JSON 的括号、引号和逗号；提示词中的换行应写成 `\n`，不能在 JSON 字符串中直接按回车。
9. 点击「Commit changes」，填写本次修改说明，再提交到 `main`。
10. 等待 Pages 发布，在线打开对应 JSON 检查内容是否已经更新。

**创建新 JSON 文件：**

1. 在仓库中进入 `gallery/` 文件夹。
2. 点击「Add file」→「Create new file」。
3. 文件名填写准确，例如 `composition.json`。
4. 粘贴完整 JSON 数组（至少使用 `[]` 作为空数组，之后再添加对象）。
5. 点击「Commit changes」。
6. 确认它与 `config/prompt-menus.json` 中 `file` 字段指向的路径完全一致。

**使用 ZIP 上传：**

1. 在后台「05 导出与部署」点击「下载本次修改 ZIP」。
2. 在电脑上解压 ZIP。
3. 保留解压后的目录结构；例如 `content/gallery.json` 就上传到仓库的 `gallery/` 目录。
4. 对同名文件执行覆盖/编辑，不要把 ZIP 压缩包本身上传到仓库。
5. 所有文件提交后再检查网站。

### 20.9 发布后必须验证什么？

| 检查项目 | 验证方式 |
| --- | --- |
| JSON 文件是否发布 | 在浏览器直接打开对应的线上 JSON URL，检查是否看到新内容 |
| 菜单是否出现 | 进入对应页面，确认新菜单标题和排序 |
| 图片是否能显示 | 在新标签页直接打开图片 URL；回到网页检查缩略图和弹窗 |
| 视频是否能播放 | 直接打开视频文件 URL，再检查网页播放器 |
| 分类是否正确 | 点击「全部」和新分类，确认内容归属 |
| TAG 是否正确 | 打开详情弹窗检查标签；记住 TAG 不会创建菜单 |
| R18 是否正确 | 分别关闭和开启顶部 R18 开关检查菜单标题与素材显示 |
| 手机端是否正常 | 使用窄屏检查横向分类、箭头和瀑布流 |
| 提示词是否正确 | 展开中英文提示词，复制后确认只复制提示词文字 |

线上数据地址可直接从以下入口打开：

- [画廊 JSON](https://gage0149.github.io/AI-CRE/content/gallery.json)
- [作品 JSON](https://gage0149.github.io/AI-CRE/content/portfolio.json)
- [视频 JSON](https://gage0149.github.io/AI-CRE/content/videos.json)
- [提示词菜单配置](https://gage0149.github.io/AI-CRE/config/prompt-menus.json)
- [画廊/作品/视频二级菜单配置](https://gage0149.github.io/AI-CRE/config/collection-menus.json)

### 20.10 遇到问题时，先按这个顺序排查

1. **先看文件路径**：是不是修改了正确的 JSON？根目录文件和 `gallery/` 内的文件不能混淆。
2. **再看提交状态**：GitHub 是否真的提交到了 `main`？Pages 是否部署完成？
3. **再看线上 JSON**：浏览器直接打开线上 JSON，确认它是不是新内容。
4. **再看媒体直链**：无痕窗口打开图片/视频 URL，确认不需要登录且没有过期。
5. **再看分类关系**：菜单名称是否登记，`subcategory` 是否与菜单名称完全一致？
6. **再看 R18**：菜单标题的 R18 与单条图片/视频的 R18 是否分别设置正确？
7. **最后清缓存**：按 `Ctrl + Shift + R` 强制刷新；若仍旧，检查 Service Worker 和浏览器控制台。

如果线上 JSON 已经是新版本，但页面仍没有变化，不要立刻重复上传同一文件；先检查浏览器缓存、页面路由和控制台报错。

---

### 最后记住一句话

**图床保存图片；JSON 保存图片链接、分类与提示词；管理页面生成修改；GitHub 保存和发布修改；GitHub Pages 展示最终网站。**

日常维护请从[**内容管理页面**](https://gage0149.github.io/AI-CRE/manage.html)开始。只有当你准备改变页面结构、导航交互或布局样式时，才需要修改 `index.html`、`site-shell.js`、`app.js`、`style.css` 等前台代码。


## AI-CRE 当前数据结构

- 首页 `#home`；提示词 `#pose` 等；画廊 `#gallery` → `content/gallery.json`；作品 `#portfolio` → `content/portfolio.json`（旧 #works / #work 链接仍兼容）；视频 `#video` → `content/videos.json`。
- 提示词菜单只写 `config/prompt-menus.json`（groups/categories），画廊、作品、视频二级菜单只写 `config/collection-menus.json`（gallery/portfolio/video）。自定义提示词图库仍放 gallery/。原始图库 ID 继续兼容历史收藏。
- 后台 02：保存菜单后点「发布此菜单配置」，复制**完整** JSON，打开新仓库的目标文件，全选替换并提交。重命名分类时同时发布受影响的内容文件。03 新增图片可选择自动归组、独立展示或手动专题 ID；打开多图选项，输入附加图片直链（每行一张），展示图为第一张。附加图共享当前条目的提示词与介绍；若需不同提示词，请分别新增条目并设同一手动专题 ID。旧内容继续自动归组。静态管理页面不会自动写入 GitHub。
