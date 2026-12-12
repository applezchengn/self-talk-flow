<p align="center">
  <a href="https://applezchengn.github.io/self-talk-flow/"><img src=".github/media/cover.svg" width="100%" alt="Talk Flow · 回响 | Find your voice, one conversation at a time."></a>
</p>

<p align="center"><strong>When an interviewer asks what you actually did, where do you start?</strong></p>
<p align="center"><a href="https://applezchengn.github.io/self-talk-flow/"><strong>Try Talk Flow ↗</strong></a> · <a href="README.md">简体中文</a> · <a href="#run-locally">Run locally</a> · <a href="CONTRIBUTING.md">Contribute</a> · <a href="LICENSE">MIT</a></p>

Talk Flow is an open-source, local-first app for practicing how you explain your work. Start with a project, a skill or an idea. Revisit your original words, see what changed, and turn verified details into résumé bullets.

**The interface is currently in Chinese.** To try it without an API key or résumé, select **暂时没有简历** (skip résumé), pick some topics, and choose **生成我的自述地图** (create my map). Choose a topic and start a session with **开始一次打磨**.

## A 30-second walkthrough

[![Guided demo showing onboarding, topic selection, a practice session, review, memories and résumé drafts](.github/media/demo.gif)](https://applezchengn.github.io/self-talk-flow/)

The demo uses fictional records and built-in prompts. Still images are available for [onboarding](.github/media/intro.jpg), the [topic map](.github/media/home.jpg), [practice](.github/media/chat.jpg) and [memories](.github/media/archive.jpg).

## One answer, two drafts

> **First attempt** — “I made the book exchange form easier to use.”
>
> **Follow-up** — “What did you observe? What changed? How did you check the result?”
>
> **Revised answer** — “I watched five students fill out the form. Three got stuck on the ISBN field, so I made it optional and kept title and author. I still need to test the revised form.”

That last sentence matters. It separates the design decision you can explain from an outcome you haven't measured yet.

## How it works

- **Build a map.** Explore skills, projects, interests and communication habits. Remove suggestions that do not fit.
- **Practice at your pace.** Pause, resume or finish a conversation whenever you like. Compare sessions on the same topic using your original words.
- **Curate memories.** Confirm, edit or remove statements. Deleting a statement leaves the original conversation and previous versions intact.
- **Prepare a résumé.** Keep versions of your own text. With a model connected, draft for a specific role and check the supporting quotes before accepting changes.

| | Guided mode | Your own model |
| --- | --- | --- |
| Profile | Organizes your selections | Suggests observations for you to verify |
| Practice | Built-in prompts and side-by-side answers | Adaptive follow-ups and comparisons grounded in quotes |
| Résumé | Import, edit and keep versions | Also generate a tailored draft |
| Cost | No model calls | Depends on the provider or local setup |

Connect DeepSeek, OpenAI, Qwen, Kimi, SiliconFlow or Ollama. The hosted version requires browser access to the model endpoint. If cross-origin requests are blocked, run the local server and use its relay.

## Data and privacy

Your profile, conversations and résumés stay in this browser as unencrypted records. Back up your data before switching devices or clearing site data. Model features send relevant excerpts to your chosen provider. Redact sensitive details first. Saved API credentials are stored separately and excluded from backups. Use a trusted device. Never post credentials, résumés or backups in public issues.

## Run locally

Node.js 22+ is required. No package installation is needed.

```sh
git clone https://github.com/applezchengn/self-talk-flow.git
cd self-talk-flow
npm run dev
```

Open [localhost:4173](http://localhost:4173). Run `npm run check`, `npm test` and `npm run build` before submitting changes. GitHub Pages serves the generated `docs/index.html` from the main branch.

## Ideas for future releases

Possible next steps include interview-specific prompts, a timeline for revisiting an idea, and a bilingual interface. Share your use case in [Issues](https://github.com/applezchengn/self-talk-flow/issues) or read the [contributing guide](CONTRIBUTING.md).

If Talk Flow helped you find a clearer way to describe your work, **star the repository** to find it again.

[MIT license](LICENSE) · [Technical guide in Chinese](docs/guide.zh-CN.md)

