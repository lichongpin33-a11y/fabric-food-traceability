# 阶段四：四组织 Gateway、身份与 HTTP API

## 1. 这一阶段解决了什么

链码只能在 Fabric 网络内部执行。网页、二维码页面和管理端不能直接持有
Peer 证书并调用链码，因此需要一个后端作为受控入口：

```text
浏览器 / 扫码页面
       |
       | HTTPS + JWT
       v
Node.js + TypeScript API
       |
       | Fabric Gateway + 四组织证书
       v
Supplier / Processor / Logistics / Retailer Peer
       |
       v
foodtracechaincode 1.3 + foodtracechannel 账本
```

后端同时承担参数校验、角色检查、公开字段脱敏和统一错误返回。它没有用
另一个数据库代替区块链，批次、单品和事件仍以 Fabric 世界状态为准。

## 2. 两套身份不要混淆

系统里有两层身份：

| 身份 | 用途 | 本项目实现 |
|---|---|---|
| 演示登录身份 | 浏览器判断谁登录、允许调用哪些 API | 用户名/密码换取 JWT |
| Fabric 组织身份 | 链码检查 MSP 和角色、完成背书 | 每个组织自己的 `User1` 证书和私钥 |

登录成功后，JWT 中包含 `supplier`、`processor`、`logistics` 或 `retailer`。
后端根据这个值选择对应的 Fabric Gateway 连接，因此请求体不能伪造组织。
例如物流商即使拿到合法 JWT，也不能调用供应商的创建批次接口。

## 3. 四个组织与端口

| 组织 | MSP | Peer 地址 | 业务职责 |
|---|---|---|---|
| 供应商 | `SupplierMSP` | `localhost:7051` | 创建批次、提交原产地和检验信息 |
| 加工厂 | `ProcessorMSP` | `localhost:9051` | 收货、加工、注册单品与溯源令牌 |
| 物流商 | `LogisticsMSP` | `localhost:10051` | 开始运输并记录温湿度 |
| 零售商 | `RetailerMSP` | `localhost:11051` | 收货、上架、销售单品 |

业务交易仍采用 `OutOf(3, 四组织 Peer)` 策略。Gateway 通过服务发现获取
满足策略所需的多个组织背书，再提交给 Orderer。

## 4. 新增链码能力

链码升级到 `1.3 / sequence 4` 后新增：

```text
GetAllBatches()
GetAllProducts()
GetProductTraceByToken(traceToken)
```

二维码中只放高熵随机令牌，而不是容易枚举的批次号。链码使用
`tokenProduct~<traceToken>` 复合键完成“令牌到单品”的索引；批次和相关
事件仍使用原有复合键组织。

## 5. API 业务演示顺序

```text
supplier  创建 BATCH
processor 收货 -> 完成加工 -> 注册两个单品和两个 traceToken
logistics 记录承运商、车辆、起终点和冷链温湿度
retailer  收货 -> 上架 -> 分别售出两个单品
consumer  使用 traceToken 查询完整事件历史
```

全部完成后：

- 批次状态为 `SOLD`
- `soldItemCount` 等于 `quantity`
- 两个单品均为 `SOLD`
- 时间线包含 11 条事件
- 公开接口不返回 `actorId` 和 `txId`
- 事件哈希、证据哈希和最终状态仍可用于核验

## 6. Windows 一键运行

从项目根目录运行：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Start
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-api.ps1 -Action Start
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-api.ps1 -Action Test
```

常用状态和日志命令：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Status
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-api.ps1 -Action Status
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-api.ps1 -Action Logs
```

最近一次验收结果保存在 `artifacts/http-e2e.json`。脚本每次 `Test` 都会使用
新的批次编号，所以不会覆盖之前的链上记录。

## 7. 演示账号

```text
supplier
processor
logistics
retailer
```

默认密码都是 `FoodTrace@2026`。这是课程演示配置，正式系统必须改成数据库
或企业身份系统中的真实认证，并使用随机 JWT 密钥。

## 8. 当前边界

本阶段已经完成链码、四组织网络、Gateway 和业务 API，但还没有实现浏览器
管理端、二维码图片生成和真实温湿度硬件接入。下一阶段可以在现有 API 上
增加供应商/加工/物流/零售页面、二维码与消费者扫码页面，并通过 IoT 网关
把传感器读数签名后写入物流事件。
