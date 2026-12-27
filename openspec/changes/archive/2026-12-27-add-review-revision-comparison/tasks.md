# 比较任意两个已发布版本 · 施工清单

先读本目录 proposal.md、design.md 和 specs/。以下为实施阶段任务。

## 1. 明确可读版本

- [x] 1.1 基于系列授权范围实现只读版本目录及按 ID 装载，在 review-session 验证跨任务、越界、旧令牌、路径注入、撤销和错误版本不泄露内容。
- [x] 1.2 确认历史投影不含凭据、未交草稿、聊天或主机私有路径，按开发指南的两版共享示例复现。

## 2. 差异还原

- [x] 2.1 扩展 core/diff.ts 的结构对齐与分段比较，测试每侧还原原稿，覆盖中英文、重复文本、拆分合并、空段、移位和纯删除。
- [x] 2.2 限制比较范围和计算量，验证图片替换、扫描页、复杂表格、公式与大段重复的降级可见且不误报相同。
- [x] 2.3 对已有 paper-humanizer 和双语样本做回归，确认既有对照和语言位置不变；在开发指南记录无法可靠对齐的展示规则。
- [x] 2.4 复用统一原型的跨版核查场景，验证同稿另一系列不可见、长稿重复切换不产生模型请求，讨论只带获授权的上下文。

## 3. 核查视图

- [x] 3.1 实现任意两版、交换方向、并排与行内、仅变化、导航和返回，浏览器测窄屏、读屏标签、焦点和仅键盘操作。
- [x] 3.2 由意见 #7 在第一与第三稿对比中进入绑定的第一与第二稿证据，再返回；验证声称已改但原文相同、未定位和未采纳时仍可核查。
- [x] 3.3 锁定历史侧，测试切版中迟到响应、旧稿尝试批注、当前稿继续提交；更新使用模型与阅读指南的历史共享和确认边界。

## 4. 联调验收

- [x] 4.1 按项目生成流程更新受影响的发行模板与副本，运行 `pnpm check`、`pnpm review-workspace:check`，确认源和产物一致。
- [x] 4.2 运行下列相关套件和 `openspec validate add-review-revision-comparison --strict`，记录真实环境、通过项、未覆盖项及退路。未实测平台不得记为通过。

在已具备项目工具链的环境执行，浏览器套件若跳过须另行记录。前端变更先按项目授权流程运行 `pnpm review-workspace:build` 更新模板。

```sh
pnpm exec tsc -p tsconfig.test.json && node --test .test-dist/tests/review-workspace-v2.test.js .test-dist/tests/review-session.test.js .test-dist/tests/review-session-browser.test.js
```

## 验收记录

- Linux x86_64、Node.js v24.12.0、Chrome 159.0.8154.107。使用本机临时会话和统一原型的 300 m 估计值（0.24、0.21、0.17）构造三版长稿。验证第一、三版切入意见 #7 的第一、二版证据、原文未改、返回、换向、仅变化、行内增删、迟到响应、键盘焦点恢复、390 px 窄屏及回到当前稿提交。切版未发送讨论问题。
- 验证同稿异系列、替换冻结文件、路径参数、错误来源、旧令牌、未授权版及停止共享均无法读取历史内容。普通单稿、双语稿和 paper-humanizer 候选对照回归通过。只对本会话有发布记录的版本开放历史，旧会话未记录的版本不从目录推断。
- 项目构建脚本在临时目录生成模板，补丁同步通用模板、4 份副本及清单。通过 `pnpm check`、变更文件 ESLint、`pnpm review-workspace:check`、`node review-workspace/index.check.mjs`、严格 OpenSpec 校验和离线 npm 打包后两版发布与读取验证。
- 测试命令在上述套件外增加 review-comparison、review-rounds、review-formats、review-workspace、revision-master-workspace 和 procedures，设置 `REQUIRE_REVIEW_BROWSER=1`。89 项中 87 通过，0 失败，未设置 `REVIEW_TEST_LAN_ADDRESS` 跳过 2 项私网重启。未做双机、实体移动设备、真实读屏软件或其他浏览器验收。范围不足或版本不可用时返回当前稿，复杂、重复或超预算内容保留原文并列核对。
