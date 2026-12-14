# 阶段二：食品溯源链码 v0.1

## 1. 阶段目标

本阶段实现食品供应链的核心业务规则，暂不建设网页和四组织网络。

链码覆盖：

1. 供应商创建食品批次。
2. 加工厂收货和完成加工。
3. 加工厂登记可独立销售的单品。
4. 物流商开始运输并记录起点、终点和温湿度。
5. 零售商收货、上架和销售。
6. 按批次查询有序事件。
7. 按单品查询完整溯源信息。
8. 使用 Fabric 证书中的 MSP 身份进行权限校验。

演示产品默认为“高端冷鲜和牛”。

## 2. 状态机

```text
CREATED
  -> AT_PROCESSOR
  -> PROCESSED
  -> IN_TRANSIT
  -> AT_RETAILER
  -> ON_SALE
  -> SOLD
```

单品状态：

```text
AVAILABLE -> SOLD
```

状态、角色和允许的流转都写死在链码中，不能通过前端参数绕过。

## 3. 组织角色

正式四组织网络使用：

| MSP | 角色 |
| --- | --- |
| `SupplierMSP` | 供应商 |
| `ProcessorMSP` | 加工厂 |
| `LogisticsMSP` | 物流商 |
| `RetailerMSP` | 零售商 |

调用者 MSP 从 Fabric 客户端证书获取，不从请求参数读取。

当前两组织 Test Network 的名称是 `Org1MSP` 和 `Org2MSP`，因此本阶段通过
模拟证书身份完成四角色单元测试。四角色真实端到端调用在四组织网络阶段执行。

## 4. 数据结构

### FoodBatch

保存批次级公共状态：

- 批次号、产品名、品种、产地。
- 供应商 MSP。
- 生产日期、数量、单位。
- 检验证书哈希。
- 安全温湿度范围。
- 当前状态和当前责任组织。
- 批次的已售单品数量。
- 创建时间、更新时间。
- 最后一个事件的哈希。

### ProductItem

保存单品信息：

- 单品编号。
- 所属批次。
- 唯一溯源令牌。
- 是否可售或已售。
- 销售时间和销售组织。

### TraceEvent

每次业务操作都生成一条只追加事件：

- 批次和单品编号。
- 阶段、动作、操作组织和操作人。
- 业务发生时间与区块链记录时间。
- 地点、温度、湿度。
- 检验资料哈希。
- 状态变化。
- 交易 ID。
- 上一个事件哈希和当前事件哈希。

事件哈希把同一批次的事件串成哈希链。Fabric 本身已经提供不可篡改账本，
事件哈希链额外用于离线导出材料后的完整性验证。

## 5. 复合键

### 批次事件

```text
event~<batchId>~<20位时间戳>~<eventId>
```

查询：

```go
ctx.GetStub().GetStateByPartialCompositeKey(
    "event",
    []string{batchId},
)
```

固定宽度 UTC 时间戳使查询结果自然按时间顺序返回。

### 单品与批次双向索引

```text
productBatch~<productId>~<batchId>
batchProduct~<batchId>~<productId>
```

- `productBatch` 用于单品定位批次。
- `batchProduct` 用于查询一个批次的全部单品。

### 供应商索引

```text
batchSupplier~<supplierMsp>~<batchId>
```

索引只保存引用，最终状态从主状态读取，避免索引中保存过期副本。

## 6. 链码接口

### 创建批次

```text
CreateBatch(
  batchId,
  productName,
  variety,
  origin,
  productionDate,
  quantity,
  unit,
  certificateHash,
  minSafeTemp,
  maxSafeTemp,
  occurredAt
)
```

### 加工环节

```text
ReceiveAtProcessor(batchId, location, temperature, humidity, occurredAt)
FinishProcessing(batchId, processingSummary, location, evidenceHash, occurredAt)
RegisterProductItem(batchId, productId, traceToken, occurredAt)
```

### 物流环节

```text
StartShipment(
  batchId,
  carrier,
  vehicleNo,
  originLocation,
  destinationLocation,
  temperature,
  humidity,
  evidenceHash,
  occurredAt
)
```

### 零售环节

```text
ReceiveAtRetailer(batchId, storeName, location, temperature, humidity, occurredAt)
PutBatchOnSale(batchId, storeName, occurredAt)
SellProduct(productId, salesChannel, occurredAt)
```

### 查询

```text
GetBatch(batchId)
GetProduct(productId)
GetBatchTimeline(batchId)
GetProductTrace(productId)
GetProductsByBatch(batchId)
GetBatchesBySupplier(supplierMsp)
```

## 7. 输入校验

- 批次和单品编号只允许字母、数字、下划线和连字符。
- 溯源令牌长度为 16–128 个字符。
- SHA-256 凭证必须为 64 位十六进制。
- 生产日期必须使用 `YYYY-MM-DD` 且不能是未来日期。
- 业务时间必须使用 RFC3339，且不能比交易时间晚五分钟以上。
- 温湿度必须在物理合理范围。
- 收货和运输温度必须处于批次设定的安全范围。
- 单品数量不能超过批次申报数量。
- 已售单品不能重复销售。

## 8. 自动测试

当前包含以下主要测试：

1. 完整七阶段供应链生命周期。
2. 事件按时间排序。
3. 事件哈希链连续。
4. 错误组织调用被拒绝。
5. 越级状态流转被拒绝。
6. 重复批次和单品被拒绝。
7. 单品数量上限。
8. 温度安全范围。
9. 重复销售。
10. 批次历史隔离。
11. 公开查询和供应商索引。
12. 非法凭证和未来业务时间。

验收结果：

```text
go test -mod=vendor ./...          PASS
go test -mod=vendor -race ./...    PASS
go vet -mod=vendor ./...           PASS
go build -mod=vendor ./...         PASS
statement coverage                 65.8%
CCAAS 容器启动冒烟测试              PASS
```

在 Windows PowerShell 项目根目录可以一键执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\test-foodtrace.ps1
```

需要同时重建 Docker 镜像时：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\test-foodtrace.ps1 -BuildImage
```

## 9. 可部署产物

CCAAS 镜像：

```text
foodtrace_ccaas_image:latest
镜像 ID: sha256:34da9015c2dd5f47de6de33f055cf5d864e5a34ac77e6532f5ff2359e042624f
```

链码包：

```text
chaincode/foodtrace/dist/foodtrace_1.0.tar.gz
```

Package ID：

```text
foodtrace_1.0:41dd0e9ae41ef12030a12547d4e7db0e311707b4b6a273a06dd5fce83dbf079e
```

链码包只包含 CCAAS 连接信息，大小约 469 字节；实际业务程序位于
`foodtrace_ccaas_image:latest` 镜像中。

## 10. 当前边界

以下功能属于下一阶段：

- 创建 `SupplierMSP`、`ProcessorMSP`、`LogisticsMSP` 和 `RetailerMSP`。
- 四个组织的真实 Peer、证书、背书和交易调用。
- 四组织端到端业务演示。
- Node.js Gateway、数据库、网页和二维码。
- 高频 IoT 遥测和链下摘要锚定。
