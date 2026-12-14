# 阶段五：网页端与消费者二维码溯源

## 1. 最终页面结构

网页端由 Express 直接托管，不需要额外启动 Vite 开发服务器：

```text
http://localhost:3000/login       企业登录 / 消费者验证
http://localhost:3000/            按角色显示的企业工作台
http://localhost:3000/verify      相机扫码或手工输入令牌
http://localhost:3000/trace/<token>  消费者溯源结果
```

页面使用暖白、墨绿与香槟金作为主色，宋体标题配合高留白。目标不是做成
传统后台管理系统，而是让“食品品质”和“链上可信”同时被感受到。

## 2. 企业工作台

四个演示账号登录后会看到不同角色对应的下一步动作：

| 角色 | 工作台操作 |
|---|---|
| 供应商 | 新建食品批次、生成检验证书 SHA-256 指纹 |
| 加工中心 | 接收批次、完成加工、生成独立单品 |
| 冷链物流 | 录入承运商、车辆、起终点与温湿度 |
| 精品零售 | 门店收货、确认上架、售出单个商品 |

企业工作台包括：

- 经营概览：批次、运输、单品和销售指标
- 批次管理：搜索、状态、数量、链上更新时间与详情
- 单品档案：独立产品编号、二维码、履历与销售
- 冷链观察：最近环境记录及安全温度范围比较
- 完整履历弹窗：事件时间线与批次内全部单品

业务身份始终由 JWT 决定，前端隐藏或显示按钮只是用户体验。真正的权限
检查仍由 API 和 Fabric 链码完成。

## 3. 单品二维码

加工中心生成单品时，系统创建：

```text
productId    BATCH-...-P0001
traceToken   24 字节随机令牌
traceUrl     http://localhost:3000/trace/<traceToken>
```

二维码由后端本地生成，不依赖第三方二维码网站：

```text
GET /api/public/qr/<traceToken>.svg
```

工作台中可以预览、复制链接、下载 SVG 或直接打开消费者页面。

## 4. 消费者验证

消费者有两种验证方式：

1. 用手机或电脑浏览器扫描商品二维码，自动打开 `/trace/<token>`。
2. 在 `/verify` 页面开启相机扫描，或粘贴令牌/完整链接。

相机扫描使用浏览器原生 `BarcodeDetector`。最新版 Chrome / Edge 支持较好；
不支持时仍可手工粘贴，不影响核心溯源功能。

消费者页面只展示适合公开的信息：

- 产品、品种、产地和生产日期
- 安全温度范围与最近冷链温度
- 供应商、加工厂、物流商和零售商记录
- 事件哈希与最终区块证明

内部证书主体 ID 和交易 ID 不对外开放，避免泄露不必要的身份与网络信息。

## 5. 手机扫码演示注意事项

二维码默认编码 `PUBLIC_TRACE_BASE_URL`，当前值为：

```text
http://localhost:3000
```

如果使用电脑摄像头识别二维码，本机浏览器可以正常打开该地址。若要用物理
手机扫描，`localhost` 指手机会指向自己，需要把 `.env` 改为电脑在局域网中的
地址，例如：

```text
PUBLIC_TRACE_BASE_URL=http://192.168.1.20:3000
```

同时要允许 Windows 防火墙访问 3000 端口。正式部署必须使用 HTTPS。

浏览器通常只允许网页在 `localhost` 或 HTTPS 环境调用相机。局域网 IP 测试
时若相机受限，可先使用手动令牌验证，正式上线时配置 HTTPS。

## 6. 运行和验收

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-network.ps1 -Action Start
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-api.ps1 -Action Start
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-api.ps1 -Action Test
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-api.ps1 -Action UiTest
```

`Test` 验证业务与链上写入，`UiTest` 验证网页页面和浏览器运行情况。

最近一次界面验收：

```text
登录页             通过
企业工作台         通过
二维码弹窗         通过
消费者溯源页       通过
移动端工作台       通过
移动端消费者验证   通过
浏览器异常         0
```

## 7. 截图

### 企业登录

![企业登录](../artifacts/ui/01-login.png)

### 企业工作台

![企业工作台](../artifacts/ui/02-dashboard.png)

### 消费者溯源二维码

![消费者溯源二维码](../artifacts/ui/03-qr-modal.png)

### 消费者链上溯源

![消费者链上溯源](../artifacts/ui/05-consumer-trace.png)

### 移动端工作台

![移动端工作台](../artifacts/ui/04-mobile-dashboard.png)

### 移动端消费者验证

![移动端消费者验证](../artifacts/ui/06-mobile-verify.png)

## 8. 项目边界

当前系统已经满足课程项目的完整业务闭环。若继续产品化，应优先处理：

- 真实企业 SSO 与权限管理，替换演示密码
- 文件/图片证据上传与内容寻址存储
- 真实温湿度传感器签名和自动上链
- HTTPS、反向代理与数据库审计投影
- 商品图片、证书 PDF 和二维码印刷排版
