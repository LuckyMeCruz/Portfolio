// Basic state and content data
const state = {
	active: 'about',
	menuIndex: 0,
	credits: 1
};

const projects = [
    {
        title: 'Tombits Payter',
        desc: 'Fighting simulator inspired by Street Fighter.',
        url: 'https://tombits-fighter.vercel.app/',
        tags: ['Vercel', 'Game', 'Fighting']
    },
    {
        title: 'Pixel Painter',
        desc: '8-bit pixel editor built with Canvas API.',
        url: 'https://example.com/pixel',
        tags: ['Canvas', 'Tool']
    },
    {
        title: 'Synthwave UI Kit',
        desc: 'Neon components and themes for modern apps.',
        url: 'https://example.com/synthwave',
        tags: ['Design', 'CSS']
    }
];
// Mutable base projects so you can edit/delete built-in samples when unlocked
const LS_BASE_KEY = 'arcade_base_projects_v1';
function loadBaseProjects(defaults) {
    try {
        const raw = localStorage.getItem(LS_BASE_KEY);
        if (!raw) return defaults.slice();
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : defaults.slice();
    } catch { return defaults.slice(); }
}
function saveBaseProjects(list) {
    try { localStorage.setItem(LS_BASE_KEY, JSON.stringify(list)); } catch {}
}
let baseProjects = loadBaseProjects(projects);

// Persisted projects in localStorage
const LS_KEY = 'arcade_projects_v1';
function loadUserProjects() {
    try {
        const raw = localStorage.getItem(LS_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
}
function saveUserProjects(list) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(list)); } catch {}
}
let userProjects = loadUserProjects();
let controlsUnlocked = false;
let editMode = true;
let introActive = true;
let gameUnlocked = false;

const skills = [
    'JavaScript', 'TypeScript', 'React', 'Node.js', 'CSS / SASS',
    'WebGL / Canvas', 'Accessibility (a11y)', 'Testing (Jest, Playwright)',
    'Design Systems', 'REST / GraphQL', 'CI/CD', 'Performance Tuning'
];

// DOM helpers
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

// Audio: lightweight beeps
let audioCtx;
function getAudioCtx() {
    if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) audioCtx = new Ctx();
    }
    return audioCtx;
}
function playBeep(frequency = 440, durationMs = 120, type = 'square', volume = 0.05) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    gain.gain.value = volume;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
}
function playSelect() { playBeep(520, 100, 'square', 0.06); }
function playMove() { playBeep(320, 60, 'square', 0.04); }
function playBack() { playBeep(220, 80, 'sawtooth', 0.04); }
function playCoin() { playBeep(880, 90, 'square', 0.06); }

function setActivePanel(id) {
    state.active = id;
    $$('.panel').forEach(p => p.classList.toggle('active', p.id === id));
    $$('.menu-item').forEach((b, i) => {
        const match = b.dataset.target === id;
        b.classList.toggle('active', match);
        if (match) state.menuIndex = i;
    });
    const activePanel = document.getElementById(id);
    activePanel && activePanel.focus({ preventScroll: true });
}

function renderProjects() {
    const grid = $('#projects-grid');
    if (!grid) return;
    const all = [...userProjects, ...baseProjects];
    grid.innerHTML = all.map((p, idx) => {
        const isUser = idx < userProjects.length;
        const controls = controlsUnlocked && editMode ? `
            <div class=\"actions\" data-idx=\"${idx}\" data-user=\"${isUser ? '1' : '0'}\">
                <button class=\"btn-mini\" data-edit=\"${idx}\" data-user=\"${isUser ? '1' : '0'}\" aria-label=\"Edit project\" title=\"Edit project\">✎</button>
            </div>` : '';
        return `
        <article class="card">
            <div class="title">${p.title}</div>
            <div class="desc">${p.desc}</div>
            <div class="tags">${p.tags.join(' • ')}</div>
            <div style="margin-top: 0.5rem"><a href="${p.url}" target="_blank" rel="noreferrer noopener">PLAY ▶</a></div>
            ${controls}
        </article>`;
    }).join('');

    // Wire edit
    if (controlsUnlocked) {
        grid.querySelectorAll('[data-edit]').forEach(btn => {
            btn.addEventListener('click', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                const i = parseInt(btn.getAttribute('data-edit'), 10);
                const isUser = btn.getAttribute('data-user') === '1';
                startEditProject(i, isUser);
            }, { passive: false });
        });
    }
}

function renderSkills() {
    const list = $('#skills-list');
    if (!list) return;
    list.innerHTML = skills.map(s => `<li>${s}</li>`).join('');
}

function updateCredits() {
    const el = $('#credits');
    if (el) el.textContent = String(state.credits).padStart(2, '0');
    const el2 = $('#login-credits');
    if (el2) el2.textContent = String(state.credits).padStart(2, '0');
}

function lockUI(lock) {
    const menuButtons = $$('.menu .menu-item');
    let newActiveIndex = 0;
    menuButtons.forEach(btn => {
        const target = btn.dataset.target;
        if (!target) return;
        if (target === 'login') {
            btn.style.display = lock ? 'inline-block' : 'none';
            btn.classList.toggle('active', lock);
            if (lock) newActiveIndex = Array.from(menuButtons).indexOf(btn);
        } else {
            btn.style.display = lock ? 'none' : 'inline-block';
            if (lock) btn.classList.toggle('active', false);
            if (!lock && target === 'about') newActiveIndex = Array.from(menuButtons).indexOf(btn);
        }
    });
    // Show only login panel when locked
    if (lock) {
        setActivePanel('login');
        const logout = document.getElementById('logout-btn');
        if (logout) { logout.style.display = 'none'; logout.setAttribute('aria-hidden', 'true'); }
    } else {
        // Hide login panel when unlocked
        const loginPanel = document.getElementById('login');
        if (loginPanel) loginPanel.classList.remove('active');
    }
    // Update menu index to the intended active item (login when locked, about when unlocked)
    state.menuIndex = Math.max(0, newActiveIndex);
}

function handleKeyboard(e) {
    // If a text field or contenteditable is focused, don't handle global shortcuts
    const activeEl = document.activeElement;
    const isTyping = activeEl && ((activeEl.tagName === 'INPUT') || (activeEl.tagName === 'TEXTAREA') || activeEl.isContentEditable === true);
    if (isTyping) return;

    // If start/login is active, handle only crediting and start
    if (introActive) {
        if (e.key === 'c' || e.key === 'C') {
            state.credits = Math.min(99, state.credits + 1);
            updateCredits();
            playCoin();
            e.preventDefault();
            return;
        }
        if (e.key === 'Enter' && state.credits >= 5) {
            // Unlock other panels after 5 credits
            introActive = false;
            gameUnlocked = true;
            lockUI(false);
            setActivePanel('about');
            const logout = document.getElementById('logout-btn');
            if (logout) { logout.style.display = 'inline-block'; logout.setAttribute('aria-hidden', 'false'); }
            e.preventDefault();
            return;
        }
        // Ignore all other keys while intro shown
        e.preventDefault();
        return;
    }
    // Suppress global shortcuts while modal is open to allow typing
    const overlay = document.getElementById('modal-overlay');
    const panelOverlay = document.getElementById('panel-modal-overlay');
    if (overlay && overlay.hidden === false) {
        if (e.key === 'Escape') closeModal();
        return; // do not preventDefault to allow text inputs
    }
    if (panelOverlay && panelOverlay.hidden === false) {
        if (e.key === 'Escape') {
            panelOverlay.hidden = true;
            panelOverlay.style.display = 'none';
            panelOverlay.setAttribute('aria-hidden', 'true');
        }
        return;
    }
    const items = $$('.menu-item');
    if (!items.length) return;
    const max = items.length - 1;

    switch (e.key) {
        case 'ArrowRight':
        case 'ArrowDown':
            state.menuIndex = Math.min(max, state.menuIndex + 1);
            items[state.menuIndex].focus();
            playMove();
            break;
        case 'ArrowLeft':
        case 'ArrowUp':
            state.menuIndex = Math.max(0, state.menuIndex - 1);
            items[state.menuIndex].focus();
            playMove();
            break;
        case 'Enter':
            setActivePanel(items[state.menuIndex].dataset.target);
            playSelect();
            break;
        case 'Escape':
            setActivePanel('about');
            playBack();
            break;
        default:
            return;
    }
    e.preventDefault();
}

function wireMenuClicks() {
    const menuItems = $$('.menu .menu-item');
    menuItems.forEach((btn, i) => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.target;
            if (!target) return;
            setActivePanel(target);
            playSelect();
        });
        btn.addEventListener('touchend', () => playSelect(), { passive: true });
        btn.addEventListener('focus', () => state.menuIndex = i);
    });
}

function wireButtons() {
    const panelOrder = ['about','projects','skills','contact'];
    const enterBtn = document.getElementById('btn-enter');
    const logoutBtn = document.getElementById('logout-btn');
    if (enterBtn) enterBtn.addEventListener('click', () => {
        // Enter behavior mirrors keyboard Enter
        if (introActive) {
            if (state.credits >= 5) {
                introActive = false;
                gameUnlocked = true;
                lockUI(false);
                setActivePanel('about');
                const logout = document.getElementById('logout-btn');
                if (logout) { logout.style.display = 'inline-block'; logout.setAttribute('aria-hidden', 'false'); }
            }
            return;
        }
        const items = $$('.menu .menu-item');
        if (items.length) setActivePanel(items[state.menuIndex].dataset.target);
    });
    if (logoutBtn) logoutBtn.addEventListener('click', () => {
        // Reset to start
        introActive = true;
        gameUnlocked = false;
        state.credits = 0;
        updateCredits();
        lockUI(true);
    });
}

function openModal() {
    const overlay = document.getElementById('modal-overlay');
    if (!overlay) return;
    // Ensure Projects tab remains selected when the modal opens
    setActivePanel('projects');
    overlay.hidden = false;
    overlay.style.display = 'grid';
    overlay.setAttribute('aria-hidden', 'false');
    const name = document.getElementById('proj-name');
    name && name.focus();
}

function closeModal() {
    const overlay = document.getElementById('modal-overlay');
    if (!overlay) return;
    overlay.hidden = true;
    overlay.style.display = 'none';
    overlay.setAttribute('aria-hidden', 'true');
}

function clearProjectForm() {
    const form = document.getElementById('project-form');
    if (!form) return;
    const name = document.getElementById('proj-name');
    const desc = document.getElementById('proj-desc');
    const tags = document.getElementById('proj-tags');
    const url = document.getElementById('proj-url');
    const err = document.getElementById('form-error');
    if (name) name.value = '';
    if (desc) desc.value = '';
    if (tags) tags.value = '';
    if (url) url.value = '';
    if (err) err.hidden = true;
    delete form.dataset.editIndex;
    delete form.dataset.baseIndex;
    const delBtn = document.getElementById('delete-project');
    if (delBtn) { delBtn.style.display = 'none'; delBtn.setAttribute('aria-hidden', 'true'); }
}

function wireUploadModal() {
    const btn = document.getElementById('upload-btn');
    const form = document.getElementById('project-form');
    const cancel = document.getElementById('cancel-modal');
    const delBtn = document.getElementById('delete-project');
    const err = document.getElementById('form-error');
    const aboutEdit = document.getElementById('about-edit');
    const skillsEdit = document.getElementById('skills-edit');
    const contactEdit = document.getElementById('contact-edit');
    const panelModal = document.getElementById('panel-modal-overlay');
    const panelCancel = document.getElementById('panel-cancel');
    const panelForm = document.getElementById('panel-form');
    const panelText = document.getElementById('panel-text');
    const panelTitle = document.getElementById('panel-modal-title');
    const panelTextFields = document.getElementById('panel-text-fields');
    const panelContactFields = document.getElementById('panel-contact-fields');
    const contactName = document.getElementById('contact-name');
    const contactUrl = document.getElementById('contact-url');
    const contactAnchor = document.getElementById('contact-anchor');
    // Secret unlock via Konami-like code or phrase
    const SECRET = 'lesterpogi';
    let buffer = '';
    document.addEventListener('keydown', (e) => {
        const ch = e.key.length === 1 ? e.key : '';
        if (ch) {
            buffer = (buffer + ch).slice(-SECRET.length);
            if (buffer.toLowerCase() === SECRET) {
                const el = document.getElementById('upload-btn');
                controlsUnlocked = true;
                if (el) { el.style.display = 'inline-block'; el.setAttribute('aria-hidden', 'false'); }
                if (aboutEdit) { aboutEdit.style.display = 'inline-block'; aboutEdit.setAttribute('aria-hidden', 'false'); }
                if (skillsEdit) { skillsEdit.style.display = 'inline-block'; skillsEdit.setAttribute('aria-hidden', 'false'); }
                if (contactEdit) { contactEdit.style.display = 'inline-block'; contactEdit.setAttribute('aria-hidden', 'false'); }
                renderProjects();
            }
        }
    });
    if (btn) btn.addEventListener('click', () => { clearProjectForm(); openModal(); });
    // Always keep edit mode on when unlocked, since the per-card edit icons are subtle
    if (cancel) cancel.addEventListener('click', () => { closeModal(); err && (err.hidden = true); });
    if (delBtn) delBtn.addEventListener('click', () => {
        const form = document.getElementById('project-form');
        if (form.dataset.editIndex) {
            const i = parseInt(form.dataset.editIndex, 10);
            deleteProject(i);
        } else if (form.dataset.baseIndex) {
            const bi = parseInt(form.dataset.baseIndex, 10);
            deleteBaseProject(bi);
        }
        closeModal();
    });
    if (form) form.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = (document.getElementById('proj-name').value || '').trim();
        const desc = (document.getElementById('proj-desc').value || '').trim();
        const tagsRaw = (document.getElementById('proj-tags').value || '').trim();
        const url = (document.getElementById('proj-url').value || '').trim();
        if (!title || !url) {
            if (err) { err.textContent = 'Name and URL are required.'; err.hidden = false; }
            return;
        }
        try {
            const _ = new URL(url);
        } catch {
            if (err) { err.textContent = 'Please enter a valid URL (https://...)'; err.hidden = false; }
            return;
        }
        const tags = tagsRaw ? tagsRaw.split(',').map(s => s.trim()).filter(Boolean) : [];
        if (form.dataset.editIndex) {
            const i = parseInt(form.dataset.editIndex, 10);
            userProjects[i] = { title, desc, url, tags };
            delete form.dataset.editIndex;
        } else if (form.dataset.baseIndex) {
            const bi = parseInt(form.dataset.baseIndex, 10);
            baseProjects[bi] = { title, desc, url, tags };
            delete form.dataset.baseIndex;
        } else {
            const newProj = { title, desc, url, tags };
            userProjects = [newProj, ...userProjects];
        }
        saveUserProjects(userProjects);
        renderProjects();
        closeModal();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const overlay = document.getElementById('modal-overlay');
            if (overlay && overlay.hidden === false) closeModal();
        }
    });

    // Panel edit handlers via modal
    const aboutBody = document.getElementById('about-body');
    const skillsBody = document.getElementById('skills-body');
    const contactBody = document.getElementById('contact-body');
    const LS_ABOUT = 'arcade_about_html_v1';
    const LS_SKILLS = 'arcade_skills_html_v1';
    const LS_CONTACT = 'arcade_contact_html_v1';
    // Load ABOUT (plain text)
    try { const a = localStorage.getItem(LS_ABOUT); if (a && aboutBody) aboutBody.textContent = a; } catch {}
    // Load SKILLS (comma-separated string or JSON array) and rebuild list
    try {
        const s = localStorage.getItem(LS_SKILLS);
        if (s && skillsBody) {
            let items;
            if (s.trim().startsWith('[')) { items = JSON.parse(s); } else { items = s.split(',').map(x => x.trim()).filter(Boolean); }
            const ul = document.createElement('ul'); ul.className = 'skills';
            items.forEach(t => { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
            skillsBody.innerHTML = '';
            skillsBody.appendChild(ul);
        }
    } catch {}
    // Load CONTACT (JSON array of {name,url,anchor}) and rebuild lines
    try {
        const c = localStorage.getItem(LS_CONTACT);
        if (c && contactBody) {
            const list = JSON.parse(c);
            contactBody.innerHTML = '';
            list.forEach(entry => {
                if (!entry || !entry.name || !entry.url || !entry.anchor) return;
                const p = document.createElement('p');
                const a = document.createElement('a');
                a.href = entry.url; a.target = '_blank'; a.rel = 'noreferrer noopener'; a.textContent = entry.anchor;
                p.appendChild(document.createTextNode(entry.name + ': '));
                p.appendChild(a);
                contactBody.appendChild(p);
            });
        }
    } catch {}

    function openPanelModal(title, current, onSave, mode = 'text') {
        if (!panelModal || !panelText || !panelTitle) return;
        panelTitle.textContent = title;
        if (mode === 'text') {
            if (panelTextFields) panelTextFields.style.display = 'block';
            if (panelContactFields) panelContactFields.style.display = 'none';
            panelText.value = current;
        } else if (mode === 'contact') {
            if (panelTextFields) panelTextFields.style.display = 'none';
            if (panelContactFields) panelContactFields.style.display = 'block';
            if (contactName) contactName.value = '';
            if (contactUrl) contactUrl.value = '';
            if (contactAnchor) contactAnchor.value = '';
        }
        panelModal.hidden = false;
        panelModal.style.display = 'grid';
        panelModal.setAttribute('aria-hidden', 'false');
        (mode === 'text' ? panelText : contactName).focus();
        function submitHandler(e) {
            e.preventDefault();
            if (mode === 'text') {
                onSave(panelText.value);
            } else {
                const cn = (contactName && contactName.value || '').trim();
                const cu = (contactUrl && contactUrl.value || '').trim();
                const ca = (contactAnchor && contactAnchor.value || '').trim();
                onSave({ name: cn, url: cu, anchor: ca });
            }
            closePanelModal();
        }
        function cancelHandler() { closePanelModal(); }
        function closePanelModal() {
            panelModal.hidden = true;
            panelModal.style.display = 'none';
            panelModal.setAttribute('aria-hidden', 'true');
            panelForm && panelForm.removeEventListener('submit', submitHandler);
            panelCancel && panelCancel.removeEventListener('click', cancelHandler);
        }
        panelForm && panelForm.addEventListener('submit', submitHandler);
        panelCancel && panelCancel.addEventListener('click', cancelHandler);
    }

    if (aboutEdit && aboutBody) aboutEdit.addEventListener('click', () => openPanelModal('Edit About', aboutBody.textContent || '', (val) => {
        // Plain text only for ABOUT
        aboutBody.textContent = val;
        try { localStorage.setItem(LS_ABOUT, val); } catch {}
    }, 'text'));
    if (skillsEdit && skillsBody) skillsEdit.addEventListener('click', () => openPanelModal('Edit Skills', (skillsBody.textContent || '').replace(/\s+/g,' ').trim(), (val) => {
        // Comma-separated -> list items
        const parts = val.split(',').map(s => s.trim()).filter(Boolean);
        const ul = document.createElement('ul');
        ul.className = 'skills';
        parts.forEach(t => { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
        skillsBody.innerHTML = '';
        skillsBody.appendChild(ul);
        try { localStorage.setItem(LS_SKILLS, parts.join(', ')); } catch {}
    }, 'text'));
    if (contactEdit && contactBody) contactEdit.addEventListener('click', () => openPanelModal('Add Contact', '', (payload) => {
        const { name, url, anchor } = payload;
        if (!name || !url || !anchor) return;
        // Append new contact line
        const p = document.createElement('p');
        const a = document.createElement('a');
        a.href = url; a.target = '_blank'; a.rel = 'noreferrer noopener'; a.textContent = anchor;
        p.appendChild(document.createTextNode(name + ': '));
        p.appendChild(a);
        contactBody.appendChild(p);
        try {
            const current = localStorage.getItem(LS_CONTACT);
            const list = current ? JSON.parse(current) : [];
            list.push({ name, url, anchor });
            localStorage.setItem(LS_CONTACT, JSON.stringify(list));
        } catch {}
    }, 'contact'));
}

function startEditProject(index, isUser) {
    const sourceList = isUser ? userProjects : [...userProjects, ...baseProjects];
    const p = sourceList[index];
    if (!p) return;
    const form = document.getElementById('project-form');
    document.getElementById('proj-name').value = p.title;
    document.getElementById('proj-desc').value = p.desc || '';
    document.getElementById('proj-tags').value = (p.tags || []).join(', ');
    document.getElementById('proj-url').value = p.url;
    if (isUser) {
        form.dataset.editIndex = String(index);
        delete form.dataset.baseIndex;
    } else {
        delete form.dataset.editIndex;
        const baseIdx = index - userProjects.length;
        form.dataset.baseIndex = String(baseIdx);
    }
    // Show delete button for both user and base projects
    const delBtn = document.getElementById('delete-project');
    if (delBtn) { delBtn.style.display = 'inline-block'; delBtn.setAttribute('aria-hidden', 'false'); }
    openModal();
}

function deleteProject(index) {
    if (index < 0 || index >= userProjects.length) return;
    if (!confirm('Delete this project?')) return;
    userProjects.splice(index, 1);
    saveUserProjects(userProjects);
    renderProjects();
}

function deleteBaseProject(baseIndex) {
    if (baseIndex < 0 || baseIndex >= baseProjects.length) return;
    if (!confirm('Delete this project?')) return;
    baseProjects.splice(baseIndex, 1);
    saveBaseProjects(baseProjects);
    renderProjects();
}

function init() {
    renderProjects();
    renderSkills();
    updateCredits();
    wireMenuClicks();
    wireButtons();
    wireUploadModal();
    // Lock UI on startup until 5 credits
    lockUI(true);
    const coinSlot = document.getElementById('coin-slot');
    if (coinSlot) {
        coinSlot.addEventListener('click', () => {
            if (introActive) {
                state.credits = Math.min(99, state.credits + 1);
                updateCredits();
                playCoin();
            }
        });
        coinSlot.addEventListener('touchend', () => {
            if (introActive) {
                state.credits = Math.min(99, state.credits + 1);
                updateCredits();
                playCoin();
            }
        }, { passive: true });
    }
    document.addEventListener('keydown', handleKeyboard);
    const year = document.getElementById('year');
    if (year) year.textContent = new Date().getFullYear();
}

document.addEventListener('DOMContentLoaded', init);


