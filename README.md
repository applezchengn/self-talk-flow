<p align="center">
  <a href="https://applezchengn.github.io/self-talk-flow/"><img src=".github/media/cover.svg" width="100%" alt="回响 · Talk Flow | Find your voice, one conversation at a time."></a>
</p>

<p align="center"><strong>做过的项目，怎么讲清楚自己到底贡献了什么？</strong></p>
<p align="center">把一次经历聊透，对照上次的回答，再把有依据的细节写进简历。</p>
<p align="center"><b><a href="https://applezchengn.github.io/self-talk-flow/">立即体验 ↗</a></b>　·　<a href="README.en.md">English</a>　·　<a href="#本地运行">本地运行</a>　·　<a href="https://github.com/applezchengn/self-talk-flow/issues">反馈建议</a>　·　<a href="LICENSE">MIT</a></p>

**回响**是一款开源的个人表达练习工具。你可以从一段项目经历开始，也可以聊一个没想透的观点。它会保留你当时的原话，下次再聊时，你能看出哪些地方想得更清楚了。

**第一次来？** [打开回响](https://applezchengn.github.io/self-talk-flow/)，选择「暂时没有简历」，点选几个标签，生成自述地图。选一个话题，试着用三句话讲清楚它。全程无需注册，也可以不填 API Key。

## 30 秒看一次练习

[![免密钥演示，依次展示选择标签、自述地图、项目对话、复盘、记忆档案和简历工作室](.github/media/demo.gif)](https://applezchengn.github.io/self-talk-flow/)

演示采用虚构资料和内置引导。想停下来细看，可以打开 [首次引导](.github/media/intro.jpg) · [自述地图](.github/media/home.jpg) · [项目对话](.github/media/chat.jpg) · [记忆档案](.github/media/archive.jpg)。

## 从一句模糊的自我介绍开始

> **第一次说**　“我负责设计换书登记表。大家都说填起来很麻烦，我就把它改短了。”
>
> **值得追问**　谁填过？你看到他们卡在哪一步？改完后，怎么知道真的更好用？
>
> **再说一次**　“我请了五位同学试填，有三个人卡在 ISBN。我把它改成选填，保留书名和作者。还没做第二轮测试。”

现在你有了一条可以核对的简历素材，也知道下一步要验证什么。第二轮测试完成前，先别写“显著提升了填写效率”。

| 想练什么 | 回响能帮你做什么 |
| --- | --- |
| 认识自己 | 从知识与技能、经历与项目、兴趣探索、自我与表达四个方面整理线索。你可以删掉不合适的标签。 |
| 把观点讲清楚 | 双击话题或点「开始一次打磨」，从例子、依据和反例展开。可以暂存，随时结束。 |
| 看见变化 | 重聊同一话题，回看两次回答。观点可以确认、编辑或删除，原对话和旧版本单独保留。 |
| 准备面试和简历 | 选定岗位，结合已确认的事实生成草稿。对照原稿、核实来源，保留不同版本。 |

## 选择适合你的模式

| | 免密钥引导 | 连接自己的模型 |
| --- | --- | --- |
| 画像 | 按选择整理自述 | 结合简历与自述提出观察，等你核对 |
| 对话与复盘 | 内置问题、自检提示、原话对照 | 根据回答追问，引用前后原话分析变化 |
| 简历 | 导入、编辑、保存版本 | 另可生成面向目标岗位的优化草稿 |
| 费用 | 不调用模型 | 由服务商或本地运行环境决定 |

在「连接你的 AI」中可选择 DeepSeek、OpenAI、通义千问、Kimi、硅基流动或 Ollama。在线版需要模型服务允许浏览器直连。遇到跨域限制时，可用下方的本地服务。DeepSeek 深度思考可选。

### 你的资料去了哪里？

- **浏览器本机**保存对话、画像和简历，档案未加密，不在设备间自动同步。更换浏览器或清理数据前，先到「偏好与数据」导出备份。
- **连接模型后**，使用 AI 功能会将相关资料和对话片段发送到你选择的模型服务。建议先隐去姓名、联系方式和其他敏感信息。
- **密钥单独保存**，不随档案导出。只在信任的设备上记住连接。请勿在公开 Issue 中粘贴密钥、简历或备份。

[查看文件格式、隐私边界和模型设置](docs/guide.zh-CN.md)

## 本地运行

需要 Node.js 22 或更新版本，无需安装额外 npm 包。

```sh
git clone https://github.com/applezchengn/self-talk-flow.git
cd self-talk-flow
npm run dev
```

打开 [localhost:4173](http://localhost:4173)。只想用独立网页，也可以下载 [docs/index.html](https://github.com/applezchengn/self-talk-flow/raw/refs/heads/main/docs/index.html) 后用浏览器打开。

修改源码后依次运行 `npm run check`、`npm test` 和 `npm run build`。发布 GitHub Pages 时一起提交更新后的 `docs/index.html`。详见 [部署与代码结构](docs/guide.zh-CN.md#部署与开源) 和 [验证记录](docs/verification.md)。

## 接下来想做什么

欢迎在 [Issues](https://github.com/applezchengn/self-talk-flow/issues) 讨论这些候选方向，或提出你更需要的功能。

- [ ] 按面试、答辩、日常交流切换追问风格
- [ ] 用一条时间线回看同一观点的变化
- [ ] 英文界面与双语表达练习

如果回响帮你想清了一件事，欢迎点击仓库右上角的 **☆ Star** 收藏。也欢迎阅读 [贡献指南](CONTRIBUTING.md)，提交一个你希望被追问的问题。

[MIT 许可证](LICENSE) · [项目调研](docs/research.md) · [更新记录](docs/guide.zh-CN.md#更新记录)

