## ADDED Requirements

### Requirement: 整理请求由主 Agent 协调
Navigate SHALL 在有效工作区通过现有目录发现并独立激活内置 `workspace-organization`，由主 Agent 协调，保持单一基础 Skill 和既有执行权限。

#### Scenario: 用户请求整理
- **WHEN** 用户通过 Skill 或命令入口要求整理项目、接入既有材料或升级研究记录
- **THEN** 可用原始请求发现同一整理能力，按需读取指令，无须创建 Graph 或指定内部标识

#### Scenario: 仅刷新安装
- **WHEN** 用户仅要求刷新受管入口或继续写作
- **THEN** 不自动启动整理，不以能力可发现作为文件操作许可
