# ResearchSpec 文档

ResearchSpec 是面向 AI Agent 的科研、论文写作、同行评议、专利与软件著作权工作流框架。本文档目录只保存随产品长期维护的现行知识，按读者角色分为三类：

- **[用户文档](user/README.md)**：安装准备、从对话进入研究任务、能力发现、审阅工作台、Zotero 接入、专利/软著任务以及完整 CLI 参考；
- **[开发者文档](developer/README.md)**：系统架构、Graph Runtime、CLI 契约、Agent 入口适配、领域插件机制与审阅工作台协议；
- **[维护者文档](maintainer/README.md)**：ARSU 吸收、第三方上游转换标准、审计流程与版本发布规范。

> 历史报告、发布检查证据、已完成评审和能力作者输入分别位于 [`artifacts/`](../artifacts/README.md) 与源码仓库的 [`authoring/`](https://github.com/leike0813/ResearchSpec/tree/main/authoring)。
>
> **权威优先级**：若文档之间存在冲突，产品行为以[用户使用模型](user/usage-model.md)为准，可验收需求以 OpenSpec main specs 为准，当前实现细节以源码及 typed contracts 为准。
