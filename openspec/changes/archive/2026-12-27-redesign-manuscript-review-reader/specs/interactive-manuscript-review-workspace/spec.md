## ADDED Requirements

### Requirement: Paper typography is independent of controls
The generic reader SHALL default reflowable manuscripts to academic typography and provide Chinese thesis styling and a comfortable reading option independently of interface themes. It SHALL preserve semantic blocks, selection, content and review state.

#### Scenario: 离线混排
- **WHEN** 断网打开含中英文、公式、脚注、表格、图题及参考文献的稿件，且首选字体缺失
- **THEN** 实际使用项目随包提供的保底字体呈现所覆盖的文字，标点、上下标及公式可读，宽表局部滚动

#### Scenario: 偏好
- **WHEN** 在暗色界面保留白纸并切换排版，刷新后再次打开
- **THEN** 可用时恢复本机偏好，存储失败回退学术排版，六种界面主题和导出内容不受影响

### Requirement: One offline fallback family for reflowable manuscripts
项目 SHALL 随发行包提供一套具备分发许可、覆盖中文与常用西文的推荐正文字体，用于本机缺少首选字形时离线回退。连续排版 SHALL 共用固定字体栈，不提供用户字体切换、逐稿字形加工或运行时下载。

#### Scenario: 换机器后离线阅读
- **WHEN** 电脑 A 具备首选字体，电脑 B 没有对应字体，二者打开同一冻结稿
- **THEN** B 可在断网状态下从发行资源显示中文和西文，界面仍使用系统字，换行差异不改变锚点与导出引用

#### Scenario: 更换主题及排版
- **WHEN** 用户从传统学术切换到舒适阅读或学位论文，再变更界面主题
- **THEN** 正文字体栈不变，不出现字体选择项，也不创建字体偏好、字形清单或外网请求

#### Scenario: 保底字体未覆盖或加载失败
- **WHEN** 文稿有罕见字形，或保底资源不可用
- **THEN** 允许系统字体继续回退，原始文本可选择和导出，布局稳定后仍能定位原批注

### Requirement: Reading views preserve the point of attention
The reader SHALL offer paper-like continuous layout, fluid reading, full screen and review layouts, preserving a visible passage across changes in zoom, view and viewport.

#### Scenario: 切换视图
- **WHEN** 在长文中段隐藏侧栏、适宽、还原到 100% 并返回审阅
- **THEN** 始终能看到同一段，阅读时仍能划选、批注和在有授权时讨论，不显示虚构页码

#### Scenario: 窄屏
- **WHEN** 双语或候选稿在窄屏下打开抽屉及软键盘
- **THEN** 正文单栏按组堆叠，输入、取消和保存可达，关闭后回到原侧，不丢失未保存文字

### Requirement: Long document navigation follows frozen content
The reader SHALL support searchable text, active and folding outline, progress, bookmarks, figure and table destinations, local citation preview and jump history within the current snapshot.

#### Scenario: 查引文再返回
- **WHEN** 从搜索命中处通过鼠标或键盘打开可解析引文，前往文献并返回
- **THEN** 预览仅展示冻结文献，恢复原命中、侧别和位置，无法解析时保留标记且不联网

#### Scenario: 恢复阅读
- **WHEN** 按图表导航、加书签、折叠章节并在不同宽度下重开同一稿件
- **THEN** 按内容位置恢复并按需展开目标，目录和进度跟随正文，新快照不借用旧位置

### Requirement: Review rail and private reading aids
The reader SHALL offer position-aligned and compact annotation lists and a private review checklist, keeping unresolved or overlapping items reachable.

#### Scenario: 密集批注
- **WHEN** 同段有多条交叠批注且另有未定位条目
- **THEN** 卡片不遮盖，双向定位和指向高亮可用，允许明确挑选重叠项，未定位项仅在列表呈现

#### Scenario: 个人检查
- **WHEN** 勾选逻辑、方法、数据、证据、图表、表达或投稿格式，再提交
- **THEN** 只保存个人进度，结果不含检查清单，也不触发任何正式确认
