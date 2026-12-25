# Tasks

## 1. 统一语义位置和权限

- [x] 1.1 以 01 的导航入口为前提，在 `docs/user/usage-model.md`、`AGENTS.md` 明确 D1、D2 的优先级、八个推荐位置、根目录例外与修改授权。对照空项目、中文目录和多论文项目，确认没有要求完整建树。
- [x] 1.2 在 `src/procedures/packet.ts` 与共享指导源组织可选 `file_guidance`，让普通与图激活共用。扩展 `tests/procedures.test.ts` 或 `tests/graph-context-cli.test.ts`，验证用途映射一致、包哈希与模式权限保持，未提供计划仍可激活。
- [x] 1.3 更新 `src/adapters/companion/workflows/navigate.ts` 与委派说明。按 D3 演练新增中间表、只改授权稿件和 reviewer 只读输入，检查 worker 收到的目标、返回路径与主 Agent 验证结果，范围承载不全时留在主会话。

## 2. 检查与交付

- [x] 2.1 对照 `src/procedures/materials.ts` 和 `src/core/runtime/boundary-path.ts`，复用已有安全边界。运行 `tests/procedure-materials.test.ts`、`tests/procedure-material-cli.test.ts` 对应编译用例，确认省略与空数组、planned/delivered、无 manifest、链接与 strict 的行为。只补稳定缺口。
- [x] 2.2 对照 `src/core/runtime/graph-run.ts` 和图指令区分节点、轮次与边界交接。用 `tests/graph-run-advanced.test.ts` 和 `tests/graph-security.test.ts` 验证缺角色、非法路径及失败 validator 不推进，合法自定义目录和同角色不同轮次不误拒。
- [x] 2.3 更新普通材料、handoff 与交付示例。以原位数据集、现有 LaTeX 工程、独立 PDF 和部分结果为例，核实不重复建源文件树、不更改原始输入、不将缺件称作完整交付。

## 3. 专用约定与集成

- [x] 3.1 逐项核对 academic-paper、专利申请同级材料、专利提炼批次目录、软著案件目录及两类评审工作区。记录默认路径、可传参数、必须保留的约束及冲突处理，确认普通推荐不会覆盖专用规则。
- [x] 3.2 仅对实际冲突调整作者源或对应转换器，按各包维护规则验证生成结果与来源一致。若没有冲突，以专用路径演练结果结项。不运行供应商脚本、不直接修改生成树。
- [x] 3.3 执行 `pnpm check` 和 `pnpm docs:check`，用 D1 的改名、多个候选、既有杂乱材料和 scratch 情形复核，确认无目录注册、全库扫描、自动清理或宿主拦截。

## 专用约定核对

以下约定优先于普通位置建议。指定参数前仍须检查项目边界和修改授权，冲突只暂停相关操作。

| 核对入口 | 默认位置与参数 | 冲突处理 |
| --- | --- | --- |
| `skills/arsu/academic-paper/SKILL.md` | 调用者明确工程内路径，批注通常在 `work/annotation-intake/`。修订工具接受 `--base`、`--patch`、`--output` 和可选 `--report` | 保留工程引用和先前稿。补丁校验失败不写目标 |
| `generation-chinese-patent-filing/SKILL.md` | 按用户指定位置建任务目录。缺省在主交底书同级建 `申请材料/`，外部来源在当前工作区建 | 重名加序号，接续案件重做时另建版本目录，保留原件 |
| `analysis-patent-distillation/SKILL.md` 和 `tools/classify_distill.py` | 显式传 `--out-root` 和 `--profile-id`，默认 `outputs/patent-distill/<批次>/`。检查选定根位于授权范围内 | 非空批次换 ID 或询问。材料冲突按 `DISTILL_ASK` 补齐，不用 `--force` |
| `plugin-software-copyright-materials/SKILL.md` 和 `scripts/materials.py` | `--root` 为项目根，`--case` 选 `work/software-copyright/<case-id>/` 内的案件，不能改用任意输出根 | 保留旧案，不跨案件写入，不跟随链接，不覆盖差异文件 |
| `src/review-workspace/prepare-cli.ts` 通用审阅 | `--project-root`、`--entry` 和可重复的 `--source`。快照在 `work/reviews/<id>/` | 源文件变化则重试。固定 `workspace.json`、`result.json` 和 `results/` 保留在快照目录 |
| `src/review-workspace/revision-master-prepare.ts` 和 `session.ts` | `--project-root` 为含 `revision-master.db` 的任务根，另传文本 `--entry`、`--context` 及所需 `--source`。快照在任务内 `reviews/<id>/` | 核对交接与投影，变化则重新准备。固定结果、历史和离线页随快照保留 |

核对作者源、交付指引及路径实现后，未发现需要改写转换器的冲突。临时项目演练了保留同名申请目录、
另选批次根、固定案件目录和越界拒绝。通用审阅经本地准备命令生成 LaTeX 快照，未启动监听。
Revision Master 仅核对任务路径与接口，未执行供应商脚本或重建生成树。

## 本地验收与后续宿主演练

- 空项目安装 Codex Skill 与 Claude 命令后未预建推荐目录。手工模拟两个候选工程，按主题定位已改名的
  `thesis/main.tex` 并修正概览。只改授权方法章节，保留相邻章节、书目和原表。将临时分组表留作
  依据时另存到模型比较目录。执行 `update --force` 后旧脚本、scratch、入口和研究材料均保留。
- 用文档中的审阅绑定核对真实 packet。计划输出为 `planned`，缺件时严格检查失败，模拟返回报告后
  为 `readable`。核查者只获得报告输出。原位修改授权无法从路径判断时留在主会话。
- 按 CLI 指令启动临时 minimal 图，省略角色返回 `node_output_missing` 且 frontier 未变。按 handoff
  指定的 `研究设计/问题.md` 交付后，下一节点收到同一路径。普通包与图包共享指导，权限独立。
- 通过类型、文档、变更文件 ESLint 和相关测试。上述指引由人工走查，真实宿主能否自主选址、
  正确提出消歧问题和限制委派范围交由 05 验收。
