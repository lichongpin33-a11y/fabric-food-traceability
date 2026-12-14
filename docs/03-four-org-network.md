# 阶段三：四组织 Fabric 网络与业务闭环

## 1. 阶段结果

本阶段完成了真实的四组织 Fabric 网络，不再使用 Test Network 中只有
`Org1MSP`、`Org2MSP` 的教学拓扑。

组织如下：

| 组织 | MSP | Peer | 端口 |
| --- | --- | --- | --- |
| 供应商 | `SupplierMSP` | `peer0.supplier.foodtrace.com` | `7051` |
| 加工厂 | `ProcessorMSP` | `peer0.processor.foodtrace.com` | `9051` |
| 物流商 | `LogisticsMSP` | `peer0.logistics.foodtrace.com` | `10051` |
| 零售商 | `RetailerMSP` | `peer0.retailer.foodtrace.com` | `11051` |
| 排序组织 | `OrdererMSP` | `orderer.foodtrace.com` | `7050`、`7053` |

四个 Peer 均加入：

```text
foodtracechannel
```

## 2. 链码部署状态

```text
Chaincode:  foodtrace
Version:    1.2
Sequence:   3
Package ID: foodtrace_1.0:41dd0e9ae41ef12030a12547d4e7db0e311707b4b6a273a06dd5fce83dbf079e
```

四个组织批准状态：

```text
SupplierMSP:  true
ProcessorMSP: true
LogisticsMSP: true
RetailerMSP:  true
```

背书策略：

```text
OutOf(3,
  'SupplierMSP.peer',
  'ProcessorMSP.peer',
  'LogisticsMSP.peer',
  'RetailerMSP.peer'
)
```

## 3. CCAAS 服务

```text
peer0supplier_foodtrace_ccaas
peer0processor_foodtrace_ccaas
peer0logistics_foodtrace_ccaas
peer0retailer_foodtrace_ccaas
```

上述四个容器均运行食品链码镜像：

```text
foodtrace_ccaas_image:latest
sha256:34da9015c2dd5f47de6de33f055cf5d864e5a34ac77e6532f5ff2359e042624f
```

## 4. 完整业务验收

成功演示：

```text
供应商创建和牛批次
-> 加工厂收货
-> 加工厂完成分割和真空包装
-> 加工厂登记两个单品
-> 物流商记录冷链运输
-> 零售商收货
-> 零售商上架
-> 售出两个单品
-> 批次自动售罄
```

验收数据：

```text
Batch:         BATCH-20261129200946-001
Product:       BEEF-20261129200946-0001
Batch status:  SOLD
Sold count:    2
Event count:   11
```

最终溯源记录保存在：

```text
artifacts/demo-timeline.json
```

文件 SHA-256：

```text
FCCC0E1F6E9289D3B8D1C8E0F65FEA18D6C0B782B68FA26409B1B809CFB71878
```

交易由四个组织 Peer 同时背书，满足 `3/4` 策略。

## 5. 反向测试

已通过：

1. 物流商尝试创建批次，被链码角色检查拒绝。
2. 供应商交易只获取供应商和加工厂两个组织的背书，提交时被 `3/4`
   背书策略拒绝。
3. 被拒绝的背书不足交易没有改变账本状态。

## 6. 持久化验收

执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Pause
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Start
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Query
```

结果：

- 五个 Fabric 节点从停止状态恢复。
- 四个 CCAAS 服务自动恢复。
- 链码无需重新升级。
- 消费者查询仍能读取完整和牛溯源记录。

## 7. 关键问题与修正

### Orderer Admin TLS 身份

`osnadmin` 必须使用 Orderer TLS CA 签发的节点客户端证书，而不是 Orderer
组织的普通 Admin MSP 证书。

### Contract API 返回值字段

Fabric Contract API 要求返回值中的非指针字段存在。可售单品的 `soldAt` 和
`soldByMsp` 使用空字符串而不是 `omitempty`，避免返回对象不符合元数据 Schema。

### 同交易内范围查询

Fabric 范围查询不能读取同一交易内尚未提交的写入。批次售罄判断改为在
`FoodBatch.SoldItemCount` 中维护已售数量，不再依赖销售交易内的范围查询。

## 8. 开发环境限制

- 使用 `cryptogen`，适合课程演示，不适合生产。
- 单个 Raft Orderer，不具备排序服务高可用。
- 每个组织一个 Peer，四个 Peer 均在同一台电脑上。
- CCAAS 服务未启用 TLS。
- 生产环境应使用 Fabric CA、HSM、TLS、多个 Orderer 和分布部署。
