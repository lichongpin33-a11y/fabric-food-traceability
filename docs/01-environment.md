# 阶段一：WSL2、Docker 与 Fabric 环境

## 1. 阶段目标

本阶段不开发食品溯源业务，只验证以下基础设施能够工作：

1. Windows 可以运行 Linux 开发环境。
2. Docker 可以运行 Fabric 节点和链码容器。
3. Fabric Peer、Orderer 和通道能够正常启动。
4. 链码能够安装、批准、提交、查询和写入。

这一层完成以后，后续开发食品批次、流转事件和消费者扫码查询才有可靠基础。

## 2. 已安装环境

| 项目 | 版本或位置 |
| --- | --- |
| Windows | Windows Build 22631.6199 |
| WSL | 3.0.5.0，WSL2 |
| Linux | Ubuntu 24.04.5 LTS |
| WSL 发行版名称 | `fabric-ubuntu` |
| WSL 虚拟磁盘 | `D:\WSL\fabric-ubuntu\ext4.vhdx` |
| Docker Engine | 29.1.3 |
| Docker Compose | 2.40.3 |
| Ubuntu Go | 1.22.2 |
| 链码所需 Go 工具链 | 1.25.0，由 Go 自动下载 |
| Fabric | 2.5.16，Commit `f871cf9` |
| fabric-samples | Commit `5789681b4f4d24e58fa40f19a69f5496892374b6` |

Ubuntu 中的主要目录：

```text
/home/fabric/fabric-samples
/home/fabric/fabric-samples/bin
/home/fabric/fabric-samples/config
/home/fabric/fabric-samples/foodtrace
/home/fabric/foodtrace-network
/home/fabric/foodtrace-api
```

## 3. 为什么使用 WSL 中的 Docker Engine

Fabric 节点本质上是 Linux 容器，在 Linux 环境中运行最直接。本机当前 Docker
Desktop 官方下载地址受到网络限制，因此使用 Ubuntu 内部的 Docker Engine。

它和 Docker Desktop 的关键能力相同：

1. 管理镜像和容器。
2. 创建 Docker 网络。
3. 为 Peer 提供 Docker Socket。
4. 运行 Orderer、Peer 和链码服务。

WSL 虚拟磁盘位于 D 盘，因此 Ubuntu、Docker 镜像和账本数据不会大量占用 C 盘。

## 4. 进入开发环境

在 PowerShell 中执行：

```powershell
wsl -d fabric-ubuntu
```

进入 Ubuntu 后检查版本：

```bash
peer version
orderer version
docker version
docker compose version
go version
```

Fabric 命令已经通过 `/usr/local/bin` 加入系统路径。

## 5. 正式网络运维入口

项目根目录只保留正式的四组织网络脚本：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Start
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Status
```

脚本会同步 `network/foodtrace/` 和 `chaincode/foodtrace/`，并创建隐藏的 WSL
保活进程，避免 WSL2 自动休眠导致 Peer、Orderer 和链码容器停止。

业务回归测试：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Demo
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Negative
```

## 6. 正式四组织网络

```bash
docker ps --format "table {{.Names}}\t{{.Status}}"
```

网络包含：

- `orderer.foodtrace.com`：Raft 排序节点。
- `peer0.supplier.foodtrace.com`：供应商 Peer。
- `peer0.processor.foodtrace.com`：加工厂 Peer。
- `peer0.logistics.foodtrace.com`：物流商 Peer。
- `peer0.retailer.foodtrace.com`：零售商 Peer。
- `foodtracechannel`：正式业务通道。
- 四个 `foodtrace` CCAAS 链码服务。

查看当前链码定义：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Status
```

## 7. 停止和重新启动

保留账本并停止容器：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Pause
```

重新启动并复用已有证书、通道和账本：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Start
```

仅在明确需要清空全部链上数据时才使用：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Reset
```

## 8. 链码验收

正式链码使用 Fabric 2.5 支持的 Chaincode-as-a-Service 模式。单独验证 Go
源码、测试和构建：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\test-foodtrace.ps1
```

完整四组织业务、身份权限和 `3/4` 背书策略由 `Demo`、`Negative` 和 API
端到端测试共同验证。

## 9. 已知问题与处理

### Docker Hub 网络超时

本机无法稳定连接 Docker Hub。Fabric 官方镜像通过 DaoCloud 公共镜像端点下载，
随后在本地重新标记为 Fabric 标准名称。

下载完成后通过镜像标签核对：

- `org.opencontainers.image.source=https://github.com/hyperledger/fabric`
- `org.opencontainers.image.version=v2.5.16`
- `org.opencontainers.image.revision=f871cf92a026aba7b12e6f06d71ded3e6e659d71`

### Go 模块下载超时

默认 `proxy.golang.org` 在当前网络超时。执行链码相关 Go 命令时使用：

```bash
export GOPROXY=https://goproxy.cn,direct
export GOSUMDB=sum.golang.google.cn
```

### WSL localhost 代理警告

每个 WSL 命令会显示 `localhost 代理配置` 警告。当前 WSL 使用 NAT 网络，无法
直接继承 Windows 的 localhost 代理。由于 Docker、APT、Go 代理和 Fabric 均已
验证可用，该提示暂不阻塞项目。

### Windows PowerShell 5.1 兼容性

Windows 自带的 `powershell.exe` 会把 WSL 的代理警告视为错误，并且会改写
直接传给 Bash 的 JSON 参数。运维脚本已做两项兼容处理：

1. 将 WSL 标准错误写入临时文件，只在命令真正失败时显示。
2. 将链码查询命令进行 Base64 编码后再交给 Bash，避免引号被 PowerShell 删除。

已经使用 `powershell.exe -NoProfile` 验证 `Status` 和 `Test` 两个操作。

## 10. 下一步

下一阶段开始正式食品溯源设计：

1. 定义批次、单品和流转事件数据模型。
2. 实现状态机和身份权限校验。
3. 使用复合键建立批次历史索引。
4. 编写 Go 单元测试。
