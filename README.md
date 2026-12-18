# 从小镇邮差到世界首富

一个 Three.js 3D 空岛骑马送货经营游戏。在 14 座空岛之间接单、飞行、躲避障碍、交货并赚取金币。集齐 15 类商品、完成房屋扩建与骑术训练后获得「世界首富」永久成就，此后仍可继续游戏。

![四位邮差在风铃街市的合照](cover.png)

## 试玩

[Vibe Hub 在线试玩](https://gamesvibe.app/play/eIUpait27Yx0v5nvYj-ha)。也可直接用支持 WebGL 的桌面浏览器打开 `index.html`，或访问 [GitHub Pages](https://wxfdec1217-cloud.github.io/sky-courier-tycoon/)。

- L 查看订单，M 航图，B 背包及收集清单，C 衣橱，N 好友房间，G 人物动作。
- 进入自己的小屋后按 H 装修。把家具从左侧家具背包拖入房间，拖动时按 R 旋转，拖回背包收纳。可免费切换整体风格，新的家具与扩建在风铃街市橡木家具店购买。
- 地面可以挥手、跳舞、鞠躬、坐下或欢呼，移动时结束动作。好友房间同步角色动作。
- WASD 移动或操控飞马，空格上升、Q 下降、Shift 冲刺、F 辅助对准航向。
- E 交互与签收，Esc 暂停。地面拖动旋转视角、滚轮缩放。

首次打开时等待加载完成、领取邮差任命书、输入姓名并确认装扮。刷新后可继续游戏。

存档保存在当前浏览器。支持单机经营与自由飞行，以及最多 4 名玩家的好友房间。进入 Vibe Hub 试玩页并完成账号授权，创建房间后把六位房号发给好友，好友输入同一房号即可加入。好友可以在同一座岛上相遇并一起骑飞马，各自保存金币、订单和升级进度。离线版的本地双窗口测试只在同一浏览器和同源页面间通信。

## 开发

需要 Node.js 22.12+（推荐 Node.js 24）。

~~~sh
npm install
npm run dev
npm test
npm run build
~~~

入口为 sky-island.html 与 src/courier.js。构建命令从发行版恢复运行时素材并输出 output/sky-island-offline.html。

## 技术及素材

Three.js、Vite。空岛草甸和岩体参考 stylized-meadow 与 rock-cliff-lab，并保留两者的许可证及 Three.js 许可证。模型为项目自制和已有场景素材，运行时模型包含在发行版中，相关第三方素材遵循原有授权。
