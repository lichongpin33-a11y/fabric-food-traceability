# Four-Organization Food Trace Network

## 组织

```text
OrdererMSP
SupplierMSP
ProcessorMSP
LogisticsMSP
RetailerMSP
```

通道：

```text
foodtracechannel
```

## Windows 一键操作

在项目根目录执行：

```powershell
# 启动并部署（首次会自动创建通道和链码）
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Start

# 查看节点、通道和 CCAAS 状态
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Status

# 执行完整和牛供应链演示
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Demo

# 查询最近一次演示的消费者溯源结果
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Query

# 验证错误角色和不足背书会被拒绝
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Negative

# 暂停并保留账本
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Pause

# 删除网络、账本和生成的证书
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Reset
```

`Start` 会先停止旧 Test Network 的三个节点，避免端口冲突。

## Ubuntu 内部脚本

网络文件同步到：

```text
/home/fabric/foodtrace-network
```

手动入口：

```bash
/home/fabric/foodtrace-network/scripts/network.sh start
/home/fabric/foodtrace-network/scripts/network.sh status
/home/fabric/foodtrace-network/scripts/network.sh demo
/home/fabric/foodtrace-network/scripts/network.sh query
/home/fabric/foodtrace-network/scripts/network.sh negative
```

## 生成数据

- `organizations/`：证书和私钥，不提交版本库。
- `channel-artifacts/`：通道创世块。
- `packages/`：CCAAS 链码包。
- `artifacts/`：演示溯源结果。

`Reset` 会删除以上生成数据。普通 `Pause` 不会删除账本卷。
