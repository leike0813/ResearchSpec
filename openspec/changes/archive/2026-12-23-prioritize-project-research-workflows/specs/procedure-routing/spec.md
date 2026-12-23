## ADDED Requirements

### Requirement: Offline humanization discovery

Offline Procedure discovery SHALL include manuscript humanization review among the default candidates for common Chinese, mixed-language and English requests to reduce AI-like wording.

#### Scenario: Mixed spacing and everyday language
- **WHEN** the user searches for “去AI味”, “去 AI 味”, “去除AI痕迹”, “降低机器味”, “让这段文字读起来更像人写的” or “humanize this manuscript”
- **THEN** the default result page includes `procedure:check-paper-humanization-review` without requiring an internal name
