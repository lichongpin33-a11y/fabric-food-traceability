# 课程原始参考代码

本目录只保存课程提供的原始 Fabric 1.4 示例，用于对照和追溯课题来源。

```text
course-original/
├─ app/        原始 Node.js 示例应用
├─ chaincode/  原始参考链码
└─ food/       原始网络配置
```

这些文件不参与当前食品溯源系统的构建、部署和测试。正式代码位于：

- `chaincode/foodtrace/`
- `network/foodtrace/`
- `server/`

如课程提交不要求保留原始示例，可以直接删除整个 `reference/` 目录，不会影响
系统启动和已有 Fabric 账本。
