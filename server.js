/**
 * 练习二：智能任务管理系统
 * Express 提供 REST API + 托管前端页面，Supabase 负责数据持久化。
 *
 * 环境变量：SUPABASE_URL / SUPABASE_ANON_KEY（见 .env.example）
 */
require('dotenv').config();

const fs = require('fs');
const path = require('path');
const express = require('express');
const { createClient } = require('@supabase/supabase-js');

const PORT = Number(process.env.PORT) || 3000;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const PRIORITIES = ['高', '中', '低'];
const TITLE_MAX = 120;

/**
 * 前端目录：本地运行时是 ./public；
 * 放到 Vercel 的 Serverless 函数里时，__dirname 可能落在 /var/task，兜底用 cwd。
 */
const PUBLIC_DIR = [path.join(__dirname, 'public'), path.join(process.cwd(), 'public')].find(
  (dir) => fs.existsSync(path.join(dir, 'index.html'))
) || path.join(__dirname, 'public');

/** 只有在两项密钥都填写时才创建客户端，避免启动即崩溃 */
const supabase =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

const app = express();
app.use(express.json({ limit: '1mb' }));

/* ---------------------------------- 工具函数 ---------------------------------- */

/** 把 Supabase 返回的行统一成前端友好格式 */
function toTask(row) {
  return {
    id: String(row.id),
    title: row.title,
    priority: row.priority,
    completed: row.completed,
    created_at: row.created_at,
  };
}

/** 把 Supabase / 网络错误翻译成看得懂的中文提示 */
function explainError(error) {
  const message = error?.message || String(error);
  const code = error?.code || '';

  if (code === '42501' || /row-level security|permission denied/i.test(message)) {
    return {
      status: 500,
      error: '数据库行级安全（RLS）拦截了请求',
      hint: '请到 Supabase 的 SQL Editor 重新执行 supabase/schema.sql，确保 anon 匿名访问策略已创建',
    };
  }
  if (code === '23514') {
    return {
      status: 400,
      error: '数据校验失败：优先级只能是「高 / 中 / 低」，标题长度 1~120 字',
      hint: '确认表是用本项目 schema.sql 创建的',
    };
  }
  if (code === '23505') {
    return { status: 409, error: '数据已存在（唯一约束冲突）', hint: message };
  }
  if (code === '42P01' || /relation .* does not exist/i.test(message)) {
    return {
      status: 500,
      error: '数据库里还没有 tasks 表',
      hint: '请先执行 supabase/schema.sql',
    };
  }
  if (/fetch failed|ENOTFOUND|ETIMEDOUT|getaddrinfo/i.test(message)) {
    return {
      status: 502,
      error: '连不上 Supabase，请检查网络或 SUPABASE_URL 是否写错',
      hint: message,
    };
  }
  if (/Invalid API key|apikey/i.test(message)) {
    return {
      status: 401,
      error: 'Supabase 密钥无效',
      hint: '请重新复制 Project Settings → API 里的 anon public key，注意不要多空格',
    };
  }
  return { status: 500, error: '服务器处理失败', hint: message };
}

function fail(res, error) {
  const info = explainError(error);
  console.error('[supabase error]', error);
  return res.status(info.status).json(info);
}

/** 保证已配置密钥，没配置直接给前端明确提示 */
function ensureClient(res) {
  if (supabase) return true;
  res.status(500).json({
    error: '尚未配置 Supabase 密钥',
    hint: '在项目根目录创建 .env（可复制 .env.example），填写 SUPABASE_URL 与 SUPABASE_ANON_KEY 后重启服务',
  });
  return false;
}

/** 解析并校验 id */
function parseId(value) {
  if (!/^\d+$/.test(String(value))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

/* ----------------------------------- 接口 ----------------------------------- */

// 健康检查：不需要数据库，用来确认服务本身活着
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    supabaseConfigured: Boolean(supabase),
    time: new Date().toISOString(),
  });
});

// 查询任务列表，可按优先级筛选
app.get('/api/tasks', async (req, res) => {
  if (!ensureClient(res)) return;

  const priority = req.query.priority;
  if (priority && !PRIORITIES.includes(priority)) {
    return res.status(400).json({
      error: `优先级参数无效：${priority}`,
      hint: 'priority 只能是 高 / 中 / 低',
    });
  }

  let query = supabase
    .from('tasks')
    .select('id, title, priority, completed, created_at')
    .order('created_at', { ascending: false });

  if (priority) query = query.eq('priority', priority);

  const { data, error } = await query;
  if (error) return fail(res, error);

  return res.json((data || []).map(toTask));
});

// 新增任务
app.post('/api/tasks', async (req, res) => {
  if (!ensureClient(res)) return;

  const rawTitle = req.body?.title;
  const title = typeof rawTitle === 'string' ? rawTitle.trim() : '';
  const priority = req.body?.priority ?? '中';

  if (!title) {
    return res.status(400).json({ error: '任务标题不能为空' });
  }
  if (title.length > TITLE_MAX) {
    return res.status(400).json({ error: `任务标题最多 ${TITLE_MAX} 个字符` });
  }
  if (!PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: '优先级只能是 高 / 中 / 低' });
  }

  const { data, error } = await supabase
    .from('tasks')
    .insert({ title, priority, completed: false })
    .select('id, title, priority, completed, created_at')
    .single();

  if (error) return fail(res, error);
  return res.status(201).json(toTask(data));
});

// 更新任务：completed / title / priority 任意组合
app.patch('/api/tasks/:id', async (req, res) => {
  if (!ensureClient(res)) return;

  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: '任务 id 必须是正整数' });
  }

  const patch = {};
  const body = req.body || {};

  if (body.completed !== undefined) {
    if (typeof body.completed !== 'boolean') {
      return res.status(400).json({ error: 'completed 必须是布尔值（true / false）' });
    }
    patch.completed = body.completed;
  }

  if (body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) return res.status(400).json({ error: '任务标题不能为空' });
    if (title.length > TITLE_MAX) {
      return res.status(400).json({ error: `任务标题最多 ${TITLE_MAX} 个字符` });
    }
    patch.title = title;
  }

  if (body.priority !== undefined) {
    if (!PRIORITIES.includes(body.priority)) {
      return res.status(400).json({ error: '优先级只能是 高 / 中 / 低' });
    }
    patch.priority = body.priority;
  }

  if (Object.keys(patch).length === 0) {
    return res.status(400).json({ error: '没有需要更新的字段', hint: '可传 completed / title / priority' });
  }

  const { data, error } = await supabase
    .from('tasks')
    .update(patch)
    .eq('id', id)
    .select('id, title, priority, completed, created_at')
    .maybeSingle();

  if (error) return fail(res, error);
  if (!data) return res.status(404).json({ error: '任务不存在或已被删除' });

  return res.json(toTask(data));
});

// 删除任务
app.delete('/api/tasks/:id', async (req, res) => {
  if (!ensureClient(res)) return;

  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: '任务 id 必须是正整数' });
  }

  const { error, count } = await supabase
    .from('tasks')
    .delete({ count: 'exact' })
    .eq('id', id);

  if (error) return fail(res, error);
  if (!count) return res.status(404).json({ error: '任务不存在或已被删除' });

  return res.status(204).end();
});

/* ------------------------------ 静态页面与兜底 ------------------------------ */

app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));

// 未知的 /api 路径统一返回 JSON，别让前端拿到一坨 HTML
app.use('/api', (req, res) => {
  res.status(404).json({ error: `接口不存在：${req.method} ${req.originalUrl}` });
});

// 其余路径交给前端页面（单页式体验）
app.get('*', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// 统一的错误兜底
app.use((err, req, res, next) => {
  console.error('[server error]', err);
  if (res.headersSent) return next(err);
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ error: '请求体不是合法的 JSON' });
  }
  res.status(500).json({ error: '服务器内部错误', hint: err.message });
});

// 本地/服务器直接运行时才监听端口；被 Vercel 的 Serverless 函数 require 时只导出 app
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`\n  任务管理系统已启动：http://localhost:${PORT}`);
    console.log(`  Supabase 配置：${supabase ? '已就绪' : '未配置（请填写 .env）'}\n`);
  });
}

module.exports = app;
