# 保护型 1+N 专利布局 (Protection layout)

## 何时

首篇交底已定稿，并且布局决策选择了「包含布局」。本阶段只生成待人工确认的保护型布局。
若布局决策选择「不包含布局」，本阶段不执行。

## 布局先确认，再逐案出件

布局是在分件之前完成的设计决定。本阶段只产出 protection_plan，内容包括技术分解、
突围路径、功效矩阵、立项清单和弱校验。

方案须由人在 Navigate 或 CLI 中独立确认。确认之后，才按方案分件，并回到
generation-patent-disclosure 与 generation-patent-application。本阶段不写多篇交底，
不出申请，不生成分件简报，不自行确认布局。

## 输入

- disclosure_bundle（必需，handoff 或 node_output）：已定稿的首篇交底，以及索引中明确
  引用的材料。

## 产物

- protection_plan（普通文件）：方案索引、实际产物路径和待确认状态。
- outputs/{案件}/fence/decompose.yaml
- outputs/{案件}/fence/design_around.yaml
- outputs/{案件}/fence/matrix.yaml
- outputs/{案件}/fence/family.yaml
- outputs/{案件}/fence/scorecard.yaml
- outputs/{案件}/fence/专利布局-{时间戳}.html

## 步骤

1. 读取 disclosure_bundle，优先使用定稿交底的 Markdown，并只读取索引中明确引用的材料。
   材料未写的结构、参数、步骤和效果不得补成技术事实。
   分解、突围、矩阵与评分细则见 knowledge/pd-kp-06-fence-layout.md。
2. 写 decompose.yaml（version 1）。按 principle、module、chain、scenario 分层，每个 D 项写简短摘要
   和可核对的 source。材料里出现过的替代做法收进 module 层。
3. 写 design_around.yaml（version 2）。core_ref 指向 decompose 的原理层节点，把核心独权必要特征编号为 F1...，把绕行路线编号为 R1...。
   每条路线只针对一个 F，写 move、label、path、commercial、disposition 和 note。
   commercial 为 unknown 时默认 disposition 为 dependent，不得标 satellite。标 satellite
   的路线后面必须由外围节点的 blocks 指向它。
4. 写 matrix.yaml（version 2）。手段为 m，功效为 e，每格 density 只取 dense、sparse 或 unchecked。
   非 unchecked 格要写实际 query 和本页 hits，最多列三个代表 pubs。未检索的格只写
   unchecked，不写 query、hits，也不写成空白或蓝海。

   以下命令直接使用能力包根 tools/ 中的脚本，不调用其他目录或其他能力包的同名脚本。

   ~~~bash
   python tools/crawl/cnipa_epub_search.py --type invention "手段词" "功效词"
   ~~~

   若当前会话提供专利检索 MCP，可按工具参数检索第一页并记录实际命中和代表公开号。
   检索失败或未检索就保持 unchecked。
5. 写 family.yaml（version 2），并把节点编号回填到对应 matrix 格。写入 source_disclosure、
   source_kind: disclosure、case_title、protect_target、geography_note 与 filing_note。
   title 须含「专利布局」和「保护型 1+N」，strategy 只取 protective。列表中包括一至两件
   核心件，以及不超过三件的本轮外围。
6. 写 scorecard.yaml。必须含 scorecard_id、disclosure_md 与 items。逐题给 0、1、2 或 null，
   正分必须有 evidence，引用节点、章节或矩阵格。未决不得写成正分。经济材料缺失时保持
   null。
7. 依次执行布局校验、评分和页面生成：

   ~~~bash
   python tools/check_layout.py --decompose "outputs/{案件}/fence/decompose.yaml" --around "outputs/{案件}/fence/design_around.yaml" --matrix "outputs/{案件}/fence/matrix.yaml" --family "outputs/{案件}/fence/family.yaml"
   python tools/check_scorecard.py --table
   python tools/check_scorecard.py --answers "outputs/{案件}/fence/scorecard.yaml" --case-dir "outputs/{案件}"
   python tools/emit_fence_html.py --dir "outputs/{案件}/fence" --offline
   ~~~

   必须看到 LAYOUT_OK、SCORECARD_OK 和 FENCE_HTML。LAYOUT_ERROR、SCORECARD_ERROR 或
   FENCE_HTML_ERROR 出现时，改底稿后重跑，不带错误往下交付。离线参数用于避免页面生成
   阶段访问 GitHub。
8. 写 protection_plan（例如 outputs/{案件}/fence/protection-plan.md），记录源交底、
   family.yaml、HTML、其余 YAML、评分门槛的机读结论与已知限制，并明确写「待人工确认，
   确认后才分件」。HTML 只给人看，不作为模型输入。
9. 停在待人工确认状态。用户确认本轮节点后，由后续流程分件，本阶段不自动开始。

## 立项规则

- 核心件默认一件，最多两件，沿用交底中的专利类型。新写核心在 family.yaml 写 slim_note
  和 skeleton，前者说明从首篇拿掉了什么，后者保留独权 F 与从属 K 的边界。
- 本轮外围最多三件，n_class 只取 improve、alternative、scenario、chain。四类之间互不吞并。
  next 与 reserve 节点可继续列在底稿中。
- 每件外围都要写 distinct_from_core、必要特征、blocks 和 why。外围不复述核心独权。
  核心独权的下位限定写入 skeleton.dependents，不单独立项。
- 本轮外围所在格须为 sparse，material_ok 须为 true。dense 或 unchecked 的外围不得
  列为本轮，应放 next 或 reserve，并写 trigger。
- filing_note 只给提交顺序提示，最终由代理人确定。不得把提示写成程序或法律结论。

## 硬约束

- 只做保护型，只出中国交底。不做制衡型、地毯式或全球组合。
- 未检索就标 unchecked。不得把未检索写成空白、蓝海或高价值。
- 不编造营收、同族、金奖、质押或估值。不做资产评估，也不认定国知局高价值标准。
- 不手写、不修改 HTML。页面由 tools/emit_fence_html.py 从 YAML 生成。
- 不自动生成分件简报，不跑申请四件套或案卷，也不自行通过人工 Gate。

## 失败路径

- 未过立项门槛时，建议只保留首篇或先补材料，不强行开写布局。
- LAYOUT_ERROR 指向引用或字段冲突时，改 family.yaml、矩阵或相关底稿后重跑。
- SCORECARD_ERROR 或证据不足时，改作答或标 null 后重跑，不压低门槛。
- 已有同案底稿时，先读取并请用户明确继续修订或另建方案，不覆盖已交付文件。
- FENCE_HTML_ERROR 时修复底稿或生成依赖后重跑。不得另写 HTML 冒充完成。

## 完成

输出 protection_plan（protection-plan.v1）的实际路径，列出 family.yaml、HTML、五份 YAML、
评分结论与限制，并停在「待人工确认」。
