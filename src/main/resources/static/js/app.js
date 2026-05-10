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
        label: '⚠️ 轻度提醒',
        threats: [
            '注意啦，预算刚刚超标了哦～稍微控制一下！👀',
            '哎呀，花超了一点点，下次注意就好！😉',
            '小超预算，问题不大，但要开始省了！💡',
            '温和提醒：你的小钱钱正在悄悄溜走～🌊',
            '轻度超支预警！别让数字越滚越大！🔍',
            '叮咚！你的省钱雷达发出了微弱信号～📡',
        ]
    },
    {
        maxOver: 500,
        label: '⚡ 中度警告',
        threats: [
            '喂喂喂！超了不少了，你是想当月光族吗？？💸',
            '再这样下去真的要破产了，赶紧收手！！😰',
            '你的银行卡在瑟瑟发抖你知道吗？？🏦',
            '警告！警告！消费欲望正在失控！！🚨',
            '这都已经够吃一个礼拜的泡面了，还花？？🍜',
            '醒醒吧朋友，你的存款正在以肉眼可见的速度消失！！👻',
        ]
    },
    {
        maxOver: 1000,
        label: '💀 重度威胁',
        threats: [
            '混蛋！！！你这样花钱是准备睡天桥底下吗？？？🌉',
            '完了完了完了！！你的财务状况已经亮起红灯中的红灯！！！🔴',
            '你疯了吗？？再买下去下个月连土都吃不起了！！！🪹',
            '败家子！！立刻停手！否则后果自负！！！💢',
            '你是想负债累累然后被追债的上门吗？？？🔪',
            '再花一分钱你的未来就要完蛋了！！！听懂了吗？？？💀',
        ]
    },
    {
        maxOver: Infinity,
        label: '🔥 极度恐吓',
        threats: [
            '混蛋！！！你这个败家子彻底失控了！！！你是想把整个银行都刷爆吗？？？💥💥💥',
            '滚出去看看你的银行卡余额！已经是大写的负数了！！！你是不是想流落街头？？？🏚️',
            '🆘🆘🆘 财务核爆警告！！！你的钱包已经灰飞烟灭！！！立刻！马上！停止一切消费！！！🆘🆘🆘',
            '再不收手你这辈子都别想买房买车娶媳妇了！！！听到没有！！！穷光蛋就是你！！！💀💀💀',
            '疯了吧你！！！这破消费习惯不改以后连自己都养不起！！！给我把手机放下！！！📵📵📵',
            '😡😡😡 气死我了！！！你看看你超额多少了！！！这是在犯罪式花钱！！！立刻把所有购物APP删了！！！🗑️🗑️🗑️',
            '你要为自己负责！！！再这样下去你的人生就要被消费主义毁了！！！醒醒吧蠢货！！！🤬💢',
            '警告警告警告！！！系统检测到毁灭性消费行为！！！建议立即冻结所有账户！！！🚫🏦🚫',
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

// ===== 初始化 =====
document.addEventListener('DOMContentLoaded', () => {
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
    // 登录入口按钮
    document.getElementById('btn-login').addEventListener('click', showLogin);

    // 登录表单
    document.getElementById('login-form').addEventListener('submit', handleLogin);
    document.getElementById('btn-demo-login').addEventListener('click', handleDemoLogin);
    document.getElementById('btn-to-register').addEventListener('click', () => {
        hideOverlay('login-overlay');
        showOverlay('register-overlay');
    });

    // 注册表单
    document.getElementById('register-form').addEventListener('submit', handleRegister);
    document.getElementById('btn-to-login').addEventListener('click', () => {
        hideOverlay('register-overlay');
        showOverlay('login-overlay');
    });

    // 退出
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
        if (!res.ok) { errorEl.textContent = data.error || '登录失败'; return; }
        saveAuth(data.token, data.username);
        hideOverlay('login-overlay');
        updateAuthUI();
        onLoggedIn();
    } catch (err) {
        errorEl.textContent = '网络错误，请稍后重试';
    }
}

function handleDemoLogin() {
    document.getElementById('login-username').value = 'demo';
    document.getElementById('login-password').value = 'demo';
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

    try {
        const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (!res.ok) { errorEl.textContent = data.error || '注册失败'; return; }
        saveAuth(data.token, data.username);
        hideOverlay('register-overlay');
        updateAuthUI();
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

// ===== 未登录拦截：点击任何交互区域弹提示 =====
document.addEventListener('click', function(e) {
    if (isLoggedIn()) return;
    // 忽略登录/注册弹窗内的点击
    if (e.target.closest('#login-overlay') || e.target.closest('#register-overlay')
        || e.target.closest('#login-prompt-overlay') || e.target.closest('#ai-overlay')) return;
    // 忽略登录入口按钮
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

// ===== 分类图标和颜色池 =====
const ICON_POOL = ['🛒', '💰', '🎁', '🎂', '☕', '🍕', '🚌', '✈️', '🎬', '🏋️', '💻', '📱', '👗', '💄', '🎵', '🐱', '🌸', '📦', '🎯', '🌟'];
const COLOR_POOL = ['#FF9AA2', '#FFB7B2', '#FFDAC1', '#B5EAD7', '#C7CEEA', '#E2F0CB', '#FFD3B6', '#D5E1DF', '#F3D1DC', '#C4E0F9', '#FCE4D6', '#D4F0F0'];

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
            opt.textContent = c.icon + ' ' + c.name;
            list.appendChild(opt);
        });
    });

    const filterSel = document.getElementById('filter-category');
    if (filterSel) {
        filterSel.querySelectorAll('option:not([value=""])').forEach(o => o.remove());
        categories.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.id;
            opt.textContent = c.icon + ' ' + c.name;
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
        container.innerHTML = '<p class="empty-hint">还没有支出记录哦，开始记账吧～ ✨</p>';
        return;
    }
    container.innerHTML = expenses.map(e => `
        <div class="expense-item" style="border-left-color: ${e.category.color || '#FF9AA2'}">
            <span class="expense-icon">${e.category.icon || '📌'}</span>
            <div class="expense-info">
                <div class="expense-cat">${e.category.name}</div>
                <div class="expense-desc">${e.description || ''}</div>
                <div class="expense-date">${e.expenseDate}</div>
            </div>
            <span class="expense-amount">-¥${Number(e.amount).toFixed(2)}</span>
            <button class="expense-edit" onclick="startEdit(${e.id})" title="编辑">✏️</button>
            <button class="expense-delete" onclick="deleteExpense(${e.id})" title="删除">🗑️</button>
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
    document.getElementById('btn-expense-submit').textContent = '💾 更新支出';
    document.getElementById('btn-expense-cancel').style.display = '';
    document.querySelector('.expense-form-card').scrollIntoView({ behavior: 'smooth' });
}

function cancelEdit() {
    editingExpenseId = null;
    document.getElementById('expense-form').reset();
    initDateDefaults();
    document.getElementById('btn-expense-submit').textContent = '✨ 记录支出';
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
        container.innerHTML = '<p class="empty-hint">还没有设置预算哦，设置预算帮你省钱～ 🎯</p>';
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
                <span style="font-size:24px">${b.category.icon || '📌'}</span>
                <span style="font-weight:600;width:60px">${b.category.name}</span>
                <div class="budget-progress">
                    <div style="display:flex;justify-content:space-between;font-size:13px">
                        <span>¥${Number(spent).toFixed(0)} / ¥${Number(b.amount).toFixed(0)}</span>
                        <span>${rawPct.toFixed(0)}%</span>
                    </div>
                    <div class="progress-bar-bg">
                        <div class="progress-bar-fill ${cls}" style="width:${barWidth}%"></div>
                    </div>
                </div>
                <span class="budget-period-tag ${labelCls}">${label}</span>
                <button class="expense-edit" onclick="startEditBudget(${b.id})" title="编辑">✏️</button>
                <button class="budget-delete" onclick="deleteBudget(${b.id})">🗑️</button>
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
    document.getElementById('btn-budget-submit').textContent = '💾 更新预算';
    document.getElementById('btn-budget-cancel').style.display = '';
    document.querySelector('#tab-budget .card').scrollIntoView({ behavior: 'smooth' });
}

function cancelEditBudget() {
    editingBudgetId = null;
    document.getElementById('budget-form').reset();
    document.getElementById('btn-budget-submit').textContent = '💾 保存预算';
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

function showComparisonReport(data) {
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
                label: '支出金额 (¥)',
                data: totals,
                backgroundColor: ['#FF9AA2', '#FFB7B2', '#FFDAC1', '#B5EAD7', '#C7CEEA', '#E2F0CB'],
                borderRadius: 10,
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false },
                title: { display: true, text: '📊 每周支出对比', font: { size: 16 } }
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
                    backgroundColor: '#FFB7B2',
                    borderRadius: 8,
                },
                {
                    label: data.period2Label || '本期',
                    data: allCats.map(c => p2Map[c] || 0),
                    backgroundColor: '#FF9AA2',
                    borderRadius: 8,
                }
            ]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { position: 'bottom', labels: { padding: 16, usePointStyle: true } },
                title: { display: true, text: '📊 ' + (data.period1Label || '') + ' VS ' + (data.period2Label || ''), font: { size: 16 } }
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
            labels: items.map(i => i.icon + ' ' + i.categoryName),
            datasets: [{
                data: items.map(i => Number(i.amount)),
                backgroundColor: items.map(i => i.color || '#FF9AA2'),
                borderWidth: 2,
                borderColor: '#fff',
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { position: 'bottom', labels: { padding: 16, usePointStyle: true, pointStyleWidth: 12 } },
                title: { display: true, text: '🍩 支出分类占比', font: { size: 16 } },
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
            labels: items.map(i => i.icon + ' ' + i.categoryName),
            datasets: [{
                label: '支出金额 (¥)',
                data: items.map(i => Number(i.amount)),
                backgroundColor: items.map(i => i.color || '#FF9AA2'),
                borderRadius: 10,
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false },
                title: { display: true, text: '📊 各分类支出', font: { size: 16 } }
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
                <span>${i.icon} ${i.categoryName}</span>
            </div>
            <span class="cat-amount">¥${Number(i.amount).toFixed(2)}</span>
        </div>
    `).join('') || '<p class="empty-hint">暂无数据</p>';

    document.getElementById('report-total').innerHTML = `
        💰 ${label || ''} 总支出：<strong>¥${Number(total).toFixed(2)}</strong>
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
            ${a.icon} <strong>${a.categoryName}</strong>：
            ${a.periodLabel}已花 <span style="color:#ff4757">¥${Number(a.spentAmount).toFixed(2)}</span>，
            超预算 <span style="color:#ff4757">¥${Number(a.overAmount).toFixed(2)}</span>
            （预算 ¥${Number(a.budgetAmount).toFixed(2)}）
        </div>
    `).join('');

    overlay.classList.remove('hidden');
}

function closeThreat() {
    document.getElementById('threat-overlay').classList.add('hidden');
}

// ===== AI 悬浮球 & 聊天面板 =====
function initAiFab() {
    document.getElementById('ai-fab').addEventListener('click', () => {
        if (!isLoggedIn()) { showLoginPrompt(); return; }
        showOverlay('ai-overlay');
        document.getElementById('ai-input').focus();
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

    // 点击 AI 弹窗背景关闭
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
        appendAiMessage('bot', data.reply || '嗯...我暂时不知道说什么😅');
        await loadExpenses();
        await loadBudgets();
        if (data.expenseCreated) {
            await loadCategories();
            await checkBudgetAlerts();
        }
    } catch (err) {
        removeTyping(typingId);
        appendAiMessage('bot', '😵 连接 AI 失败了，请检查网络或 API Key 配置～');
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
    const avatar = role === 'user' ? '😊' : '🐷';
    div.innerHTML = `
        <span class="ai-msg-avatar">${avatar}</span>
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
        <span class="ai-msg-avatar">🐷</span>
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
