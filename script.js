document.addEventListener('DOMContentLoaded', () => {
    // --- Mobile Menu Logic ---
    const mobileMenuToggle = document.getElementById('mobile-menu-toggle');
    const mainNav = document.getElementById('main-nav');

    if (mobileMenuToggle && mainNav) {
        mobileMenuToggle.addEventListener('click', () => {
            mainNav.classList.toggle('active');
        });

        // Close menu when clicking outside
        document.addEventListener('click', (e) => {
            if (!mainNav.contains(e.target) && !mobileMenuToggle.contains(e.target)) {
                mainNav.classList.remove('active');
            }
        });
    }

    // --- Email Copy to Clipboard ---
    const emailButtons = document.querySelectorAll('.email-icon-container');
    emailButtons.forEach(button => {
        button.addEventListener('click', async (e) => {
            e.preventDefault();
            const email = button.getAttribute('data-email');
            if (email && email !== '已复制！' && email !== 'Copied!') {
                // Get current language
                const currentLang = localStorage.getItem('lang') || 'zh';
                const successMessage = currentLang === 'zh' ? '已复制！' : 'Copied!';

                try {
                    await navigator.clipboard.writeText(email);
                    // Show feedback by temporarily changing data-email
                    const originalEmail = button.getAttribute('data-email');
                    button.setAttribute('data-email', successMessage);
                    setTimeout(() => {
                        button.setAttribute('data-email', originalEmail);
                    }, 2000);
                } catch (err) {
                    console.error('Failed to copy email:', err);
                    // Fallback for older browsers
                    const textArea = document.createElement('textarea');
                    textArea.value = email;
                    textArea.style.position = 'fixed';
                    textArea.style.opacity = '0';
                    document.body.appendChild(textArea);
                    textArea.select();
                    try {
                        document.execCommand('copy');
                        const originalEmail = button.getAttribute('data-email');
                        button.setAttribute('data-email', successMessage);
                        setTimeout(() => {
                            button.setAttribute('data-email', originalEmail);
                        }, 2000);
                    } catch (err) {
                        console.error('Fallback copy failed:', err);
                    }
                    document.body.removeChild(textArea);
                }
            }
        });
    });

    // --- Smooth Scrolling ---
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const targetId = this.getAttribute('href').substring(1);
            const targetElement = document.getElementById(targetId);
            if (targetElement) {
                targetElement.scrollIntoView({
                    behavior: 'smooth'
                });
                // Close mobile menu if open
                if (mainNav && mainNav.classList.contains('active')) {
                    mainNav.classList.remove('active');
                }
            }
        });
    });

    // --- Scroll Animations ---
    const observerOptions = {
        threshold: 0.1
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
            }
        });
    }, observerOptions);

    document.querySelectorAll('section').forEach(section => {
        section.classList.add('fade-in');
        observer.observe(section);
    });


    // --- Article List Loader ---
    let articlesCache = null; // Cache for articles.json

    async function loadArticles() {
        if (articlesCache) return articlesCache;
        try {
            const response = await fetch('articles.json');
            articlesCache = await response.json();
            // Sort by date descending once
            articlesCache.sort((a, b) => new Date(b.date) - new Date(a.date));
            // 定时发布：未来日期的文章不出现在列表/RSS/相关推荐，直到日期到达
            articlesCache = articlesCache.filter(item => isPublished(item.date));
            return articlesCache;
        } catch (err) {
            console.error('Error loading articles:', err);
            return [];
        }
    }

    function isPublished(date) {
        // 支持 "YYYY-MM-DD"（月度日期视为当月即发布）；当天零点（北京时间）起即视为已发布
        const d = /^\d{4}-\d{2}$/.test(date) ? date + '-01' : date;
        return new Date(d + 'T00:00:00+08:00') <= new Date();
    }

    async function renderArticles() {
        const postListContainer = document.querySelector('.post-list');
        if (!postListContainer) return;

        const articles = await loadArticles();
        const currentLang = localStorage.getItem('lang') || 'zh';

        // Use a DocumentFragment for better performance with multiple DOM insertions
        const fragment = document.createDocumentFragment();
        postListContainer.innerHTML = '';

        // Homepage shows only the latest 6 articles
        articles.slice(0, 6).forEach(article => {
            const li = document.createElement('li');
            li.className = 'post-item';

            const title = article.title[currentLang] || article.title['zh'] || article.title['en'];
            const tags = article.tags.map(tag => `<span class="tag">[${tag}]</span>`).join(' ');

            li.innerHTML = `
                <span class="post-date">${article.date}</span>
                <a href="project.html?doc=${article.path}" class="post-title" target="_blank">
                    ${tags} <span>${title}</span>
                </a>
            `;
            fragment.appendChild(li);
        });
        postListContainer.appendChild(fragment);
    }

    // Only the pages that show these lists should hit the network.
    if (document.querySelector('.post-list')) {
        renderArticles();
    }

    // --- Project Cards Loader ---
    let projectsCache = null; // Cache for projects.json

    async function loadProjects() {
        if (projectsCache) return projectsCache;
        try {
            const response = await fetch('projects.json');
            projectsCache = await response.json();
            // Sort by date descending (newest first)
            // Supports both "YYYY-MM" and "YYYY.MM - ..." formats
            const dateKey = p => {
                const m = String(p.date).match(/(\d{4})[.\-](\d{2})/);
                return m ? m[1] + m[2] : '000000';
            };
            const pinKey = p => (typeof p.pin === "number" ? p.pin : 100);
            projectsCache.sort((a, b) => pinKey(a) - pinKey(b) || dateKey(b).localeCompare(dateKey(a)));
            return projectsCache;
        } catch (err) {
            console.error('Error loading projects:', err);
            return [];
        }
    }

    function buildProjectCard(project, currentLang) {
        const card = document.createElement('div');
        card.className = 'project-card';

        const title = project.title[currentLang] || project.title['zh'] || project.title['en'];
        const summary = (project.summary && (project.summary[currentLang] || project.summary['zh'] || project.summary['en'])) || '';
        const tags = (project.tags || []).map(tag => `<span class="tag">[${tag}]</span>`).join('');
        const articleUrl = `project.html?doc=${project.path}`;
        const repoLink = project.repo
            ? `<a class="project-repo" href="${project.repo}" target="_blank" aria-label="GitHub repository" title="GitHub">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>
                </svg>
            </a>`
            : '';

        card.innerHTML = `
            <a class="project-cover" href="${articleUrl}" target="_blank">
                <img src="${project.cover}" alt="${title}" loading="lazy">
            </a>
            <div class="project-info">
                <span class="project-date">${project.date}</span>
                <h3 class="project-title"><a href="${articleUrl}" target="_blank">${title}</a></h3>
                <p class="project-summary">${summary}</p>
                <div class="project-footer">
                    <div class="project-tags">${tags}</div>
                    ${repoLink}
                </div>
            </div>
        `;
        return card;
    }

    async function renderProjects() {
        const projectGridContainer = document.querySelector('.project-grid');
        if (!projectGridContainer) return;

        const projects = await loadProjects();
        const currentLang = localStorage.getItem('lang') || 'zh';

        const fragment = document.createDocumentFragment();
        projectGridContainer.innerHTML = '';

        // Homepage shows only the latest N projects (open-source skills have their own section)
        const HOME_LIMIT = 6;
        const homeProjects = projects.filter(p => p.kind !== 'skill');
        homeProjects.slice(0, HOME_LIMIT).forEach(project => {
            fragment.appendChild(buildProjectCard(project, currentLang));
        });
        projectGridContainer.appendChild(fragment);

        // Hide "View All" when the homepage already lists every project
        const projectsSection = projectGridContainer.closest('.projects');
        const viewAllBtn = projectsSection && projectsSection.querySelector('.view-all-btn');
        if (viewAllBtn) {
            viewAllBtn.style.display = homeProjects.length > HOME_LIMIT ? '' : 'none';
        }

        // Notify carousel buttons that content size may have changed
        projectGridContainer.dispatchEvent(new Event('scroll'));
    }

    // --- Open Source Skills Section ---
    async function renderOpenSource() {
        const grid = document.getElementById('opensource-grid');
        if (!grid) return;

        const projects = await loadProjects();
        const currentLang = localStorage.getItem('lang') || 'zh';
        const skills = projects.filter(p => p.kind === 'skill');

        const fragment = document.createDocumentFragment();
        grid.innerHTML = '';

        skills.forEach(project => {
            const title = project.title[currentLang] || project.title['zh'] || project.title['en'];
            const summary = (project.summary && (project.summary[currentLang] || project.summary['zh'] || project.summary['en'])) || '';
            const detailText = currentLang === 'zh' ? '介绍 →' : 'Read →';
            const githubText = currentLang === 'zh' ? 'GitHub ↗' : 'GitHub ↗';

            const card = document.createElement('div');
            card.className = 'opensource-card';
            card.innerHTML = `
                <div class="opensource-name">${title}</div>
                <p class="opensource-desc">${summary}</p>
                <div class="opensource-links">
                    ${project.repo ? `<a href="${project.repo}" target="_blank" rel="noopener">${githubText}</a>` : ''}
                    <a href="project.html?doc=${project.path}" target="_blank">${detailText}</a>
                </div>
            `;
            fragment.appendChild(card);
        });
        grid.appendChild(fragment);
    }

    // --- SEO & Article Meta Helpers ---
    const SITE_URL = 'https://zhongqiang.wang/';
    const normalizeDocPath = p => String(p || '').replace(/\.en\.md$/, '.md');

    async function findDocMeta(docPath) {
        const target = normalizeDocPath(docPath);
        try {
            const [arts, pros] = await Promise.all([
                fetch('articles.json').then(r => r.ok ? r.json() : []).catch(() => []),
                fetch('projects.json').then(r => r.ok ? r.json() : []).catch(() => [])
            ]);
            const article = arts.find(item => normalizeDocPath(item.path) === target);
            if (article) return { item: article, kind: 'article', all: arts };
            const project = pros.find(item => normalizeDocPath(item.path) === target);
            if (project) return { item: project, kind: project.kind === 'skill' ? 'skill' : 'project', all: [...arts, ...pros] };
            return null;
        } catch (err) {
            return null;
        }
    }

    function extractDescription(text) {
        const plain = text
            .replace(/---[\s\S]*?---/, '')
            .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
            .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
            .replace(/[#>*`_|]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        return plain.slice(0, 150);
    }

    function estimateReadingMinutes(text, lang) {
        const plain = text.replace(/```[\s\S]*?```/g, ' ').replace(/[#>*`|!\[\]\(\)]/g, ' ').trim();
        const cjk = (plain.match(/[\u4e00-\u9fa5]/g) || []).length;
        const words = plain.replace(/[\u4e00-\u9fa5]/g, ' ').split(/\s+/).filter(Boolean).length;
        const minutes = Math.max(1, Math.round(cjk / 400 + words / 200));
        return lang === 'zh' ? `约 ${minutes} 分钟` : `~${minutes} min read`;
    }

    function setMetaTag(attr, key, content) {
        let el = document.head.querySelector(`meta[${attr}="${key}"]`);
        if (!el) {
            el = document.createElement('meta');
            el.setAttribute(attr, key);
            document.head.appendChild(el);
        }
        el.setAttribute('content', content);
    }

    function applyPageSeo(info) {
        document.title = `${info.title} | Zhongqiang`;
        setMetaTag('name', 'description', info.description);
        setMetaTag('property', 'og:title', info.title);
        setMetaTag('property', 'og:description', info.description);
        setMetaTag('property', 'og:type', 'article');
        setMetaTag('property', 'og:url', info.url);
        setMetaTag('property', 'og:site_name', 'Zhongqiang');
        setMetaTag('property', 'og:image', SITE_URL + 'avatar.jpg');
        setMetaTag('name', 'twitter:card', 'summary');
        setMetaTag('name', 'twitter:title', info.title);
        setMetaTag('name', 'twitter:description', info.description);

        const ld = {
            "@context": "https://schema.org",
            "@type": "Article",
            "headline": info.title,
            "description": info.description,
            "url": info.url,
            "mainEntityOfPage": info.url,
            "inLanguage": info.lang === 'zh' ? 'zh-CN' : 'en',
            "author": {
                "@type": "Person",
                "name": "Zhongqiang",
                "url": SITE_URL
            }
        };
        if (info.date) {
            ld.datePublished = info.date.length === 7 ? info.date + '-01' : info.date.replace(/\./g, '-');
        }
        if (info.tags && info.tags.length) ld.keywords = info.tags.join(', ');

        let ldScript = document.getElementById('page-jsonld');
        if (!ldScript) {
            ldScript = document.createElement('script');
            ldScript.type = 'application/ld+json';
            ldScript.id = 'page-jsonld';
            document.head.appendChild(ldScript);
        }
        ldScript.textContent = JSON.stringify(ld);

        // Breadcrumb text: 思考 vs 项目 vs 开源
        const crumb = document.querySelector('.breadcrumb-current');
        if (crumb && info.kind) {
            crumb.removeAttribute('data-i18n');
            if (info.kind === 'article') {
                crumb.textContent = info.lang === 'zh' ? '思考' : 'Writings';
            } else if (info.kind === 'skill') {
                crumb.textContent = info.lang === 'zh' ? '开源' : 'Open Source';
            } else {
                crumb.textContent = info.lang === 'zh' ? '项目' : 'Projects';
            }
        }
    }

    function renderArticleMetaBar(container, info) {
        const bar = document.createElement('div');
        bar.className = 'article-meta';
        const tagsHtml = (info.tags || []).map(t => `<span class="tag">[${t}]</span>`).join(' ');
        bar.innerHTML = `
            <div class="article-meta-row">
                ${info.date ? `<span class="article-meta-date">${info.date}</span>` : ''}
                ${info.readingTime ? `<span class="article-meta-time">${info.readingTime}</span>` : ''}
            </div>
            ${tagsHtml ? `<div class="article-meta-tags">${tagsHtml}</div>` : ''}
        `;
        container.insertBefore(bar, container.firstChild);
    }

    function renderRelatedContent(container, info, allItems) {
        if (!info.tags || !info.tags.length || !Array.isArray(allItems)) return;
        const related = allItems.filter(item => {
            if (normalizeDocPath(item.path) === normalizeDocPath(info.path)) return false;
            return (item.tags || []).some(t => info.tags.includes(t));
        }).slice(0, 3);
        if (!related.length) return;

        const lang = info.lang;
        const wrap = document.createElement('div');
        wrap.className = 'related-articles';
        const titleText = lang === 'zh' ? '相关内容' : 'Related';
        const links = related.map(item => {
            const title = item.title[lang] || item.title['zh'] || item.title['en'];
            return `<li><a href="project.html?doc=${item.path}" target="_blank">${title}</a></li>`;
        }).join('');
        wrap.innerHTML = `<h3>${titleText}</h3><ul>${links}</ul>`;
        container.appendChild(wrap);
    }

    // --- Secondary List Page (list.html) ---
    async function renderListPage() {
        const listContainer = document.getElementById('list-container');
        if (!listContainer) return;

        const type = new URLSearchParams(window.location.search).get('type');
        const currentLang = localStorage.getItem('lang') || 'zh';
        const titleEl = document.getElementById('list-title');

        listContainer.innerHTML = '';

        if (type === 'writings') {
            const articles = await loadArticles();
            document.title = `${translations[currentLang]['section.writings']} | Zhongqiang`;
            if (titleEl) {
                titleEl.removeAttribute('data-i18n');
                titleEl.textContent = translations[currentLang]['section.writings'];
            }
            listContainer.innerHTML = '';

            const uniqueTags = [...new Set(articles.flatMap(a => a.tags))];
            const filterBar = document.createElement('div');
            filterBar.className = 'filter-bar';
            const chips = [];
            const ul = document.createElement('ul');
            ul.className = 'post-list';

            const renderItems = (tag) => {
                const items = tag === 'all' ? articles : articles.filter(a => a.tags.includes(tag));
                ul.innerHTML = '';
                items.forEach(article => {
                    const li = document.createElement('li');
                    li.className = 'post-item';
                    const title = article.title[currentLang] || article.title['zh'] || article.title['en'];
                    const tags = article.tags.map(tag => `<span class="tag">[${tag}]</span>`).join(' ');
                    li.innerHTML = `
                        <span class="post-date">${article.date}</span>
                        <a href="project.html?doc=${article.path}" class="post-title" target="_blank">
                            ${tags} <span>${title}</span>
                        </a>
                    `;
                    ul.appendChild(li);
                });
            };

            [['all', translations[currentLang]['filter.all']], ...uniqueTags.map(t => [t, t])].forEach(([tag, label]) => {
                const chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'filter-chip' + (tag === 'all' ? ' active' : '');
                chip.textContent = label;
                chip.addEventListener('click', () => {
                    chips.forEach(c => c.classList.remove('active'));
                    chip.classList.add('active');
                    renderItems(tag);
                });
                chips.push(chip);
                filterBar.appendChild(chip);
            });

            listContainer.appendChild(filterBar);
            listContainer.appendChild(ul);
            renderItems('all');
        } else {
            const projects = await loadProjects();
            document.title = `${translations[currentLang]['section.projects']} | Zhongqiang`;
            if (titleEl) {
                titleEl.removeAttribute('data-i18n');
                titleEl.textContent = translations[currentLang]['section.projects'];
            }
            const grid = document.createElement('div');
            grid.className = 'project-grid wrap';
            projects.forEach(project => {
                grid.appendChild(buildProjectCard(project, currentLang));
            });
            listContainer.appendChild(grid);
        }

        updateContent(); // Refresh title translation
    }

    if (document.querySelector('.project-grid')) {
        renderProjects();
    }
    renderOpenSource();

    // --- Project Carousel Buttons ---
    (function initProjectCarousel() {
        const grid = document.querySelector('.project-grid');
        const prevBtn = document.getElementById('carousel-prev');
        const nextBtn = document.getElementById('carousel-next');
        if (!grid || !prevBtn || !nextBtn) return;

        // Scroll by exactly one card width (card + gap)
        function cardStep() {
            const card = grid.querySelector('.project-card');
            if (!card) return grid.clientWidth;
            const gap = parseFloat(getComputedStyle(grid).gap) || 24;
            return card.offsetWidth + gap;
        }

        prevBtn.addEventListener('click', () => {
            grid.scrollBy({ left: -cardStep(), behavior: 'smooth' });
        });
        nextBtn.addEventListener('click', () => {
            grid.scrollBy({ left: cardStep(), behavior: 'smooth' });
        });

        // Disable buttons at scroll ends
        function updateButtons() {
            const maxScroll = grid.scrollWidth - grid.clientWidth;
            prevBtn.classList.toggle('disabled', grid.scrollLeft <= 1);
            nextBtn.classList.toggle('disabled', grid.scrollLeft >= maxScroll - 1);
        }
        grid.addEventListener('scroll', updateButtons, { passive: true });
        window.addEventListener('resize', updateButtons);
        updateButtons();
    })();

    // --- Markdown Loader Logic ---
    const markdownContainer = document.getElementById('markdown-content');
    if (markdownContainer) {
        const urlParams = new URLSearchParams(window.location.search);
        let docName = urlParams.get('doc');

        if (docName) {
            // Get current language preference
            const currentLang = localStorage.getItem('lang') || 'zh';

            // Try to load language-specific version first
            // If docName is "writing/ai-coach-review/aicoach-review.md"
            // Try "writing/ai-coach-review/aicoach-review.en.md" for English
            // Or keep original for Chinese
            function readDoc(docPath) {
                var pre = window.__mdPrefetch;
                if (pre && pre.target === docPath && pre.text) {
                    var pending = pre.text;
                    pre.text = null;
                    return pending;
                }
                return fetch(docPath).then(response => {
                    if (!response.ok) throw new Error('Network response was not ok');
                    return response.text();
                });
            }

            function loadScriptOnce(src) {
                window.__scriptLoads = window.__scriptLoads || {};
                if (window.__scriptLoads[src]) return window.__scriptLoads[src];
                window.__scriptLoads[src] = new Promise((resolve, reject) => {
                    const el = document.createElement('script');
                    el.src = src;
                    el.onload = () => resolve();
                    el.onerror = () => reject(new Error('Failed to load ' + src));
                    document.head.appendChild(el);
                });
                return window.__scriptLoads[src];
            }

            function loadMarkdown(docPath) {
                return readDoc(docPath)
                    .then(text => {
                        const lastSlashIndex = docPath.lastIndexOf('/');
                        if (lastSlashIndex !== -1) {
                            const basePath = docPath.substring(0, lastSlashIndex + 1);
                            text = text.replace(/!\[(.*?)\]\((?!http|https|\/)(.*?)\)/g, `![$1](${basePath}$2)`);
                            text = text.replace(/<img\s+([^>]*?)src=["'](?!http|https|\/)([^"']+)["']([^>]*?)>/gi, (match, before, src, after) => {
                                return `<img ${before}src="${basePath}${src}"${after}>`;
                            });
                        }

                        if (!window.marked) {
                            markdownContainer.innerHTML = '<p>Error: Markdown parser not loaded.</p><pre>' + text + '</pre>';
                            return;
                        }
                        marked.setOptions({ breaks: true, gfm: true });
                        markdownContainer.innerHTML = marked.parse(text);

                        // --- SEO injection + meta bar + related content ---
                        const siteLang = localStorage.getItem('lang') || 'zh';
                        findDocMeta(docName).then(result => {
                            const meta = result && result.item;
                            const firstHeading = markdownContainer.querySelector('h1');
                            const info = {
                                lang: siteLang,
                                kind: result ? result.kind : null,
                                path: docName,
                                title: meta
                                    ? (meta.title[siteLang] || meta.title['zh'] || meta.title['en'])
                                    : (firstHeading ? firstHeading.textContent : document.title),
                                description: (meta && meta.summary && (meta.summary[siteLang] || meta.summary['zh'] || meta.summary['en']))
                                    || extractDescription(text),
                                date: meta ? meta.date : null,
                                tags: meta ? (meta.tags || []) : [],
                                readingTime: estimateReadingMinutes(text, siteLang),
                                url: SITE_URL + 'project.html?doc=' + encodeURIComponent(normalizeDocPath(docName))
                            };
                            applyPageSeo(info);
                            renderArticleMetaBar(markdownContainer, info);
                            renderRelatedContent(markdownContainer, info, result ? result.all : []);
                        }).catch(err => console.error('SEO injection failed:', err));

                        const codeBlocks = markdownContainer.querySelectorAll('pre code');
                        let needsHighlight = false;
                        let needsMermaid = false;
                        codeBlocks.forEach(block => {
                            const lang = ((block.className || '').match(/language-([\w-]+)/) || [])[1];
                            if (lang === 'mermaid') needsMermaid = true;
                            else if (lang) needsHighlight = true;
                        });

                        if (needsHighlight) {
                            if (!document.querySelector('link[data-hljs]')) {
                                const link = document.createElement('link');
                                link.rel = 'stylesheet';
                                link.href = 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github-dark.min.css';
                                link.setAttribute('data-hljs', '1');
                                document.head.appendChild(link);
                            }
                            loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js')
                                .then(() => {
                                    markdownContainer.querySelectorAll('pre code').forEach(block => {
                                        const lang = ((block.className || '').match(/language-([\w-]+)/) || [])[1];
                                        if (lang && lang !== 'mermaid' && window.hljs && hljs.getLanguage(lang)) {
                                            hljs.highlightElement(block);
                                        }
                                    });
                                })
                                .catch(err => console.error(err));
                        }

                        if (needsMermaid) {
                            loadScriptOnce('https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js')
                                .then(() => {
                                    mermaid.initialize({
                                        startOnLoad: false,
                                        theme: document.documentElement.getAttribute('data-theme') === 'light' ? 'default' : 'dark',
                                        securityLevel: 'loose'
                                    });
                                    markdownContainer.querySelectorAll('pre code.language-mermaid').forEach((block, index) => {
                                        const pre = block.parentElement;
                                        const mermaidDiv = document.createElement('div');
                                        mermaidDiv.className = 'mermaid';
                                        mermaidDiv.id = 'mermaid-' + index;
                                        mermaidDiv.textContent = block.textContent;
                                        pre.replaceWith(mermaidDiv);
                                    });
                                    return mermaid.run();
                                })
                                .catch(err => console.error(err));
                        }
                    });
            }

            // Normalize the doc path to base version first
            // e.g., "xxx.en.md" -> "xxx.md", "xxx.md" stays as "xxx.md"
            let baseDoc = docName;
            if (docName.endsWith('.en.md')) {
                baseDoc = docName.slice(0, -6) + '.md'; // Remove '.en' from '.en.md'
            }

            // Determine which file to load based on language
            let targetDoc = baseDoc;
            if (currentLang === 'en') {
                // English version: change .md to .en.md
                targetDoc = baseDoc.replace('.md', '.en.md');
            }

            // Try to load language-specific version, fallback to base if not found
            loadMarkdown(targetDoc)
                .catch(() => {
                    // If language-specific version not found, try base version
                    if (targetDoc !== baseDoc) {
                        return loadMarkdown(baseDoc);
                    }
                    throw new Error('Failed to load document');
                })
                .catch(error => {
                    console.error('Error loading document:', error);
                    markdownContainer.innerHTML = '<p>Error loading project details. Please try again later.</p>';
                });
        } else {
            markdownContainer.innerHTML = '<p>No project selected.</p>';
        }
    }

    // --- Theme Toggle Logic ---
    const themeToggleBtn = document.getElementById('theme-toggle');
    const sunIcon = document.querySelector('.sun-icon');
    const moonIcon = document.querySelector('.moon-icon');

    // Determine default theme based on Beijing Time (UTC+8)
    // Rule: Light Mode 6:00 - 18:00, Dark Mode 18:00 - 6:00
    function getBeijingHour() {
        const date = new Date();
        const utc = date.getTime() + (date.getTimezoneOffset() * 60000);
        const beijingDate = new Date(utc + (3600000 * 8));
        return beijingDate.getHours();
    }

    let defaultTheme = 'dark';
    const hour = getBeijingHour();
    if (hour >= 6 && hour < 18) {
        defaultTheme = 'light';
    }

    // Check for saved theme preference, otherwise use time-based default
    const currentTheme = localStorage.getItem('theme') || defaultTheme;

    // Apply the saved theme
    if (currentTheme === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
        sunIcon.style.display = 'none';
        moonIcon.style.display = 'block';
    } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        sunIcon.style.display = 'block';
        moonIcon.style.display = 'none';
    }

    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', () => {
            const isLight = document.documentElement.getAttribute('data-theme') === 'light';

            if (isLight) {
                document.documentElement.setAttribute('data-theme', 'dark');
                localStorage.setItem('theme', 'dark');
                sunIcon.style.display = 'block';
                moonIcon.style.display = 'none';
            } else {
                document.documentElement.setAttribute('data-theme', 'light');
                localStorage.setItem('theme', 'light');
                sunIcon.style.display = 'none';
                moonIcon.style.display = 'block';
            }
        });
    }

    // --- Particle Network Animation ---
    const canvas = document.getElementById('particle-canvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        let particles = [];

        function resizeCanvas() {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        }

        window.addEventListener('resize', resizeCanvas);
        resizeCanvas();

        class Particle {
            constructor() {
                this.x = Math.random() * canvas.width;
                this.y = Math.random() * canvas.height;
                this.vx = (Math.random() - 0.5) * 0.5;
                this.vy = (Math.random() - 0.5) * 0.5;
                this.size = Math.random() * 2 + 1;
            }

            update() {
                this.x += this.vx;
                this.y += this.vy;

                if (this.x < 0 || this.x > canvas.width) this.vx *= -1;
                if (this.y < 0 || this.y > canvas.height) this.vy *= -1;
            }

            draw() {
                ctx.fillStyle = 'rgba(100, 255, 218, 0.5)'; // Match highlight color
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        function initParticles() {
            particles = [];
            for (let i = 0; i < 50; i++) {
                particles.push(new Particle());
            }
        }

        function animateParticles() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            particles.forEach(p => {
                p.update();
                p.draw();

                // Draw connections
                particles.forEach(p2 => {
                    const dx = p.x - p2.x;
                    const dy = p.y - p2.y;
                    const distance = Math.sqrt(dx * dx + dy * dy);

                    if (distance < 100) {
                        ctx.strokeStyle = `rgba(100, 255, 218, ${0.1 * (1 - distance / 100)})`;
                        ctx.lineWidth = 1;
                        ctx.beginPath();
                        ctx.moveTo(p.x, p.y);
                        ctx.lineTo(p2.x, p2.y);
                        ctx.stroke();
                    }
                });
            });

            requestAnimationFrame(animateParticles);
        }

        initParticles();
        animateParticles();
    }

    // --- Internationalization (i18n) Logic ---
    const translations = {
        zh: {
            "nav.back": "返回",
            "intro.title": "你好！我是 <span class=\"sticker\">@Zhongqiang</span>",
            "intro.role": "AI 产品经理 | 6 年经验 | 专注 Agent 与企业级 AI 应用",
            "intro.desc": "AI、智能硬件与 SaaS 产品经验，云雀智能笔获 IF 设计金奖。近三年专注大模型应用落地，曾独立开发「小 AI 助理」，目前负责 AI Coach 与头部协作平台战略合作。这里沉淀我做过的项目、跑通的方法和开源的 Agent Skills。",
            "section.projects": "项目",
            "section.opensource": "开源",
            "opensource.sub": "跑通的方法打包成可复用的 Agent Skill，全部 MIT 开源。",
            "opensource.github": "GitHub ↗",
            "opensource.detail": "介绍 →",
            "section.viewAll": "全部",
            "section.writings": "思考",
            "related.title": "相关内容",
            "filter.all": "全部",
            "reading.label": "约 X 分钟",
            "projects.p1": "企业培训产品的 AI-Native 重构实践",
            "projects.p2": "AutoGLM 手机自动化初体验",
            "projects.p3": "AI 智慧笔 (IF红点奖)",
            "timeline.title": "经历",
            "exp.job1.title": "AI 产品经理 @ 企业级 AI SaaS 平台",
            "exp.job1.desc": "负责 AI Native 产品规划。主导与某头部协同办公平台的战略合作，交付 AI 教练标杆产品。",
            "exp.job2.title": "独立开发者 @ 个人工作室",
            "exp.job2.desc": "全职研究 LLM 应用层。开发小AI助理，跑通 AI工具+知识付费 闭环，积累 Prompt/RAG 实战经验。",
            "exp.job3.title": "AI/智能硬件产品经理 @ 某头部K12在线教育公司",
            "exp.job3.desc": "主导 AI 智慧笔(IF奖)及AI运营中台搭建。",
            "exp.job4.title": "产品经理 @ 某移动互联网创业公司",
            "exp.job4.desc": "主导直播APP产品和PLG产品的功能设计。",
            "exp.job5.title": "产品运营 @ 某上市职业教育公司",
            "exp.job5.desc": "负责微信公众号与直播栏目。通过数据驱动优化页面逻辑，显著提升转化率。",
            "footer.text": "Designed & Built by Zhongqiang"
        },
        en: {
            "nav.back": "Back",
            "intro.title": "Hi！I'm <span class=\"sticker\">@Zhongqiang</span>",
            "intro.role": "AI Product Manager | 6 Years Exp | Focus on Agent & Enterprise AI Applications",
            "intro.desc": "Experience in AI, smart hardware and SaaS products. Skylark Smart Pen won IF Design Gold Award. Focused on LLM applications for the past three years, independently developed 'Little AI Assistant', currently leading AI Coach partnership with a top collaboration platform. This site collects my projects, validated methods, and open-source Agent Skills.",
            "section.projects": "Projects",
            "section.opensource": "Open Source",
            "opensource.sub": "Methods I've validated, packaged as reusable Agent Skills. All MIT licensed.",
            "opensource.github": "GitHub ↗",
            "opensource.detail": "Read →",
            "section.viewAll": "View All",
            "section.writings": "Writings",
            "related.title": "Related",
            "filter.all": "All",
            "reading.label": "~X min read",
            "projects.p1": "AI-Native Refactoring of Corporate Training Products",
            "projects.p2": "AutoGLM Mobile Automation Beginner Tutorial",
            "projects.p3": "AI Smart Pen (IF Award)",
            "timeline.title": "Experience",
            "exp.job1.title": "AI Product Manager @ Enterprise AI SaaS Platform",
            "exp.job1.desc": "Leading AI Native product planning. Delivered AI Coach for a top collaboration platform.",
            "exp.job2.title": "AI Product Exploration @ Personal Studio",
            "exp.job2.desc": "Full-time LLM research. Built Little AI Assistant & Paid Community. Mastered Prompt/RAG.",
            "exp.job3.title": "AI/Hardware PM @ Leading K12 EdTech Co.",
            "exp.job3.desc": "Led AI Smart Pen (IF Award) & AI Operation Platform development.",
            "exp.job4.title": "Product Manager @ Mobile Internet Startup",
            "exp.job4.desc": "Led feature design for live streaming app and PLG product.",
            "exp.job5.title": "Product Operations @ Listed Voc-Ed Co.",
            "exp.job5.desc": "Managed WeChat official account & live streaming. Data-driven page optimization.",
            "footer.text": "Designed & Built by Zhongqiang"
        }
    };

    const langToggleBtn = document.getElementById('lang-toggle');
    // Check for saved language preference, default to English
    let currentLang = localStorage.getItem('lang') || 'zh';

    function updateContent() {
        const elements = document.querySelectorAll('[data-i18n]');
        elements.forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (translations[currentLang][key]) {
                el.innerHTML = translations[currentLang][key];
            }
        });
        // Update language toggle button text to show current language
        updateLangButton();
    }

    function updateLangButton() {
        if (langToggleBtn) {
            const langText = langToggleBtn.querySelector('.lang-text');
            if (langText) {
                // Show the language you can switch TO, not current language
                // If current is English, show "中" (can switch to Chinese)
                // If current is Chinese, show "EN" (can switch to English)
                langText.textContent = currentLang === 'en' ? '中' : 'EN';
            }
        }
    }

    document.querySelectorAll('.qr-popup img[data-src]').forEach(img => {
        const box = img.closest('.wechat-icon-container');
        if (!box) return;
        const loadQr = () => { if (!img.getAttribute('src')) img.src = img.dataset.src; };
        box.addEventListener('mouseenter', loadQr, { once: true });
        box.addEventListener('focusin', loadQr, { once: true });
        box.addEventListener('touchstart', loadQr, { once: true, passive: true });
    });

    // Initial update on load
    updateContent();
    renderListPage(); // Renders full list if on list.html (no-op otherwise)

    if (langToggleBtn) {
        langToggleBtn.addEventListener('click', () => {
            currentLang = currentLang === 'zh' ? 'en' : 'zh';
            localStorage.setItem('lang', currentLang);
            updateContent();
            renderArticles(); // Re-render articles list with new language
            renderProjects(); // Re-render project cards with new language

            // If on project/list page, reload to show correct language version
            if (window.location.pathname.includes('project.html') || window.location.pathname.includes('list.html')) {
                setTimeout(() => window.location.reload(), 100);
            }
        });
    }
});
