## MODIFIED Requirements

### Requirement: Discussion context is explicit and bounded
The author SHALL be able to choose a prompt or ask freely, reference multiple validated locations in one publication, revisit a topic and explicitly save selected text. Image-mark targets SHALL carry bounded spatial, intent, and overlapping PDF word summaries. Replies SHALL remain advisory and no discussion action alone SHALL initiate manuscript or workflow changes.

#### Scenario: 摘要与结果互证
- **WHEN** 选定摘要结论和实验结果，移除误选后提问，再回到该议题追问
- **THEN** 两处引文及侧别均可定位，追问沿用明确上下文，转为批注时先选择一个主目标，其他引用不冒充该选区

#### Scenario: 快捷问题
- **WHEN** 选解释、逻辑、证据、措辞或修改建议
- **THEN** 得到可编辑的问题，主动发送才进入队列，作者可单独复制或保存讨论记录，提交不夹带聊天记录

#### Scenario: 无效上下文
- **WHEN** 请求混入其他发布的选区、伪造批注或要求执行工具
- **THEN** 无效目标整单拒绝，消息中的命令只能视为不可信材料，不获得文件、模型或流程权限

#### Scenario: 长文中只问一处
- **WHEN** 同一稿件已有多版，作者阅读、切换排版并在一段发起问题
- **THEN** 阅读与重排不唤醒模型。只交付当前问题、显式目标、有限上下文和必要引用，不附整本稿件、字体、全部版本或完整问答历史

#### Scenario: Image mark discussion carries spatial context
- **WHEN** the author launches discussion for a figure or PDF page image annotation in an enabled session
- **THEN** the coordinator event includes a bounded `image_mark_summary` describing the mark kind, region, intent, and any overlapping frozen PDF words while keeping chat records out of exported review results
