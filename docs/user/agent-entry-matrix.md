# Agent 项目入口矩阵

本表由工具目录生成。规则文件路径与机制依据所列宿主文档；运行时能否主动触发仍需在真实宿主中验证。发现回退表示目前只交付现有 Navigate Skill 或命令，未推断该宿主是否支持原生项目规则。

| 宿主 ID | 入口机制 | 项目路径 | 文档依据 | 限制 | 运行时验证 |
| --- | --- | --- | --- | --- | --- |
| `amazon-q` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `antigravity` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `auggie` | 专用文件 | `.augment/rules/researchspec.md` | [官方文档](https://docs.augmentcode.com/cli/rules)（查阅 2026-12-29） | Auggie loads rules from the workspace root. | 未验证 |
| `bob` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `claude` | 专用文件 | `.claude/rules/researchspec.md` | [官方文档](https://code.claude.com/docs/en/memory)（查阅 2026-09-26） | Project rules can be disabled by host settings. | 未验证 |
| `cline` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `codeartsagent` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `codex` | 共享标记区域 | `AGENTS.md` | [官方文档](https://learn.chatgpt.com/docs/agent-configuration/agents-md)（查阅 2026-09-26） | A nonempty root AGENTS.override.md can shadow AGENTS.md. | 未验证 |
| `devin` | 专用文件 | `.devin/rules/researchspec.md` | [官方文档](https://docs.devin.ai/cli/extensibility/rules)（查阅 2026-12-29） | Devin CLI can also load legacy Windsurf rules. | 未验证 |
| `forgecode` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `codebuddy` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `continue` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `costrict` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `crush` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `cursor` | 专用文件 | `.cursor/rules/researchspec.mdc` | [官方文档](https://cursor.com/docs/rules)（查阅 2026-09-26） | Always Apply configures rule inclusion; actual invocation still needs host verification. | 未验证 |
| `factory` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `gemini` | 共享标记区域 | `GEMINI.md` | [官方文档](https://geminicli.com/docs/cli/gemini-md/)（查阅 2026-09-26） | Host settings can change context-file discovery. | 未验证 |
| `github-copilot` | 共享标记区域 | `.github/copilot-instructions.md` | [官方文档](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions)（查阅 2026-09-26） | File-pattern rules alone cannot guarantee context before a file is opened. | 未验证 |
| `hermes` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `iflow` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `junie` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `kilocode` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `kimi` | 共享标记区域 | `.kimi-code/AGENTS.md` | [官方文档](https://github.com/MoonshotAI/kimi-code/blob/main/docs/en/customization/agents.md)（查阅 2026-12-29） | Kimi CLI may also load AGENTS.md in the same project. | 未验证 |
| `kiro` | 专用文件 | `.kiro/steering/researchspec.md` | [官方文档](https://kiro.dev/docs/steering/)（查阅 2026-12-29） | Coordinator steering only. Custom agents need an explicit resource. | 未验证 |
| `lingma` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `vibe` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `oh-my-pi` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `opencode` | 共享标记区域 | `AGENTS.md` | [官方文档](https://opencode.ai/docs/rules/)（查阅 2026-09-26） | Creating AGENTS.md can suppress an existing CLAUDE.md fallback. | 未验证 |
| `pi` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `qoder` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `qwen` | 共享标记区域 | `QWEN.md` | [官方文档](https://qwenlm.github.io/qwen-code-docs/en/users/features/memory/)（查阅 2026-12-29） | CLI trust and context.fileName affect discovery. AGENTS.md can also apply. | 未验证 |
| `rovodev` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `roocode` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `trae` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `zcode` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `minimax-code` | 共享标记区域 | `AGENTS.md` | [官方文档](https://github.com/MiniMax-AI/minimax-code/blob/83d6ef8/packages/local-runtime-v2/src/service/turn-system/agent-host/preparation/static-prompt-reader.ts)（查阅 2026-12-29） | MiniMax Code CLI prefers a nonempty CLAUDE.md at the same level. Project instructions are bounded to 32 KiB. | 未验证 |
| `command-code` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
| `amp` | 共享标记区域 | `AGENTS.md` | [官方文档](https://ampcode.com/docs/customize/agents-md)（查阅 2026-12-29） | Creating AGENTS.md can shadow AGENT.md or CLAUDE.md. | 未验证 |
| `agents` | 显式发现回退 | — | 未核实原生规则 | Project-rule support has not been reviewed; use the delivered Navigate Skill or command through host discovery. | 未验证 |
