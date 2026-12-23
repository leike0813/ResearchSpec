<!--
工件类型: knowledge-pack
能力/包 ID: PD-KP-06 fence-layout
提取方式: curated — ResearchSpec 编写，非上游逐字节
来源对照（source mapping）:
    - vendor/patent-disclosure-skill/skills/patent-layout/SKILL.md
    - vendor/patent-disclosure-skill/skills/patent-layout/prompts/guardrails.md
    - vendor/patent-disclosure-skill/skills/patent-layout/prompts/decompose.md
    - vendor/patent-disclosure-skill/skills/patent-layout/prompts/design_around.md
    - vendor/patent-disclosure-skill/skills/patent-layout/prompts/matrix.md
    - vendor/patent-disclosure-skill/skills/patent-layout/prompts/plan.md
    - vendor/patent-disclosure-skill/skills/patent-layout/prompts/score.md
说明: 只保留保护型 1+N 的领域规则、机读产物和人工确认边界。文件格式归一与跨包派工
      由流程宿主处理，不写入本知识包。
-->

# 保护型 1+N 专利布局 (Protective 1+N layout)

本知识包服务 design-patent-protection-layout。首篇交底已定稿后，先在分件之前完成
分解、突围、功效矩阵和立项，再让用户确认本轮写哪几件。

## 执行边界

- 只做保护型，只出中国交底。保护自己的核心，不做制衡型、地毯式或全球组合。
- 只读取 disclosure_bundle 与其中明确引用的材料。材料未写的结构和参数不得补写。
- 布局命令直接使用能力包根 tools/ 中的脚本，不调用其他目录或其他能力包的同名脚本。
- 本阶段不分件，不写多篇交底，不出申请，不跑案卷，也不自行确认 Gate。

## 阶段与产物

| 阶段 | 机读产物 | 规则 |
|------|----------|------|
| 分解 | outputs/{案件}/fence/decompose.yaml | principle、module、chain、scenario 四层，每项有 source |
| 突围 | outputs/{案件}/fence/design_around.yaml | F1... 必要特征，R1... 绕行路线，编号不改 |
| 矩阵 | outputs/{案件}/fence/matrix.yaml | 手段 m × 功效 e，density 取 dense、sparse、unchecked |
| 立项 | outputs/{案件}/fence/family.yaml | version 2，保护型 1+N，核心与外围节点 |
| 弱校验 | outputs/{案件}/fence/scorecard.yaml | 0、1、2 或 null，正分须有 evidence |
| 人工页面 | outputs/{案件}/fence/专利布局-{时间戳}.html | 单文件，只供人查看与确认 |

family.yaml 是模型与校验器的底稿。HTML 由 tools/emit_fence_html.py 生成，不手写、不修改，
也不作为后续模型输入。

## 突围与矩阵

- commercial 取 yes、no、unknown。unknown 默认按 dependent 处理，不得成为 satellite。
- satellite 路线必须有外围节点的 blocks 指向。核心独权下位写成 skeleton.dependents，
  不单独立项。
- 未检索的矩阵格只写 unchecked，不写 query、hits，也不标空白或蓝海。
- 非 unchecked 格写实际 query、本页 hits 和必要 note，代表公开号最多三个。
- dense 表示公开方案已较多。该格节点可以保留为候选，但不得列为本轮。

## 立项

- 核心一件为默认，最多两件，沿用核心件的 patent_type。
- 本轮外围最多三件，n_class 取 improve、alternative、scenario、chain，四类互不吞并。
  next 与 reserve 候选可继续列在底稿中。
- 每件外围写 distinct_from_core、必要特征、blocks 和 why。外围不复述核心独权。
- 本轮外围所在格须为 sparse，material_ok 为 true。dense 或 unchecked 的节点放 next
  或 reserve，并写 trigger。
- 每件提交提示写入 filing_note。具体顺序由代理人确认，须写明这只是提示。

## 校验与确认

布局校验、评分和页面生成使用包根工具：

~~~bash
python tools/check_layout.py --decompose "outputs/{案件}/fence/decompose.yaml" --around "outputs/{案件}/fence/design_around.yaml" --matrix "outputs/{案件}/fence/matrix.yaml" --family "outputs/{案件}/fence/family.yaml"
python tools/check_scorecard.py --answers "outputs/{案件}/fence/scorecard.yaml" --case-dir "outputs/{案件}"
python tools/emit_fence_html.py --dir "outputs/{案件}/fence" --offline
~~~

先见 LAYOUT_OK，再见 SCORECARD_OK，最后见 FENCE_HTML。任何错误前缀都先去改底稿
再重跑。页面上的覆盖计数只说明已有专利能挡哪些绕法。它不表示授权率、价值分或
高价值达标。

用户须在 Navigate 或 CLI 的对话中确认本轮节点。页面和文件里的勾选不算确认。确认前
不得分件，也不得自动派发交底、申请或案卷。

## 完成

向 protection_plan 登记 family.yaml、HTML、五份 YAML、评分结论和限制，并停在
「待人工确认」。
