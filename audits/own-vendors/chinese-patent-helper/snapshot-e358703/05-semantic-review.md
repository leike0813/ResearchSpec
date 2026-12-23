# 中国专利申报材料 e358703 语义复核

对照 snapshot-14d40f0，源库存与提取清单分别见 vendor/chinese-patent-helper/source-inventory.json 和 02-ingestion.md。generation-chinese-patent-filing 继续作为知识产权材料域的独立 Procedure，输入为选定案卷或 application_bundle，输出 filing_verification，不写工作流状态。

上游「可编辑」要求由 filing_docx_reader.py 与 filing_docx_writer.py 承接。Word 交付保留数学对象和原生表格，保留本地清除文档作者信息的适配。XML 路径由 filing_xml_writer.py 调用 filing_table_image.py，按出现顺序处理 --table-image 选项和含分式表格。缺字、溢出或不支持的公式在写出前诊断。官方五书模板与 CC0 色彩配置来源不变。

在生成包的临时副本运行 verify-chinese-patent-filing.py，23 项回归通过，包括字号、线性回读、手选与自动转图、失败不写出。PCT 样稿四个分册与 DOCX 隐私字段检查通过。

## 结论

declared-fit-with-notes。未向国知局上传或提交文件，未核实官方编辑器实际导入效果。
