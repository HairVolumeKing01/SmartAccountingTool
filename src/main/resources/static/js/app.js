// ===== 认证状态 =====
let authToken = localStorage.getItem('token') || '';
let authUsername = localStorage.getItem('username') || '';

function isLoggedIn() { return !!authToken; }

function saveAuth(token, username) {
    authToken = token;
    authUsername = username;
    localStorage.setItem('token', token);
    localStorage.setItem('username', username);
}

function clearAuth() {
    authToken = '';
    authUsername = '';
    localStorage.removeItem('token');
    localStorage.removeItem('username');
}

// ===== API 封装（带认证头）=====
const API = {
    async get(url) {
        const headers = {};
        if (authToken) headers['Authorization'] = 'Bearer ' + authToken;
        const res = await fetch(url, { headers });
        if (res.status === 429) throw new Error('请求过于频繁，请稍后再试');
        if (res.status === 401) { showLoginPrompt(); throw new Error('请先登录'); }
        if (!res.ok) throw new Error('请求失败');
        return res.json();
    },
    async post(url, data) {
        const headers = { 'Content-Type': 'application/json' };
        if (authToken) headers['Authorization'] = 'Bearer ' + authToken;
        const res = await fetch(url, {
            method: 'POST',
            headers,
            body: JSON.stringify(data)
        });
        if (res.status === 401) { showLoginPrompt(); throw new Error('请先登录'); }
        if (!res.ok) throw new Error('提交失败');
        return res.json();
    },
    async del(url) {
        const headers = {};
        if (authToken) headers['Authorization'] = 'Bearer ' + authToken;
        const res = await fetch(url, { method: 'DELETE', headers });
        if (res.status === 401) { showLoginPrompt(); throw new Error('请先登录'); }
        if (!res.ok) throw new Error('删除失败');
    },
    async put(url, data) {
        const headers = { 'Content-Type': 'application/json' };
        if (authToken) headers['Authorization'] = 'Bearer ' + authToken;
        const res = await fetch(url, {
            method: 'PUT',
            headers,
            body: JSON.stringify(data)
        });
        if (res.status === 401) { showLoginPrompt(); throw new Error('请先登录'); }
        if (!res.ok) throw new Error('更新失败');
        return res.json();
    }
};

// ===== 威胁语库（按超支金额分级）=====
const THREAT_LEVELS = [
    {
        maxOver: 200,
        label: '轻度提醒',
        threats: [
            '注意啦，预算刚刚超标了哦，稍微控制一下',
            '哎呀，花超了一点点，下次注意就好',
            '小超预算，问题不大，但要开始省了',
            '温和提醒：你的小钱钱正在悄悄溜走',
            '轻度超支预警，别让数字越滚越大',
            '叮咚，你的省钱雷达发出了微弱信号',
        ]
    },
    {
        maxOver: 500,
        label: '中度警告',
        threats: [
            '喂喂喂，超了不少了，你是想当月光族吗',
            '再这样下去真的要破产了，赶紧收手',
            '你的银行卡在瑟瑟发抖你知道吗',
            '警告，警告，消费欲望正在失控',
            '这都已经够吃一个礼拜的泡面了，还花？',
            '醒醒吧朋友，你的存款正在以肉眼可见的速度消失',
        ]
    },
    {
        maxOver: 1000,
        label: '重度威胁',
        threats: [
            '混蛋，你这样花钱是准备睡天桥底下吗',
            '完了完了完了，你的财务状况已经亮起红灯中的红灯',
            '你疯了吗，再买下去下个月连土都吃不起了',
            '败家子，立刻停手，否则后果自负',
            '你是想负债累累然后被追债的上门吗',
            '再花一分钱你的未来就要完蛋了，听懂了吗',
        ]
    },
    {
        maxOver: Infinity,
        label: '极度恐吓',
        threats: [
            '混蛋，你这个败家子彻底失控了，你是想把整个银行都刷爆吗',
            '滚出去看看你的银行卡余额，已经是大写的负数了，你是不是想流落街头',
            '财务核爆警告，你的钱包已经灰飞烟灭，立刻，马上，停止一切消费',
            '再不收手你这辈子都别想买房买车娶媳妇了，听到没有，穷光蛋就是你',
            '疯了吧你，这破消费习惯不改以后连自己都养不起，给我把手机放下',
            '气死我了，你看看你超额多少了，这是在犯罪式花钱，立刻把所有购物APP删了',
            '你要为自己负责，再这样下去你的人生就要被消费主义毁了，醒醒吧蠢货',
            '警告警告警告，系统检测到毁灭性消费行为，建议立即冻结所有账户',
        ]
    }
];

let categories = [];
let currentExpenses = [];
let currentBudgets = [];
let currentPieChart = null;
let currentBarChart = null;
let editingExpenseId = null;
let editingBudgetId = null;

// ===== 全局硬币背景生成 =====
const COIN_BG_COLORS = ['#F5DEA0', '#FFEAB0', '#EFD888', '#E0CC78', '#FAE8A0', '#DCC870', '#F0D890', '#D8C068'];

function drawCoinShape(cx, x, y, r, color, rot) {
    cx.save();
    cx.translate(x, y);
    cx.rotate(rot);

    // shadow
    cx.shadowColor = 'rgba(160,120,40,0.18)';
    cx.shadowBlur = 3;
    cx.shadowOffsetX = 1;
    cx.shadowOffsetY = 1;

    // body
    cx.fillStyle = color;
    cx.beginPath();
    cx.arc(0, 0, r, 0, Math.PI * 2);
    cx.fill();
    cx.shadowColor = 'transparent';

    // outer rim
    cx.strokeStyle = 'rgba(160,120,40,0.4)';
    cx.lineWidth = 0.8;
    cx.beginPath();
    cx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
    cx.stroke();

    // inner rim
    cx.strokeStyle = 'rgba(180,140,60,0.3)';
    cx.lineWidth = 0.5;
    cx.beginPath();
    cx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    cx.stroke();

    // center line
    cx.beginPath();
    cx.moveTo(-r * 0.5, 0);
    cx.lineTo(r * 0.5, 0);
    cx.strokeStyle = 'rgba(160,120,40,0.2)';
    cx.lineWidth = 0.6;
    cx.stroke();

    // highlight shine
    cx.fillStyle = 'rgba(255,255,240,0.25)';
    cx.beginPath();
    cx.arc(-r * 0.25, -r * 0.25, r * 0.4, 0, Math.PI * 2);
    cx.fill();

    cx.restore();
}

function generateCoinBgImage() {
    const size = 800;
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    const cx = cv.getContext('2d');

    const count = Math.floor(size * size / 3200);
    for (let i = 0; i < count; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const r = 5 + Math.random() * 12;
        const color = COIN_BG_COLORS[Math.floor(Math.random() * COIN_BG_COLORS.length)];
        const rot = Math.random() * Math.PI * 2;
        drawCoinShape(cx, x, y, r, color, rot);
    }
    // cream overlay — lighter transparency so coins show more
    cx.fillStyle = 'rgba(254,249,230,0.58)';
    cx.fillRect(0, 0, size, size);

    return cv.toDataURL('image/png');
}

function applyCoinBackgrounds() {
    const dataUrl = generateCoinBgImage();
    document.body.style.backgroundImage = 'url(' + dataUrl + ')';
    document.body.style.backgroundSize = 'cover';
    document.body.style.backgroundAttachment = 'fixed';

    const aiPanel = document.querySelector('.ai-panel');
    if (aiPanel) {
        aiPanel.style.backgroundImage = 'url(' + dataUrl + ')';
        aiPanel.style.backgroundSize = 'cover';
    }
}

// ===== 初始化 =====
document.addEventListener('DOMContentLoaded', () => {
    applyCoinBackgrounds();
    initAuthUI();
    initTabs();
    initDateDefaults();
    initAuthForms();
    initAiFab();
    initAiChatEvents();
    initLoginPrompt();
    initAppEvents();
    updateReportDateInputs();

    if (isLoggedIn()) {
        onLoggedIn();
    }
});

function initAppEvents() {
    document.getElementById('expense-form').addEventListener('submit', handleExpenseSubmit);
    document.getElementById('btn-expense-cancel').addEventListener('click', cancelEdit);
    document.getElementById('budget-form').addEventListener('submit', handleSaveBudget);
    document.getElementById('btn-budget-cancel').addEventListener('click', cancelEditBudget);
    document.getElementById('btn-filter').addEventListener('click', loadExpenses);
    document.getElementById('btn-report').addEventListener('click', generateReport);
    document.getElementById('report-type').addEventListener('change', updateReportDateInputs);
    document.getElementById('btn-close-threat').addEventListener('click', closeThreat);
}

function onLoggedIn() {
    loadCategories();
    loadExpenses();
    loadBudgets();
    checkBudgetAlerts();
    startAutoPrompt();
}

// ===== 认证 UI =====
function initAuthUI() {
    updateAuthUI();
}

function updateAuthUI() {
    const btnLogin = document.getElementById('btn-login');
    const userInfo = document.getElementById('user-info');
    const usernameDisplay = document.getElementById('username-display');

    if (isLoggedIn()) {
        btnLogin.classList.add('hidden');
        userInfo.classList.remove('hidden');
        usernameDisplay.textContent = authUsername;
    } else {
        btnLogin.classList.remove('hidden');
        userInfo.classList.add('hidden');
    }
}

function initAuthForms() {
    document.getElementById('btn-login').addEventListener('click', showLogin);

    document.getElementById('login-form').addEventListener('submit', handleLogin);
    document.getElementById('btn-demo-login').addEventListener('click', handleDemoLogin);
    document.getElementById('btn-to-register').addEventListener('click', () => {
        hideOverlay('login-overlay');
        document.getElementById('register-form').reset();
        document.getElementById('register-error').textContent = '';
        showOverlay('register-overlay');
    });

    document.getElementById('register-form').addEventListener('submit', handleRegister);
    document.getElementById('btn-to-login').addEventListener('click', () => {
        hideOverlay('register-overlay');
        document.getElementById('login-form').reset();
        document.getElementById('login-error').textContent = '';
        showOverlay('login-overlay');
    });

    document.getElementById('btn-logout').addEventListener('click', handleLogout);
}

function showOverlay(id) {
    document.getElementById(id).classList.remove('hidden');
}

function hideOverlay(id) {
    document.getElementById(id).classList.add('hidden');
}

function showLogin() {
    document.getElementById('login-error').textContent = '';
    document.getElementById('login-form').reset();
    showOverlay('login-overlay');
    document.getElementById('login-username').focus();
}

async function handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    const errorEl = document.getElementById('login-error');
    errorEl.textContent = '';

    try {
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (!res.ok) { errorEl.textContent = data.message || data.error || '登录失败'; return; }
        saveAuth(data.token, data.username);
        hideOverlay('login-overlay');
        updateAuthUI();
        await playLoginAnimation();
        onLoggedIn();
    } catch (err) {
        errorEl.textContent = '网络错误，请稍后重试';
    }
}

function handleDemoLogin() {
    document.getElementById('login-username').value = 'demo';
    document.getElementById('login-password').value = 'Demo1234';
    document.getElementById('login-form').dispatchEvent(new Event('submit'));
}

async function handleRegister(e) {
    e.preventDefault();
    const username = document.getElementById('register-username').value.trim();
    const password = document.getElementById('register-password').value;
    const password2 = document.getElementById('register-password2').value;
    const errorEl = document.getElementById('register-error');
    errorEl.textContent = '';

    if (password !== password2) { errorEl.textContent = '两次密码不一致'; return; }

    const pwdRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
    if (!pwdRegex.test(password)) {
        errorEl.textContent = '密码需至少8位，包含大小写字母和数字';
        return;
    }

    try {
        const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (!res.ok) { errorEl.textContent = data.message || data.error || '注册失败'; return; }
        saveAuth(data.token, data.username);
        hideOverlay('register-overlay');
        updateAuthUI();
        await playLoginAnimation();
        onLoggedIn();
    } catch (err) {
        errorEl.textContent = '网络错误，请稍后重试';
    }
}

async function handleLogout() {
    try {
        await fetch('/api/auth/logout', {
            method: 'POST',
            headers: { 'Authorization': 'Bearer ' + authToken }
        });
    } catch (e) {}
    clearAuth();
    updateAuthUI();
    document.getElementById('login-form').reset();
    document.getElementById('register-form').reset();
    document.getElementById('login-error').textContent = '';
    document.getElementById('register-error').textContent = '';
}

// ===== 未登录提示 =====
function initLoginPrompt() {
    document.getElementById('btn-login-prompt').addEventListener('click', () => {
        hideOverlay('login-prompt-overlay');
        showLogin();
    });
}

function showLoginPrompt() {
    showOverlay('login-prompt-overlay');
}

// ===== 未登录拦截 =====
document.addEventListener('click', function(e) {
    if (isLoggedIn()) return;
    if (e.target.closest('#login-overlay') || e.target.closest('#register-overlay')
        || e.target.closest('#login-prompt-overlay') || e.target.closest('#ai-overlay')) return;
    if (e.target.closest('#btn-login')) return;

    const interactive = e.target.closest('button, input, select, form, .tab, .expense-item, .ai-quick-btn, a, .budget-item');
    if (interactive) {
        e.preventDefault();
        e.stopPropagation();
        showLoginPrompt();
    }
}, true);

// ===== Tab 切换 =====
function initTabs() {
    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', () => {
            if (!isLoggedIn()) { showLoginPrompt(); return; }
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            tab.classList.add('active');
            document.getElementById('tab-' + tab.dataset.tab).classList.add('active');
        });
    });
}

function initDateDefaults() {
    const now = new Date();
    document.getElementById('expense-date').value = now.toISOString().split('T')[0];
    document.getElementById('filter-end').value = now.toISOString().split('T')[0];
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    document.getElementById('filter-start').value = firstDay.toISOString().split('T')[0];
}

// ===== 分类图标池 (Font Awesome 6 class names) =====
const ICON_POOL = [
    'fa-solid fa-cart-shopping', 'fa-solid fa-coins', 'fa-solid fa-gift',
    'fa-solid fa-cake-candles', 'fa-solid fa-mug-hot', 'fa-solid fa-pizza-slice',
    'fa-solid fa-bus', 'fa-solid fa-plane', 'fa-solid fa-film',
    'fa-solid fa-dumbbell', 'fa-solid fa-laptop', 'fa-solid fa-mobile-screen',
    'fa-solid fa-shirt', 'fa-solid fa-paintbrush', 'fa-solid fa-music',
    'fa-solid fa-cat', 'fa-solid fa-seedling', 'fa-solid fa-box',
    'fa-solid fa-bullseye', 'fa-solid fa-star'
];

// ===== 分类颜色池 (黄色系) =====
const COLOR_POOL = [
    '#F5C542', '#E8B730', '#D4A820', '#FFE28C', '#F0D060',
    '#C9A030', '#E8C840', '#F5D050', '#C8A028', '#EFD068',
    '#D4B830', '#B8960F'
];

// ===== 分类加载 =====
async function loadCategories() {
    if (!isLoggedIn()) return;
    categories = await API.get('/api/categories');

    ['expense-category-list', 'budget-category-list'].forEach(listId => {
        const list = document.getElementById(listId);
        if (!list) return;
        list.innerHTML = '';
        categories.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.name;
            opt.textContent = c.name;
            list.appendChild(opt);
        });
    });

    const filterSel = document.getElementById('filter-category');
    if (filterSel) {
        filterSel.querySelectorAll('option:not([value=""])').forEach(o => o.remove());
        categories.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.id;
            opt.textContent = c.name;
            filterSel.appendChild(opt);
        });
    }
}

async function resolveOrCreateCategory(name) {
    const trimmed = name.trim();
    const existing = categories.find(c => c.name === trimmed);
    if (existing) return existing.id;

    const icon = ICON_POOL[Math.floor(Math.random() * ICON_POOL.length)];
    const color = COLOR_POOL[Math.floor(Math.random() * COLOR_POOL.length)];
    const newCat = await API.post('/api/categories', { name: trimmed, icon, color });
    await loadCategories();
    return newCat.id;
}

// ===== 支出管理 =====
async function loadExpenses() {
    if (!isLoggedIn()) return;
    const start = document.getElementById('filter-start').value;
    const end = document.getElementById('filter-end').value;
    const categoryId = document.getElementById('filter-category').value || '';
    let url = '/api/expenses?';
    if (start) url += 'start=' + start + '&';
    if (end) url += 'end=' + end + '&';
    if (categoryId) url += 'categoryId=' + categoryId + '&';
    const expenses = await API.get(url);
    currentExpenses = expenses;
    renderExpenseList(expenses);
}

function renderExpenseList(expenses) {
    const container = document.getElementById('expense-list');
    if (!expenses || expenses.length === 0) {
        container.innerHTML = '<p class="empty-hint">还没有支出记录哦，开始记账吧</p>';
        return;
    }
    container.innerHTML = expenses.map(e => `
        <div class="expense-item" style="border-left-color: ${e.category.color || '#F5C542'}">
            <span class="expense-icon"><i class="${e.category.icon || 'fa-solid fa-tag'}"></i></span>
            <div class="expense-info">
                <div class="expense-cat">${e.category.name}</div>
                <div class="expense-desc">${e.description || ''}</div>
                <div class="expense-date">${e.expenseDate}</div>
            </div>
            <span class="expense-amount">-&yen;${Number(e.amount).toFixed(2)}</span>
            <button class="expense-edit" onclick="startEdit(${e.id})" title="编辑"><i class="fa-solid fa-pen"></i></button>
            <button class="expense-delete" onclick="deleteExpense(${e.id})" title="删除"><i class="fa-solid fa-trash-can"></i></button>
        </div>
    `).join('');
}

function startEdit(id) {
    const expense = currentExpenses.find(e => e.id === id);
    if (!expense) return;
    editingExpenseId = id;
    document.getElementById('expense-amount').value = Number(expense.amount);
    document.getElementById('expense-category').value = expense.category.name;
    document.getElementById('expense-desc').value = expense.description || '';
    document.getElementById('expense-date').value = expense.expenseDate;
    document.getElementById('btn-expense-submit').innerHTML = '<i class="fa-solid fa-floppy-disk"></i> 更新支出';
    document.getElementById('btn-expense-cancel').style.display = '';
    document.querySelector('.expense-form-card').scrollIntoView({ behavior: 'smooth' });
}

function cancelEdit() {
    editingExpenseId = null;
    document.getElementById('expense-form').reset();
    initDateDefaults();
    document.getElementById('btn-expense-submit').innerHTML = '<i class="fa-solid fa-star"></i> 记录支出';
    document.getElementById('btn-expense-cancel').style.display = 'none';
}

async function handleExpenseSubmit(e) {
    e.preventDefault();
    if (!isLoggedIn()) { showLoginPrompt(); return; }
    const categoryName = document.getElementById('expense-category').value.trim();
    if (!categoryName) return;
    const categoryId = await resolveOrCreateCategory(categoryName);
    const data = {
        amount: document.getElementById('expense-amount').value,
        categoryId: categoryId,
        description: document.getElementById('expense-desc').value,
        expenseDate: document.getElementById('expense-date').value
    };
    if (editingExpenseId) {
        await API.put('/api/expenses/' + editingExpenseId, data);
    } else {
        await API.post('/api/expenses', data);
    }
    cancelEdit();
    await loadExpenses();
    await loadBudgets();
    await checkBudgetAlerts();
}

async function deleteExpense(id) {
    await API.del('/api/expenses/' + id);
    await loadExpenses();
    await loadBudgets();
}

// ===== 预算管理 =====
async function loadBudgets() {
    if (!isLoggedIn()) return;
    currentBudgets = await API.get('/api/budgets');
    const budgets = currentBudgets;
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
    const weekStart = getMonday(now).toISOString().split('T')[0];
    const weekEnd = getSunday(now).toISOString().split('T')[0];

    const container = document.getElementById('budget-list');
    if (!budgets || budgets.length === 0) {
        container.innerHTML = '<p class="empty-hint">还没有设置预算哦，设置预算帮你省钱</p>';
        return;
    }

    for (const b of budgets) {
        const isWeekly = b.periodType === 'WEEKLY';
        const start = isWeekly ? weekStart : monthStart;
        const end = isWeekly ? weekEnd : monthEnd;
        const spent = await fetchSpent(b.category.id, start, end);
        b._spent = spent;
    }

    container.innerHTML = budgets.map(b => {
        const spent = b._spent || 0;
        const rawPct = b.amount > 0 ? (spent / b.amount) * 100 : 0;
        const barWidth = Math.min(rawPct, 100);
        let cls = 'safe';
        if (rawPct > 100) cls = 'danger';
        else if (rawPct > 80) cls = 'warn';
        const label = b.periodType === 'WEEKLY' ? '每周' : '月度';
        const labelCls = b.periodType === 'WEEKLY' ? 'weekly' : 'monthly';
        return `
            <div class="budget-item">
                <span style="font-size:24px;color:var(--gold)"><i class="${b.category.icon || 'fa-solid fa-tag'}"></i></span>
                <span style="font-weight:600;width:60px">${b.category.name}</span>
                <div class="budget-progress">
                    <div style="display:flex;justify-content:space-between;font-size:13px">
                        <span>&yen;${Number(spent).toFixed(0)} / &yen;${Number(b.amount).toFixed(0)}</span>
                        <span>${Math.min(rawPct, 100).toFixed(0)}%</span>
                    </div>
                    <div class="progress-bar-bg">
                        <div class="progress-bar-fill ${cls}" style="width:${barWidth}%"></div>
                    </div>
                </div>
                <span class="budget-period-tag ${labelCls}">${label}</span>
                <button class="expense-edit" onclick="startEditBudget(${b.id})" title="编辑"><i class="fa-solid fa-pen"></i></button>
                <button class="budget-delete" onclick="deleteBudget(${b.id})"><i class="fa-solid fa-trash-can"></i></button>
            </div>
        `;
    }).join('');
}

async function fetchSpent(categoryId, start, end) {
    const res = await fetch('/api/expenses?categoryId=' + categoryId + '&start=' + start + '&end=' + end, {
        headers: { 'Authorization': 'Bearer ' + authToken }
    });
    const expenses = await res.json();
    return expenses.reduce((sum, e) => sum + Number(e.amount), 0);
}

async function handleSaveBudget(e) {
    e.preventDefault();
    if (!isLoggedIn()) { showLoginPrompt(); return; }
    const categoryName = document.getElementById('budget-category').value.trim();
    if (!categoryName) return;
    const categoryId = await resolveOrCreateCategory(categoryName);
    const data = {
        categoryId: categoryId,
        amount: document.getElementById('budget-amount').value,
        periodType: document.getElementById('budget-period').value
    };
    if (editingBudgetId) {
        await API.put('/api/budgets/' + editingBudgetId, data);
    } else {
        await API.post('/api/budgets', data);
    }
    cancelEditBudget();
    await loadBudgets();
}

async function deleteBudget(id) {
    await API.del('/api/budgets/' + id);
    await loadBudgets();
}

function startEditBudget(id) {
    const budget = currentBudgets.find(b => b.id === id);
    if (!budget) return;
    editingBudgetId = id;
    document.getElementById('budget-category').value = budget.category.name;
    document.getElementById('budget-amount').value = Number(budget.amount);
    document.getElementById('budget-period').value = budget.periodType;
    document.getElementById('btn-budget-submit').innerHTML = '<i class="fa-solid fa-floppy-disk"></i> 更新预算';
    document.getElementById('btn-budget-cancel').style.display = '';
    document.querySelector('#tab-budget .card').scrollIntoView({ behavior: 'smooth' });
}

function cancelEditBudget() {
    editingBudgetId = null;
    document.getElementById('budget-form').reset();
    document.getElementById('btn-budget-submit').innerHTML = '<i class="fa-solid fa-floppy-disk"></i> 保存预算';
    document.getElementById('btn-budget-cancel').style.display = 'none';
}

// ===== 报表 =====
function updateReportDateInputs() {
    const type = document.getElementById('report-type').value;
    const container = document.getElementById('report-date-inputs');
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');

    if (type === 'monthly') {
        container.innerHTML = `<input type="month" id="rp-month" value="${y}-${m}">`;
    } else if (type === 'weekly') {
        container.innerHTML = `<input type="month" id="rp-week-month" value="${y}-${m}">`;
    } else if (type === 'comparison') {
        const lm = String(now.getMonth() === 0 ? 12 : now.getMonth()).padStart(2, '0');
        const ly = now.getMonth() === 0 ? y - 1 : y;
        container.innerHTML = `
            <input type="month" id="rp-cmp1" value="${ly}-${lm}">
            <span>VS</span>
            <input type="month" id="rp-cmp2" value="${y}-${m}">
        `;
    }
}

async function generateReport() {
    if (!isLoggedIn()) { showLoginPrompt(); return; }
    const type = document.getElementById('report-type').value;
    let data;

    if (type === 'monthly') {
        const val = document.getElementById('rp-month').value.split('-');
        data = await API.get('/api/reports/monthly?year=' + val[0] + '&month=' + parseInt(val[1]));
        data = { period1: data, period1Label: val[0] + '年' + parseInt(val[1]) + '月', periodType: 'MONTHLY' };
    } else if (type === 'weekly') {
        const val = document.getElementById('rp-week-month').value.split('-');
        const weeks = await API.get('/api/reports/weekly?year=' + val[0] + '&month=' + parseInt(val[1]));
        showWeeklyReport(weeks);
        return;
    } else if (type === 'comparison') {
        const p1 = document.getElementById('rp-cmp1').value;
        const p2 = document.getElementById('rp-cmp2').value;
        data = await API.get('/api/reports/comparison?periodType=MONTHLY&period1=' + p1 + '&period2=' + p2);
    }

    showComparisonReport(data);
}

function isEmptyData(data) {
    const items = data.period2 ? data.period2.items : data.period1.items;
    return !items || items.length === 0;
}

function showEmptyHint() {
    document.getElementById('report-chart-card').style.display = 'none';
    document.getElementById('report-summary-card').style.display = '';
    document.getElementById('report-summary').innerHTML = '';
    document.getElementById('report-total').innerHTML = `
        <div style="text-align:center;padding:40px 20px;color:var(--brown-light);font-size:15px;line-height:2">
            <i class="fa-solid fa-piggy-bank" style="font-size:48px;color:var(--gold);display:block;margin-bottom:16px"></i>
            您还没有记账记录噢<br>点击右下角小猪试试聊天记账吧
        </div>`;
}

function showComparisonReport(data) {
    if (isEmptyData(data)) { showEmptyHint(); return; }
    document.getElementById('report-chart-card').style.display = '';
    document.getElementById('report-summary-card').style.display = '';

    if (data.period2) {
        renderComparisonChart(data);
        renderSummary(data.period2.items, data.period2.total, data.period2Label);
    } else {
        renderPieChart(data.period1.items);
        renderBarChartForSingle(data.period1.items);
        renderSummary(data.period1.items, data.period1.total, data.period1Label);
    }
}

function showWeeklyReport(weeks) {
    const totalAll = weeks.reduce((s, w) => s + Number(w.total || 0), 0);
    if (totalAll === 0) { showEmptyHint(); return; }

    document.getElementById('report-chart-card').style.display = '';
    document.getElementById('report-summary-card').style.display = '';

    if (currentPieChart) currentPieChart.destroy();
    if (currentBarChart) currentBarChart.destroy();

    const labels = weeks.map(w => '第' + w.week + '周');
    const totals = weeks.map(w => Number(w.total));

    const ctx = document.getElementById('bar-chart').getContext('2d');
    currentBarChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: '支出金额',
                data: totals,
                backgroundColor: ['#F5C542', '#E8B730', '#D4A820', '#FFE28C', '#F0D060', '#C9A030'],
                borderRadius: 10,
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false },
                title: { display: true, text: '每周支出对比', font: { size: 16 } }
            },
            scales: {
                y: { beginAtZero: true, ticks: { callback: v => '¥' + v } }
            }
        }
    });

    document.getElementById('pie-chart').parentElement.style.display = 'none';
    renderSummary(weeks[weeks.length - 1]?.items || [], weeks[weeks.length - 1]?.total || 0, '最后一周');
}

function renderComparisonChart(data) {
    if (currentPieChart) currentPieChart.destroy();
    if (currentBarChart) currentBarChart.destroy();

    document.getElementById('pie-chart').parentElement.style.display = '';

    const p1Items = data.period1.items || [];
    const allCats = [...new Set([...p1Items.map(i => i.categoryName), ...(data.period2?.items || []).map(i => i.categoryName)])];

    const p1Map = {}; p1Items.forEach(i => p1Map[i.categoryName] = Number(i.amount));
    const p2Map = {}; (data.period2?.items || []).forEach(i => p2Map[i.categoryName] = Number(i.amount));

    const ctx = document.getElementById('bar-chart').getContext('2d');
    currentBarChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: allCats,
            datasets: [
                {
                    label: data.period1Label || '上期',
                    data: allCats.map(c => p1Map[c] || 0),
                    backgroundColor: '#D4A820',
                    borderRadius: 8,
                },
                {
                    label: data.period2Label || '本期',
                    data: allCats.map(c => p2Map[c] || 0),
                    backgroundColor: '#F5C542',
                    borderRadius: 8,
                }
            ]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { position: 'bottom', labels: { padding: 16, usePointStyle: true } },
                title: { display: true, text: (data.period1Label || '') + ' VS ' + (data.period2Label || ''), font: { size: 16 } }
            },
            scales: { y: { beginAtZero: true, ticks: { callback: v => '¥' + v } } }
        }
    });

    renderPieChart(data.period2?.items || []);
}

function renderPieChart(items) {
    if (currentPieChart) currentPieChart.destroy();
    const ctx = document.getElementById('pie-chart').getContext('2d');
    const total = items.reduce((s, i) => s + Number(i.amount), 0);
    currentPieChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: items.map(i => i.categoryName),
            datasets: [{
                data: items.map(i => Number(i.amount)),
                backgroundColor: items.map(i => i.color || '#F5C542'),
                borderWidth: 2,
                borderColor: '#fff',
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { position: 'bottom', labels: { padding: 16, usePointStyle: true, pointStyleWidth: 12 } },
                title: { display: true, text: '支出分类占比', font: { size: 16 } },
                tooltip: {
                    callbacks: {
                        label: ctx => {
                            const val = ctx.parsed;
                            const pct = total > 0 ? (val / total * 100).toFixed(1) : 0;
                            return ' ¥' + val.toFixed(2) + ' (' + pct + '%)';
                        }
                    }
                }
            }
        }
    });
}

function renderBarChartForSingle(items) {
    if (currentBarChart) currentBarChart.destroy();
    const ctx = document.getElementById('bar-chart').getContext('2d');
    currentBarChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: items.map(i => i.categoryName),
            datasets: [{
                label: '支出金额',
                data: items.map(i => Number(i.amount)),
                backgroundColor: items.map(i => i.color || '#F5C542'),
                borderRadius: 10,
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false },
                title: { display: true, text: '各分类支出', font: { size: 16 } }
            },
            scales: {
                y: { beginAtZero: true, ticks: { callback: v => '¥' + v } }
            }
        }
    });
}

function renderSummary(items, total, label) {
    document.getElementById('report-summary').innerHTML = items.map(i => `
        <div class="category-row">
            <div class="cat-left">
                <span class="color-dot" style="background:${i.color}"></span>
                <span><i class="${i.icon || 'fa-solid fa-tag'}"></i> ${i.categoryName}</span>
            </div>
            <span class="cat-amount">&yen;${Number(i.amount).toFixed(2)}</span>
        </div>
    `).join('') || '<p class="empty-hint">暂无数据</p>';

    document.getElementById('report-total').innerHTML = `
        ${label || ''} 总支出：<strong>&yen;${Number(total).toFixed(2)}</strong>
    `;
}

// ===== 预算超限检查 & 威胁弹窗 =====
async function checkBudgetAlerts() {
    if (!isLoggedIn()) return;
    const alerts = await API.get('/api/reports/budget-check');
    if (alerts.length > 0) {
        showThreat(alerts);
    }
}

function showThreat(alerts) {
    const overlay = document.getElementById('threat-overlay');
    const titleEl = document.getElementById('threat-title');
    const msgEl = document.getElementById('threat-message');
    const detailsEl = document.getElementById('threat-details');
    const box = overlay.querySelector('.threat-box');

    const maxOver = Math.max(...alerts.map(a => Number(a.overAmount)));
    const level = THREAT_LEVELS.find(l => maxOver <= l.maxOver) || THREAT_LEVELS[THREAT_LEVELS.length - 1];
    const threat = level.threats[Math.floor(Math.random() * level.threats.length)];

    titleEl.textContent = level.label;
    msgEl.textContent = threat;

    let intensity;
    if (maxOver <= 200) intensity = 'low';
    else if (maxOver <= 500) intensity = 'mid';
    else if (maxOver <= 1000) intensity = 'high';
    else intensity = 'extreme';

    box.className = 'threat-box threat-' + intensity;

    detailsEl.innerHTML = alerts.map(a => `
        <div style="margin:8px 0">
            <i class="${a.icon || 'fa-solid fa-tag'}"></i> <strong>${a.categoryName}</strong>：
            ${a.periodLabel}已花 <span style="color:#D4A020">&yen;${Number(a.spentAmount).toFixed(2)}</span>，
            超预算 <span style="color:#D4A020">&yen;${Number(a.overAmount).toFixed(2)}</span>
            （预算 &yen;${Number(a.budgetAmount).toFixed(2)}）
        </div>
    `).join('');

    overlay.classList.remove('hidden');
}

function closeThreat() {
    document.getElementById('threat-overlay').classList.add('hidden');
}

// ===== AI 悬浮球提示 =====
const FAB_PROMPTS = [
    '来试试功能，省钱小猪帮你高效省钱',
    '告诉我你今天花了什么，我帮你记账',
    '想知道这个月哪里花超了吗？点我看看',
    '你的省钱小助手已上线，随时待命',
    '记账太麻烦？跟我说句话就行',
    '预算快不够了？我来帮你盯着',
    '一键分析消费习惯，聪明省钱从今天开始',
    '别乱花钱啦，点我看看你的账单',
    '试试语音记账？打字太慢的话直接告诉我',
    '新功能上线，快来体验智能记账',
];

let fabPromptQueue = [];
let fabTooltipEl = null;
let fabAutoTimer = null;
let fabHideTimer = null;
let fabHovering = false;

function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function getNextPrompt() {
    if (fabPromptQueue.length === 0) {
        fabPromptQueue = shuffleArray([...FAB_PROMPTS]);
    }
    return fabPromptQueue.pop();
}

function ensureTooltipEl() {
    if (!fabTooltipEl) {
        fabTooltipEl = document.createElement('div');
        fabTooltipEl.className = 'fab-tooltip';
        document.body.appendChild(fabTooltipEl);
    }
    return fabTooltipEl;
}

function showFabTooltip(text) {
    const el = ensureTooltipEl();
    el.textContent = text;
    el.classList.add('show');
}

function hideFabTooltip() {
    if (fabTooltipEl) {
        fabTooltipEl.classList.remove('show');
    }
}

function startAutoPrompt() {
    if (fabAutoTimer) clearInterval(fabAutoTimer);
    fabAutoTimer = setInterval(() => {
        if (!isLoggedIn() || fabHovering) return;
        showFabTooltip(getNextPrompt());
        if (fabHideTimer) clearTimeout(fabHideTimer);
        fabHideTimer = setTimeout(() => hideFabTooltip(), 5000);
    }, 60000);
}

// ===== AI 悬浮球 & 聊天面板 =====
function initAiFab() {
    const fab = document.getElementById('ai-fab');

    fab.addEventListener('click', () => {
        if (!isLoggedIn()) { showLoginPrompt(); return; }
        hideFabTooltip();
        showOverlay('ai-overlay');
        document.getElementById('ai-input').focus();
    });

    fab.addEventListener('mouseenter', () => {
        if (!isLoggedIn()) return;
        fabHovering = true;
        hideFabTooltip();
        // clear auto hide timer
        if (fabHideTimer) { clearTimeout(fabHideTimer); fabHideTimer = null; }
        showFabTooltip(getNextPrompt());
    });

    fab.addEventListener('mouseleave', () => {
        fabHovering = false;
        setTimeout(() => {
            if (!fabHovering) hideFabTooltip();
        }, 300);
    });
}

function initAiChatEvents() {
    document.getElementById('btn-close-ai').addEventListener('click', () => {
        hideOverlay('ai-overlay');
    });
    document.getElementById('btn-ai-send').addEventListener('click', sendAiMessage);
    document.getElementById('ai-input').addEventListener('keydown', e => { if (e.key === 'Enter') sendAiMessage(); });
    document.querySelectorAll('.ai-quick-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (!isLoggedIn()) { showLoginPrompt(); return; }
            document.getElementById('ai-input').value = btn.dataset.text;
            sendAiMessage();
        });
    });

    document.getElementById('ai-overlay').addEventListener('click', function(e) {
        if (e.target === this) hideOverlay('ai-overlay');
    });
}

async function sendAiMessage() {
    if (!isLoggedIn()) { showLoginPrompt(); return; }
    const input = document.getElementById('ai-input');
    const message = input.value.trim();
    if (!message) return;
    input.value = '';
    input.disabled = true;
    document.getElementById('btn-ai-send').disabled = true;

    appendAiMessage('user', message);
    const typingId = showTyping();

    try {
        const data = await API.post('/api/ai/chat', { message });
        removeTyping(typingId);
        appendAiMessage('bot', data.reply || '嗯...我暂时不知道说什么');
        await loadExpenses();
        await loadBudgets();
        if (data.expenseCreated) {
            await loadCategories();
            await checkBudgetAlerts();
        }
    } catch (err) {
        removeTyping(typingId);
        appendAiMessage('bot', '连接 AI 失败了，请检查网络或 API Key 配置');
    }

    input.disabled = false;
    document.getElementById('btn-ai-send').disabled = false;
    input.focus();
    scrollAiMessages();
}

function appendAiMessage(role, text) {
    const container = document.getElementById('ai-messages');
    const div = document.createElement('div');
    div.className = 'ai-msg ai-msg-' + role;
    const avatarIcon = role === 'user' ? 'fa-solid fa-face-smile' : 'fa-solid fa-piggy-bank';
    div.innerHTML = `
        <span class="ai-msg-avatar"><i class="${avatarIcon}"></i></span>
        <div class="ai-msg-bubble">${escapeHtml(text).replace(/\n/g, '<br>')}</div>
    `;
    container.appendChild(div);
    scrollAiMessages();
}

function showTyping() {
    const container = document.getElementById('ai-messages');
    const div = document.createElement('div');
    div.className = 'ai-msg ai-msg-bot ai-typing-indicator';
    div.innerHTML = `
        <span class="ai-msg-avatar"><i class="fa-solid fa-piggy-bank"></i></span>
        <div class="ai-msg-bubble"><div class="ai-typing"><span></span><span></span><span></span></div></div>
    `;
    container.appendChild(div);
    scrollAiMessages();
    return div;
}

function removeTyping(el) {
    if (el && el.parentNode) el.parentNode.removeChild(el);
}

function scrollAiMessages() {
    const container = document.getElementById('ai-messages');
    container.scrollTop = container.scrollHeight;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ===== 登录动画 =====
function playLoginAnimation() {
    return new Promise((resolve) => {
        const overlay = document.getElementById('anim-overlay');
        const canvas = document.getElementById('anim-canvas');
        const skipBtn = document.getElementById('anim-skip-btn');
        const welcomeText = document.getElementById('anim-welcome-text');
        const ctx = canvas.getContext('2d');

        let animFrame;
        let resolved = false;
        const totalDuration = 5500; // ms

        function resize() {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        }
        resize();
        window.addEventListener('resize', resize);

        function finish() {
            if (resolved) return;
            resolved = true;
            cancelAnimationFrame(animFrame);
            window.removeEventListener('resize', resize);
            welcomeText.classList.remove('show');
            welcomeText.classList.add('hidden');
            overlay.classList.add('fading-out');
            overlay.addEventListener('transitionend', function handler() {
                overlay.removeEventListener('transitionend', handler);
                overlay.classList.add('hidden');
                overlay.classList.remove('fading-out', 'fade-to-cream');
                resolve();
            });
        }

        function skip() {
            if (resolved) return;
            resolved = true;
            cancelAnimationFrame(animFrame);
            window.removeEventListener('resize', resize);
            welcomeText.classList.remove('show');
            welcomeText.classList.add('hidden');
            overlay.classList.add('fading-out');
            overlay.addEventListener('transitionend', function handler() {
                overlay.removeEventListener('transitionend', handler);
                overlay.classList.add('hidden');
                overlay.classList.remove('fading-out', 'fade-to-cream');
                resolve();
            });
        }

        skipBtn.addEventListener('click', skip);
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) skip();
        });

        // Start
        overlay.classList.remove('hidden');
        const startTime = performance.now();

        function drawWallet(cx, cy, scaleY, color) {
            const w = 240;
            const h = 150 * scaleY;
            ctx.save();
            ctx.translate(cx, cy);
            // shadow
            ctx.shadowColor = 'rgba(0,0,0,0.5)';
            ctx.shadowBlur = 35;
            ctx.shadowOffsetY = 14;
            // body
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.roundRect(-w/2, -h/2, w, h, 16);
            ctx.fill();
            ctx.shadowColor = 'transparent';
            // clasp
            ctx.fillStyle = '#8B7355';
            ctx.beginPath();
            ctx.roundRect(-20, -h/2 - 8, 40, 20, 10);
            ctx.fill();
            // stitch line
            ctx.strokeStyle = 'rgba(255,255,255,0.15)';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 8]);
            ctx.beginPath();
            ctx.roundRect(-w/2 + 16, -h/2 + 16, w - 32, h - 32, 12);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
        }

        function lerp(a, b, t) { return a + (b - a) * t; }

        function lerpColor(c1, c2, t) {
            const r1 = parseInt(c1.slice(1,3), 16), g1 = parseInt(c1.slice(3,5), 16), b1 = parseInt(c1.slice(5,7), 16);
            const r2 = parseInt(c2.slice(1,3), 16), g2 = parseInt(c2.slice(3,5), 16), b2 = parseInt(c2.slice(5,7), 16);
            const r = Math.round(lerp(r1, r2, t));
            const g = Math.round(lerp(g1, g2, t));
            const b = Math.round(lerp(b1, b2, t));
            return '#' + r.toString(16).padStart(2,'0') + g.toString(16).padStart(2,'0') + b.toString(16).padStart(2,'0');
        }

        // Particle system
        const coins = [];
        const COIN_COLORS = ['#F5C542', '#FFE28C', '#E8B730', '#D4A820', '#F0D060'];
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;

        function spawnCoins() {
            for (let i = 0; i < 250; i++) {
                const angle = Math.random() * Math.PI * 2;
                const speed = 6 + Math.random() * 18;
                coins.push({
                    x: cx,
                    y: cy,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed - 4,
                    radius: 10 + Math.random() * 14,
                    color: COIN_COLORS[Math.floor(Math.random() * COIN_COLORS.length)],
                    rotation: Math.random() * Math.PI * 2,
                    rotSpeed: (Math.random() - 0.5) * 0.4,
                    opacity: 1,
                    lineAngle: Math.random() * Math.PI * 2,
                });
            }
        }

        function updateCoins(speed) {
            for (const c of coins) {
                c.x += c.vx * speed;
                c.y += c.vy * speed;
                c.vy += 0.18 * speed; // gravity
                c.rotation += c.rotSpeed * speed;
                c.opacity -= 0.005 * speed;
                if (c.opacity < 0) c.opacity = 0;
            }
        }

        function drawCoins(ctx) {
            for (const c of coins) {
                if (c.opacity <= 0) continue;
                ctx.save();
                ctx.globalAlpha = c.opacity;
                ctx.translate(c.x, c.y);
                ctx.rotate(c.rotation);
                // coin body
                ctx.fillStyle = c.color;
                ctx.beginPath();
                ctx.arc(0, 0, c.radius, 0, Math.PI * 2);
                ctx.fill();
                // rim
                ctx.strokeStyle = 'rgba(180,130,40,0.6)';
                ctx.lineWidth = 1;
                ctx.stroke();
                // center line for spin effect
                ctx.beginPath();
                ctx.moveTo(-c.radius * 0.6, 0);
                ctx.lineTo(c.radius * 0.6, 0);
                ctx.strokeStyle = 'rgba(180,130,40,0.4)';
                ctx.lineWidth = 1;
                ctx.stroke();
                ctx.restore();
            }
        }

        const FLAT_COLOR = '#3E2C0A';
        const FULL_COLOR = '#8B6914';
        let burstFlash = 0;
        let coinsSpawned = false;
        let coinsFrozen = false;
        let bgTransitioned = false;
        let frozenCoins = [];

        function generateCarpetCoins() {
            const carpet = [];
            const w = canvas.width;
            const h = canvas.height;
            const count = Math.floor(w * h / 2400);
            for (let i = 0; i < count; i++) {
                carpet.push({
                    x: Math.random() * w,
                    y: Math.random() * h,
                    radius: 6 + Math.random() * 18,
                    color: COIN_BG_COLORS[Math.floor(Math.random() * COIN_BG_COLORS.length)],
                    rotation: Math.random() * Math.PI * 2,
                });
            }
            return carpet;
        }

        function drawCoinCarpet() {
            for (const c of frozenCoins) {
                drawCoinShape(ctx, c.x, c.y, c.radius, c.color, c.rotation);
            }
            // cream overlay
            ctx.fillStyle = 'rgba(254,249,230,0.60)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        function frame(now) {
            const elapsed = now - startTime;
            const t = elapsed / totalDuration;

            // Update skip button countdown
            const remaining = Math.max(0, Math.ceil((totalDuration - elapsed) / 1000));
            skipBtn.textContent = '跳过 / ' + remaining + 's';

            ctx.clearRect(0, 0, canvas.width, canvas.height);
            const cxNow = canvas.width / 2;
            const cyNow = canvas.height / 2;

            if (elapsed < 2800) {
                // APPEAR + INFLATE
                let scaleY, color;
                if (elapsed < 800) {
                    const pt = elapsed / 800;
                    const eased = pt < 0.5 ? 2*pt*pt : -1+(4-2*pt)*pt; // easeInOutQuad
                    scaleY = lerp(0.15, 0.3, eased);
                    color = FLAT_COLOR;
                } else {
                    const pt = (elapsed - 800) / 2000;
                    const eased = pt < 0.5 ? 2*pt*pt : -1+(4-2*pt)*pt;
                    scaleY = lerp(0.3, 1.0, eased);
                    color = lerpColor(FLAT_COLOR, FULL_COLOR, eased);
                }
                // glow during inflate
                if (elapsed > 800) {
                    const glowAlpha = Math.min(1, (elapsed - 800) / 1500) * 0.15;
                    const glow = ctx.createRadialGradient(cxNow, cyNow, 60, cxNow, cyNow, 260);
                    glow.addColorStop(0, 'rgba(245,197,66,' + glowAlpha + ')');
                    glow.addColorStop(1, 'rgba(245,197,66,0)');
                    ctx.fillStyle = glow;
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                }
                drawWallet(cxNow, cyNow, scaleY, color);
            } else if (elapsed < 3000) {
                // BURST flash
                const flashT = (elapsed - 2800) / 200;
                burstFlash = Math.max(0, 1 - flashT);
                const flash = ctx.createRadialGradient(cxNow, cyNow, 0, cxNow, cyNow, 400);
                flash.addColorStop(0, 'rgba(255,255,255,' + (0.9 * burstFlash) + ')');
                flash.addColorStop(0.3, 'rgba(255,240,200,' + (0.5 * burstFlash) + ')');
                flash.addColorStop(1, 'rgba(255,200,100,0)');
                ctx.fillStyle = flash;
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                if (!coinsSpawned) {
                    spawnCoins();
                    coinsSpawned = true;
                }
            } else if (elapsed < 4500) {
                // COINS phase
                const pt = (elapsed - 3000) / 1500;
                const speed = 1.0 + pt * 0.3;
                updateCoins(speed);
                drawCoins(ctx);
                // Fade coins out near the end
            } else if (elapsed < 5500) {
                // TEXT phase: coin carpet + cream overlay + welcome text
                if (!coinsFrozen) {
                    coinsFrozen = true;
                    frozenCoins = generateCarpetCoins();
                }
                drawCoinCarpet();

                if (!bgTransitioned) {
                    bgTransitioned = true;
                    overlay.classList.add('fade-to-cream');
                }

                if (elapsed > 4500 && welcomeText.classList.contains('hidden')) {
                    welcomeText.classList.remove('hidden');
                    requestAnimationFrame(() => {
                        welcomeText.classList.add('show');
                    });
                }
            }

            if (elapsed >= totalDuration) {
                finish();
            } else {
                animFrame = requestAnimationFrame(frame);
            }
        }

        animFrame = requestAnimationFrame(frame);
    });
}

// ===== 工具函数 =====
function getMonday(d) {
    const date = new Date(d);
    const day = date.getDay();
    const diff = date.getDate() - day + (day === 0 ? -6 : 1);
    date.setDate(diff);
    date.setHours(0, 0, 0, 0);
    return date;
}

function getSunday(d) {
    const date = new Date(d);
    const day = date.getDay();
    const diff = date.getDate() - day + (day === 0 ? 0 : 7);
    date.setDate(diff);
    date.setHours(23, 59, 59, 999);
    return date;
}
