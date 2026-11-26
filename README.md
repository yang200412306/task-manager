# 练习二：智能任务管理系统（Node.js + Express + Supabase）

一个真正能存数据的任务系统：Express 提供 API，Supabase 存储数据，浏览器页面操作。仓库同时支持两条上线路线。

- **GitHub Pages（已上线，纯前端）**：https://yang200412306.github.io/task-manager/
- **Vercel（Serverless，跑 Express）**：按第七节导入部署，得到 `xxx.vercel.app`
- 仓库：https://github.com/yang200412306/task-manager

## 完整链路

注册 Supabase → 建数据表 → 本地填密钥跑通 → 推 GitHub → 选 Pages（无后端）或 Vercel（有 API）上线

> 第六节是已上线的 Pages 方案，第七节是 Vercel 方案，第八节是 Render / 云服务器 / 内网穿透等备选。

---

## 一、注册 Supabase 并创建项目

1. 打开 https://supabase.com ，用 GitHub 账号 Sign Up / 登录。
2. 点击 `New Project`：
   - Name：`task-manager-你的名字`
   - Database Password：点 `Generate` 生成并**复制保存**
   - Region：选 **Singapore（新加坡）**（离国内最近，延迟最低）
3. 等待约 2 分钟，项目创建完成。

## 二、创建数据表（含 RLS 策略）

1. 进入项目，左侧菜单 `SQL Editor` → `New query`。
2. 打开本项目 `supabase/schema.sql`，复制**全部内容**粘贴进去。
3. 点击 `Run`，看到 `Success. No rows returned` 即成功。
4. 左侧 `Table Editor` 中能看到 `tasks` 表，字段为：
   `id`、`title`（标题）、`priority`（优先级）、`completed`（完成状态）、`created_at`（创建时间）。

> SQL 中已开启行级安全（RLS），并配置了 `anon` 角色的增删改查策略，课堂演示可直接读写，不用再单独处理 RLS 报错。
> `priority` 字段在数据库层面就限定了 `高 / 中 / 低` 三个值，写错会被直接拒绝（比只在前端校验更可靠）。

## 三、获取并填写 Supabase 密钥

1. 在 Supabase 项目左侧点 `Project Settings`（齿轮图标）→ `API`。
2. 复制两项：
   - `Project URL`（形如 `https://xxxx.supabase.co`，**结尾不要带斜杠**）
   - `anon public` key（`eyJ` 开头的一长串）
3. 在项目根目录，把 `.env.example` 复制一份并改名为 `.env`，填入这两项：

   ```
   SUPABASE_URL=https://你的项目ID.supabase.co
   SUPABASE_ANON_KEY=eyJ你的anon公开key
   PORT=3000
   ```

   `.env` 已被 `.gitignore` 忽略，不会提交到 GitHub。

> 用的是 `anon` 公开密钥，不是 `service_role` 密钥 —— 后者权限过大，绝不能放到前端项目里。

## 四、本地运行

```bash
npm install
npm start
```

浏览器打开 http://localhost:3000 ，添加几条任务、刷新页面数据仍在，即本地跑通。
开发时可用 `npm run dev`（Node 18+ 自带 `--watch`，改代码自动重启）。

打开页面后右上角状态点应为绿色「已连接 Supabase」；如果是灰色「密钥未配置」，说明 `.env` 没填或没重启服务。

## 五、推送到 GitHub

1. GitHub 右上角 `+` → `New repository`，名字填 `task-manager-你的名字`，选 **Public**，不勾选 README，创建。
2. 本目录终端依次执行：

   ```bash
   git init
   git add .
   git commit -m "练习二：智能任务管理系统"
   git branch -M main
   git remote add origin https://github.com/你的用户名/task-manager-你的名字.git
   git push -u origin main
   ```

   推送前可先 `git status` 确认 `.env` 没有被加进去（它应该在 ignored 列表里）。

## 六、GitHub Pages 部署（已配置，无后端）

`docs/` 目录是一份**纯前端版本**，浏览器直接调 Supabase REST 接口，不依赖 Express，因此可以托管在 GitHub Pages 上，得到一个公网网址。

- 线上地址：`https://yang200412306.github.io/task-manager/`
- Pages 源：`main` 分支的 `/docs` 目录（仓库 Settings → Pages 里设置，已通过 API 开启）
- 首次打开会要求填 `Project URL` 和 `anon public key`，只存在本机 `localStorage`，不会上传
- 点右上角「复制分享链接」会生成带 `?sb_url=…&sb_key=…` 的链接，发给别人可直接用；页面打开后会自动把密钥从地址栏抹掉

> `anon` key 本来就是设计成可公开在前端的（受 RLS 约束），所以放链接里不算泄密；但 `service_role` key 绝对不能这样用。
> `docs/` 版把 RLS 放开给 `anon` 读写，方便课堂演示；真实项目应改成 Supabase Auth + 按用户隔离的策略。

本地预览 `docs/` 版（不需要 Express）：

```bash
cd docs
python3 -m http.server 4000     # 打开 http://localhost:4000
```

两个版本的差别：`server.js` 版有后端、密钥留在服务端；`docs/` 版无后端、密钥在浏览器里，换来的是能直接上 GitHub Pages。

## 七、Vercel 部署（Serverless）

仓库已按 Vercel 的 Serverless 形态改好：`server.js` 只在直接运行时 `listen`，被平台调用时导出 Express `app`；根目录的 `vercel.json` 把所有请求交给这个函数。

**最快方式：一键导入（不用装 CLI）**

1. 打开 <https://vercel.com/new/clone?repository-url=https://github.com/yang200412306/task-manager>，用 GitHub 账号登录授权
2. 仓库选 `task-manager`，Framework Preset 保持 **Other**
3. 展开 `Environment Variables`，加两条（必须，否则接口会返回「尚未配置密钥」）：
   - `SUPABASE_URL` = 你的 Project URL
   - `SUPABASE_ANON_KEY` = 你的 anon public key
4. 点 `Deploy`，约 1~2 分钟得到 `https://task-manager-xxxx.vercel.app`
5. 手机和电脑分别打开，能看到同一份任务数据，即完成

**命令行方式（本机已装 CLI）**

```bash
npm i -g vercel          # 已装可跳过
vercel login             # 浏览器授权
vercel link              # 关联/新建项目
vercel env add SUPABASE_URL production
vercel env add SUPABASE_ANON_KEY production
vercel --prod
```

**注意事项**
- Serverless 是无状态的，每次请求都可能冷启动，首屏比常驻服务慢 1~2 秒，属正常
- 免费 Hobby 套餐有每月调用额度，课堂演示够用
- `vercel.app` 域名在国内访问可能不稳定，打不开时换网络或用 Pages 版演示
- 环境变量改完必须 **Redeploy** 才生效；`.env` 不会被上传，密钥只存在平台侧
- 本机验证过 Serverless 调用方式（只导出 app、不监听端口），增删改查与静态页均正常；Vercel 线上效果以你实际部署为准

## 八、其他部署方式（Render / 云服务器 / 内网穿透）

本项目是标准 Node 应用，只需要一个能执行 `node server.js` 的环境，没有任何平台专属文件。

### 方案 A：Render 免费云（最省事，推荐课堂作业用）

1. 打开 https://render.com ，用 GitHub 账号登录（免费注册**不需要信用卡**）。
2. 右上 `New` → `Web Service` → 选择刚推上去的仓库（首次需要授权 Render 读取 GitHub）。
3. 填写配置：
   - Language / Runtime：**Node**
   - Build Command：`npm install`
   - Start Command：`npm start`
   - Instance Type：**Free**
   - Region：**Singapore**
4. 展开 `Environment Variables`，逐条添加：
   - `SUPABASE_URL` = 你的 Project URL
   - `SUPABASE_ANON_KEY` = 你的 anon key
   - `NODE_VERSION` = `20`（可选，锁版本更稳）
5. 点击 `Create Web Service`，等 2~3 分钟，得到 `https://task-manager-xxxx.onrender.com`。

也可以更省一步：仓库里已带 `render.yaml`，在 Render 用 `New` → `Blueprint` 选仓库，它会自动读好配置，你只需填两个密钥。

**免费实例的两个特点（提前知道免得踩坑）：**
- 15 分钟无人访问会休眠，下次打开要等 30~60 秒冷启动，属正常现象，不是挂了。
- 免费实例每月有额度上限，够作业演示用。

### 方案 B：自己的云服务器 / 任意 Docker 平台（国内访问快）

有服务器（阿里云 / 腾讯云 / 华为云学生机都行）：

```bash
# 1) 装 Node 20（Ubuntu 示例）
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs git

# 2) 拉代码、装依赖
git clone https://github.com/你的用户名/task-manager-你的名字.git
cd task-manager-你的名字
npm install --omit=dev

# 3) 写 .env（内容同上）
cp .env.example .env && vi .env

# 4) 用 pm2 常驻运行
sudo npm i -g pm2
pm2 start server.js --name task-manager
pm2 save && pm2 startup
```

用 Docker 则更干净（仓库已带 `Dockerfile`）：

```bash
docker build -t task-manager .
docker run -d --name task-manager -p 3000:3000 --env-file .env --restart unless-stopped task-manager
```

想用 80 端口 + 域名，加一层 Nginx 反向代理：

```nginx
server {
    listen 80;
    server_name your-domain.com;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

记得在云厂商安全组放行对应端口（80 / 443）。

同样的 `Dockerfile` 也能直接丢给 Railway、Zeabur、Koyeb、Fly.io 等平台使用。

### 方案 C：完全不部署，本地跑 + 内网穿透（手机也能访问）

同一 Wi-Fi 下最简单：`npm start` 后，手机浏览器打开 `http://电脑的局域网IP:3000`（IP 用 `ipconfig` / `ifconfig` 查）。

不在同一网络（比如手机流量）时，用免费内网穿透，把本机 3000 端口映射到公网：

```bash
# cpolar（国内，注册后可免费用）
cpolar http 3000
# 或 natapp / ngrok
```

命令会返回一个公网地址，手机直接打开即可。免费隧道每次重启地址会变，作业演示够用。

> 三选一即可，不必都做。验收时只要能证明「换设备打开看到同一份数据」就算达标。

## 九、验收清单

- [ ] Supabase 中存在 `tasks` 表，且 `priority` 带 `高/中/低` 约束
- [ ] 本地 `npm start` 可添加 / 完成 / 删除 / 筛选任务，刷新数据不丢
- [ ] GitHub Pages 网址公网可访问：https://yang200412306.github.io/task-manager/
- [ ] Pages 版首次打开填 URL + anon key 后能正常增删改查（换手机打开同样可用）
- [ ] 手机和电脑分别打开，看到同一份任务数据
- [ ] 提交：Pages 网址 + GitHub 仓库地址 + 一句心得（提问几次、改了哪些提示词）

## 十、接口一览（方便调试和写心得）

| 方法 | 路径 | 说明 | 示例请求体 |
| --- | --- | --- | --- |
| GET | `/api/health` | 健康检查，返回是否已配置密钥 | — |
| GET | `/api/tasks` | 任务列表（按创建时间倒序） | — |
| GET | `/api/tasks?priority=高` | 按优先级筛选（`高`/`中`/`低`） | — |
| POST | `/api/tasks` | 新增任务 | `{"title":"复习索引","priority":"高"}` |
| PATCH | `/api/tasks/:id` | 改完成状态 / 标题 / 优先级 | `{"completed":true}` |
| DELETE | `/api/tasks/:id` | 删除任务（成功返回 204） | — |

所有错误统一返回 `{ "error": "中文说明", "hint": "下一步怎么办" }`，前端会把这两段一起弹出来，不会只显示「请求失败」。

## 十一、常见问题

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 接口 500「尚未配置 Supabase 密钥」 | `.env` 不存在或没读到 | 本地：在项目根目录建 `.env` 后**重启** `npm start`；云平台：检查 Environment Variables 是否保存，改完要重新部署 |
| 报 `row-level security` / `permission denied` | anon 策略没建或角色不对 | 重新执行 `supabase/schema.sql`，确认策略是 `to anon` 且 `with check (true)` |
| 部署成功但页面 404 / 空白 | 启动目录不对，或 `public/` 没上传 | 确认启动命令在项目根目录执行（`npm start`），仓库里能看到 `public/index.html`；本地 `git status` 确认文件都提交了 |
| 页面能打开但列表一直报错 | 服务器访问不了 Supabase | 看部署平台日志；确认 `SUPABASE_URL` 没有多余空格和结尾斜杠 |
| 部署后接口 401「密钥无效」 | anon key 复制错 / 用了 service_role | 重新复制 `anon public` key，注意首尾不要带引号或空格 |
| 中文优先级存不进去 | 表不是用本项目 SQL 建的 | 用本项目 `schema.sql` 重建表，`priority` 只允许 `高/中/低` |
| Render 首次打开要等半分钟 | 免费实例休眠后冷启动 | 正常现象；演示前先访问一次「唤醒」 |
| Render 部署报 `No start command` | 没识别成 Node 项目 | 手动把 Start Command 填成 `npm start`，或在仓库保留 `package.json` |
| 手机打不开局域网地址 | 防火墙 / 不同网段 | 关闭电脑防火墙的 Node 入站拦截，确认手机和电脑在同一 Wi-Fi |
| 删除后列表不刷新 | 浏览器缓存了旧页面 | 强制刷新（Ctrl/Cmd + Shift + R） |
| Pages 打开是空白 / 404 | Pages 源目录没设对 | 仓库 Settings → Pages，Source 选 `Deploy from a branch`，分支 `main`、目录 `/docs` |
| Pages 版提示「密钥无效」 | key 复制不全或有空格 | 重新复制 `anon public` key，整串粘贴，别手动换行 |
| Pages 版连不上库 | Project URL 写错 / 项目被暂停 | URL 以 `https://` 开头且不带结尾斜杠；到 Supabase 控制台确认项目状态 |
| 换设备打开又要填密钥 | 配置只存在本机 | 用页面右上角「复制分享链接」发过去，或手动填一次 |
| Vercel 部署后页面 404 | `vercel.json` 没提交或路由不对 | 确认仓库根目录有 `vercel.json`，且内容是 `routes: /(.*) -> server.js`；改完 Redeploy |
| Vercel 接口 500「尚未配置密钥」 | 环境变量没加或没重新部署 | Settings → Environment Variables 加两条后点 Redeploy（旧部署不会自动读新变量） |
| Vercel 部署成功但很慢 | Serverless 冷启动 | 正常；连续访问会快，或改用 Render 常驻实例 |

## 十二、文件说明

```
task-manager/
├── server.js              # Express 服务器：REST API + 托管前端 + 错误翻译
├── package.json           # 依赖与启动脚本
├── .env.example           # 环境变量模板（复制为 .env 填写）
├── .gitignore             # 忽略 node_modules 与 .env
├── render.yaml            # Render 一键部署蓝图（替代 vercel.json）
├── Dockerfile             # 通用容器镜像（云服务器 / Railway / Zeabur 等）
├── .dockerignore
├── vercel.json            # Vercel Serverless 路由（所有请求交给 server.js）
├── .vercelignore          # Vercel 上传时忽略的文件
├── docs/
│   └── index.html         # GitHub Pages 版（纯前端直连 Supabase，无需后端）
├── supabase/
│   └── schema.sql         # 建表 + 索引 + RLS 匿名策略
└── public/
    └── index.html         # 前端页面（单文件，含样式与逻辑）
```

与原文档的差异：删除了 `vercel.json`（Vercel 专属路由配置），改为 GitHub Pages（`docs/`）+ `render.yaml` + `Dockerfile` 三条路线；README 第六节是已上线的 Pages 方案，第七节是保留 Express 的替代部署；补了接口表、参数校验说明和更细的排错表。

## 十三、拓展挑战（学有余力）

- 增加深色模式、任务完成率统计（页面已带完成率，可继续做图表）。
- 给任务加「截止日期」，按逾期天数排序。
- 研究 Supabase Auth，实现登录后只能看到自己的任务（届时把 RLS 策略从 `to anon` 改成按 `auth.uid()` 过滤）。
- 加 `PATCH` 改标题的入口，做成行内编辑。

> （注：部分内容由豆包 AI 生成）
