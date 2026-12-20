# 绘影 · 提示词生成器

将提供的 Prompt Forge 单文件页面拆分为本地 HTML、CSS、数据与功能脚本。由首页 `#tags` 路由按需加载，共享主站二级菜单与顶部搜索。也可直接访问 `prompt-generator/index.html`。嵌入时跟随绘影主站的浅色 / 深色主题。

- `base.css`：原始布局与弹窗样式；`studio.css`：绘影视觉主题及响应式布局。
- `tags-*.js`、`characters.js`、`presets.js`、`dictionary.js`、`danbooru-hot.js`：提供文件中的本地词库、角色、预设、翻译字典与 Danbooru 热门标签索引。
- `generator.js`、`ai.js`、`modal-scroll.js`：交互与可选工具。
- 原站 `content/tags.json` 保留，普通英文词条会加载到生成器的绘影精选类别。重复标签由原生成器去重；图库原有图片、说明及收藏数据不迁移到新工作区。
- 自动联网翻译默认关闭；打开生成工具后才尝试连接用户配置的 ComfyUI 服务。AI 选词、在线翻译和生图依赖服务可用性、本地设置与浏览器网络权限。API 密钥通过原生成器逻辑存于本机浏览器，勿提交真实密钥。
- 成人分类开关遵循主站已有成人内容许可。原始词库中其他数据不保证经过内容分级。
- 原始文件未标明作者或许可。本目录保留其功能与数据结构；公开部署前请确认原作者、词库及相关资源的再分发授权。

本地运行：在仓库根目录执行 `python -m http.server 8000`，访问 `http://localhost:8000/#tags`。

## 生成器子页面

- `#tags` 标签组合、`#tags/ai` AI 选词、`#tags/random` 随机组合、`#tags/characters` 角色库、`#tags/presets` 预设、`#tags/custom` 新增、`#tags/settings` 设置。各页面共用已选标签与本机数据。
- 主站顶部搜索直接过滤标签、角色或预设；在其余表单页面搜索时跳转标签组合。原翻译、逆向识别、图片反推、图片库、存档与生图入口已从界面移除。底层旧数据与必要的兼容代码仍保留。
