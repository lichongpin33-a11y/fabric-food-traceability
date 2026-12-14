# Fabric Food Traceability

基于 Hyperledger Fabric 2.5 的高端食品溯源系统。项目将从课程提供的
Fabric 1.4 示例重新设计业务模型、四组织网络、链码、后端和消费者溯源页面。

## 当前进度

- [x] 阶段一：WSL2、Docker、Fabric 2.5.16 与 Test Network
- [x] 创建 `mychannel`
- [x] 部署测试链码并完成查询、写入和账本持久化验证
- [x] 食品批次、单品和流转事件链码 v0.1
- [x] 状态机、证书身份、复合键、哈希链和自动测试
- [x] 供应商、加工厂、物流商和零售商四组织网络
- [x] `3/4` 背书策略、完整和牛供应链和反向测试
- [x] 链码 `1.3 / sequence 4`：批次/单品集合查询和二维码令牌索引
- [x] Node.js 22 + TypeScript + Fabric Gateway 四组织后端
- [x] JWT 演示登录、按组织隔离的批次/加工/物流/零售 API
- [x] 消费者匿名溯源接口与敏感字段脱敏
- [x] 通过 HTTP API 完成 11 条事件的和牛供应链端到端验收
- [x] 简洁高端的企业工作台、批次管理、单品档案与冷链观察
- [x] 单品二维码生成、下载和消费者扫码/令牌验证
- [x] 桌面与移动端响应式页面及浏览器自动化验收

## 快速检查环境

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Status
powershell -ExecutionPolicy Bypass -File .\scripts\test-foodtrace.ps1
```

## 在 VSCode 中运行

不要直接预览 `server/public/index.html`。该文件只是前端容器，必须由后端托管。

在 VSCode 中按 `Ctrl+Shift+B`，选择：

```text
食链：一键启动并打开网页
```

任务会自动完成：

1. 启动四组织 Fabric 网络。
2. 启动 Node.js API。
3. 同步网页端源码。
4. 打开 `http://localhost:3000/login`。

也可以从项目根目录直接运行：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-foodtrace.ps1
```

停止服务并保留链上账本：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\stop-foodtrace.ps1
```

详细环境、版本、目录和故障处理见：

- [阶段一：WSL2、Docker 与 Fabric 环境](docs/01-environment.md)
- [阶段二：食品溯源链码设计](docs/02-chaincode-design.md)
- [阶段三：四组织网络与业务闭环](docs/03-four-org-network.md)
- [阶段四：Node.js Gateway 与 HTTP API](docs/04-api-gateway.md)
- [阶段五：简洁高端网页端与二维码溯源](docs/05-web-interface.md)
- [食品链码使用说明](chaincode/foodtrace/README.md)
- [四组织网络操作说明](network/foodtrace/README.md)
- [课程实验报告 HTML](artifacts/experiment-report/work/report.html)

## 四组织一键操作

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Start
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Status
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Demo
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Query
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Negative
```

## 食品追溯 API 一键操作

先从项目根目录启动四组织网络，再操作 API：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-api.ps1 -Action Start
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-api.ps1 -Action Status
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-api.ps1 -Action Logs
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-api.ps1 -Action Test
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-api.ps1 -Action UiTest
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-api.ps1 -Action Stop
```

`Test` 会依次使用四家组织的演示账号，通过 HTTP API 新建和牛批次、
加工、运输、零售、售出两个单品并执行消费者溯源查询。成功结果会写到
`artifacts/http-e2e.json`。

`UiTest` 会使用本机 Chrome 自动检查登录页、企业工作台、二维码弹窗、
消费者溯源页和移动端页面。截图与检查结果写到 `artifacts/ui/`。

启动后可访问：

- 企业入口：`http://localhost:3000/login`
- 消费者验证：`http://localhost:3000/verify`

## 演示界面

![企业登录](artifacts/ui/01-login.png)

![企业工作台](artifacts/ui/02-dashboard.png)

![消费者溯源](artifacts/ui/05-consumer-trace.png)

## 原有课程示例

课程原始 Fabric 1.4 示例已统一归档到 `reference/course-original/`，不参与
正式构建和运行。正式实现只使用 `chaincode/foodtrace/`。

## 项目结构

```text
Fabric-Food/
├─ chaincode/foodtrace/      正式 Go 链码、测试、Dockerfile
├─ network/foodtrace/        四组织 Fabric 配置和运维脚本
├─ server/                   TypeScript API 与网页端
│  ├─ src/                   Gateway、路由、认证、业务服务
│  └─ public/                登录、工作台、溯源页面
├─ scripts/                  Windows 一键运维和验收脚本
├─ docs/                     四个阶段设计与使用说明
├─ artifacts/                端到端结果和界面截图
└─ reference/course-original/课程原始参考代码
```
