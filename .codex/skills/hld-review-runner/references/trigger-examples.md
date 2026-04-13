# Trigger Examples

手动触发示例：
- 使用 `hld-review-runner` 开始评审 hld
- 使用 `hld-review-runner` 只采集 hld
- 使用 `hld-review-runner` 评审任务单 123456

Automation prompt 示例：
- 在 `C:\Users\Lucas Pan\Documents\hld-review` 下使用 `hld-review-runner` 执行每日 HLD 巡检。先构建并采集近 14 天、状态为未评审的任务；然后列出本地评审目标。只对 `ready` 任务读取 `requirement.md`、`hld.md` 和 `rules/` 生成 `review.md`。若登录态失效、采集失败或材料缺失，则明确写出阻塞原因并打开 inbox item，不要伪造评审完成状态。已经采集过且内容无变化的任务应跳过。
