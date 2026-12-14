# Food Trace Chaincode v0.1

食品批次、单品和流转事件的 Hyperledger Fabric Go 链码。

## 目录

- `model.go`：批次、单品和事件数据结构。
- `contract.go`：业务交易和查询。
- `access.go`：MSP 角色校验。
- `state_machine.go`：合法状态流转。
- `keys.go`：主状态键和复合索引。
- `validation.go`：输入校验。
- `main.go`：CCAAS 服务启动入口。
- `contract_test.go`：单元测试。
- `vendor/`：离线构建依赖。
- `dist/foodtrace_1.0.tar.gz`：CCAAS 链码部署包。

## 本地检查

在 Ubuntu 的链码目录执行：

```bash
go test -mod=vendor ./...
go test -mod=vendor -race ./...
go vet -mod=vendor ./...
go build -mod=vendor ./...
```

也可以在 Windows 项目根目录执行一键检查：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\test-foodtrace.ps1
```

## 构建 CCAAS 镜像

```bash
docker build -t foodtrace_ccaas_image:latest .
```

镜像使用本地 `hyperledger/fabric-ccenv:2.5` 完成静态编译，最终运行镜像只包含
一个静态 Go 可执行文件。

## 部署说明

该链码要求以下组织名称：

```text
SupplierMSP
ProcessorMSP
LogisticsMSP
RetailerMSP
```

当前 Test Network 只有 `Org1MSP` 和 `Org2MSP`，因此只完成模拟身份的单元测试。
待四组织网络建立后，再将同一链码安装到四个组织并执行真实业务流水。
