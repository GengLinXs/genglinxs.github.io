# 匿名问答（Q&A）后端配置

站点的问答区由 Supabase 提供后端，GitHub Pages 仍只托管静态页面。
访客无需注册即可匿名提问、给问题和博主回复点赞；管理员用 Supabase Auth
邮箱密码登录 `/qa-admin/` 回复或删除提问/回复。

## 1. 创建 Supabase 项目

1. 登录 <https://supabase.com/dashboard>，新建一个项目。
2. 在 **Project Settings → API** 复制：
   - **Project URL**
   - **anon public key**

不要复制或填写 `service_role` key；该密钥不能出现在静态站点中。

## 2. 创建管理员账号

在 Supabase 的 **Authentication → Users** 中新建用户，填写你的管理员邮箱和密码，
并勾选自动确认用户（Auto Confirm User）。

## 3. 初始化数据库

在 Supabase 的 **SQL Editor** 中打开并整段运行
[`schema.sql`](schema.sql)，运行前把文件末尾的 `YOUR_ADMIN_EMAIL` 替换为第 2 步
创建的管理员邮箱。

运行完可在 SQL Editor 执行文件末尾注释中的验证查询，确认管理员已绑定。

## 4. 填写站点配置

编辑仓库里的 `_data/qa.yml`：

```yaml
supabase_url: "https://YOUR_PROJECT.supabase.co"
supabase_anon_key: "YOUR_ANON_PUBLIC_KEY"
```

提交并推送后，GitHub Pages 即可使用问答区。后台地址为：

<https://genglinxs.github.io/qa-admin/>

该地址不会出现在导航或站点地图中，也不会被搜索引擎索引。

## 数据与权限

- `qa_questions`：匿名提问。
- `qa_answers`：只有管理员可以写入的回复。
- `qa_question_likes` / `qa_answer_likes`：按浏览器生成的匿名访客 ID 记录，
  同一浏览器对同一对象只能点一次赞，可再次点击取消。
- 浏览器端不保存任何管理员密钥；管理员权限由 Supabase Auth + RLS 判定。
- 管理员可直接删除任意提问（同时删除其回复与点赞）或任意回复。
