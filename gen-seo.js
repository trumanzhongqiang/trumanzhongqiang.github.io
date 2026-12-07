/**
 * gen-seo.js — 从 articles.json / projects.json 生成 SEO 静态文件
 *
 * 生成内容：
 *   - sitemap.xml  站点地图
 *   - rss.xml      文章 RSS 订阅源
 *   - llms.txt     面向 AI 引擎的结构化站点索引（GEO/AIO）
 *
 * 用法：文章或项目更新后执行  node gen-seo.js
 * 无第三方依赖，直接 node 运行。
 */

const fs = require('fs');
const path = require('path');

const SITE = 'https://zhongqiang.wang/';
const ROOT = __dirname;

const articles = JSON.parse(fs.readFileSync(path.join(ROOT, 'articles.json'), 'utf8'));
const projects = JSON.parse(fs.readFileSync(path.join(ROOT, 'projects.json'), 'utf8'));

// ---------- helpers ----------

function escXml(s) {
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function pageUrl(docPath) {
    // 与站内链接保持一致：doc 参数做 URL 编码
    return SITE + 'project.html?doc=' + encodeURIComponent(docPath);
}

function isoDate(date) {
    // "2026-03-07" -> W3C；"2026-11" -> 补成当月 01 日
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
    if (/^\d{4}-\d{2}$/.test(date)) return date + '-01';
    return new Date().toISOString().slice(0, 10);
}

function rfc822(date) {
    const base = /^\d{4}-\d{2}$/.test(date) ? date + '-01' : date;
    return new Date(base + 'T09:00:00+08:00').toUTCString();
}

function write(name, content) {
    fs.writeFileSync(path.join(ROOT, name), content.trim() + '\n', 'utf8');
    console.log('✓ generated ' + name);
}

// ---------- 发布过滤（定时发布：未来日期不进任何 SEO 文件） ----------

const sorted = [...articles]
    .filter(a => {
        // 当天零点（北京时间）起即视为已发布；月度日期视为当月 1 日
        const d = /^\d{4}-\d{2}$/.test(a.date) ? a.date + '-01' : a.date;
        return new Date(d + 'T00:00:00+08:00') <= new Date();
    })
    .sort((a, b) => new Date(b.date) - new Date(a.date));

// ---------- sitemap.xml ----------

const staticPages = [
    { loc: SITE, priority: '1.0', changefreq: 'weekly' },
    { loc: SITE + 'list.html?type=writings', priority: '0.8', changefreq: 'weekly' },
    { loc: SITE + 'list.html?type=projects', priority: '0.8', changefreq: 'monthly' }
];

const docPages = [
    ...sorted.map(a => ({ loc: pageUrl(a.path), priority: '0.7', lastmod: isoDate(a.date) })),
    ...projects.map(p => ({ loc: pageUrl(p.path), priority: '0.7' }))
];

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...staticPages, ...docPages].map(p => `    <url>
        <loc>${escXml(p.loc)}</loc>${p.lastmod ? `
        <lastmod>${p.lastmod}</lastmod>` : ''}
        ${p.changefreq ? `<changefreq>${p.changefreq}</changefreq>` : ''}
        <priority>${p.priority}</priority>
    </url>`).join('\n')}
</urlset>`;

write('sitemap.xml', sitemap);

// ---------- rss.xml ----------

const rssItems = sorted.map(a => {
    const title = a.title.zh || a.title.en;
    const desc = (a.summary && a.summary.zh) || '';
    return `    <item>
        <title>${escXml(title)}</title>
        <link>${escXml(pageUrl(a.path))}</link>
        <guid isPermaLink="true">${escXml(pageUrl(a.path))}</guid>
        <pubDate>${rfc822(a.date)}</pubDate>
        <description>${escXml(desc)}</description>
    </item>`;
}).join('\n');

const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
    <title>Zhongqiang 的文章</title>
    <link>${SITE}</link>
    <description>AI 产品经理 Zhongqiang：Agent 与企业级 AI 应用的项目复盘与方法论</description>
    <language>zh-cn</language>
    <atom:link href="${SITE}rss.xml" rel="self" type="application/rss+xml" />
${rssItems}
</channel>
</rss>`;

write('rss.xml', rss);

// ---------- llms.txt ----------

const articleLines = sorted.map(a => {
    const title = a.title.zh || a.title.en;
    const titleEn = a.title.en && a.title.en !== title ? `（${a.title.en}）` : '';
    const desc = (a.summary && a.summary.zh) || '';
    return `- [${title}${titleEn}](${pageUrl(a.path)}): ${desc}`;
}).join('\n');

const productProjects = projects.filter(p => p.kind !== 'skill');
const skillProjects = projects.filter(p => p.kind === 'skill');

const projectLines = productProjects.map(p => {
    const title = p.title.zh || p.title.en;
    const desc = (p.summary && p.summary.zh) || '';
    return `- [${title}](${pageUrl(p.path)}): ${desc}`;
}).join('\n');

const skillLines = skillProjects.map(p => {
    const title = p.title.zh || p.title.en;
    const desc = (p.summary && p.summary.zh) || '';
    const repo = p.repo ? `（开源：${p.repo}）` : '';
    return `- [${title}](${pageUrl(p.path)}): ${desc}${repo}`;
}).join('\n');

const llms = `# Zhongqiang

> AI 产品经理，6 年经验，专注 Agent 与企业级 AI 应用。云雀智能笔获 IF 设计金奖，主导 AI Coach 企业培训产品，开源多个 AI Agent Skill。本站是项目复盘与方法论文章的沉淀地。

## 文章

${articleLines}

## 项目

${projectLines}

## 开源 Skills

${skillLines}

## 联系

- 邮箱：zhongqiang.wang@foxmail.com
- GitHub：https://github.com/trumanzhongqiang
- 订阅更新：${SITE}rss.xml`;

write('llms.txt', llms);

console.log('Done. 记得在内容更新后重新运行：node gen-seo.js');
