# Own Vendor Audit Record Template

每个锚点目录包含：

- `01-analysis.md`：上游身份、库存、转换映射。
- `02-ingestion.md`：全部 extraction artifact 清单与 SHA-256。
- `03-conversion.md`：vendor capability packages 表与交付资产。
- `04-review.md`：per-package parity 与 artifact hash。
- `05-semantic-review.md`：**Agent 必填**，影响分析、实际验证结果、逐项 preserved / adapted / removed / gap 判定与证据。
- `artifacts/parity-packages.json`：当前 vendor 的 parity 条目、汇总与共享阈值。
- `manifest.json`：锚点状态，`catalog_subset_sha256` 绑定共享元数据与本 vendor 条目。
