/* ============================================
   CaloriQ — App Logic
   Vanilla JS — No frameworks, localStorage only
   ============================================ */

(function () {
    'use strict';

    // ==========================================
    // Constants & Config
    // ==========================================
    const STORAGE_KEYS = {
        ENTRIES: 'caloriq_entries',
        SETTINGS: 'caloriq_settings',
    };

    const DEFAULT_SETTINGS = {
        calorieGoal: 2000,
        proteinGoal: 150,
        carbsGoal: 250,
        fatGoal: 65,
    };

    const FOOD_PRESETS = [
        { name: 'Chicken Breast', calories: 165, protein: 31, carbs: 0, fat: 3.6 },
        { name: 'Brown Rice', calories: 216, protein: 5, carbs: 45, fat: 1.8 },
        { name: 'Banana', calories: 105, protein: 1.3, carbs: 27, fat: 0.4 },
        { name: 'Egg (Large)', calories: 72, protein: 6.3, carbs: 0.4, fat: 4.8 },
        { name: 'Greek Yogurt', calories: 100, protein: 17, carbs: 6, fat: 0.7 },
        { name: 'Oatmeal', calories: 154, protein: 5.3, carbs: 27, fat: 2.6 },
        { name: 'Salmon Fillet', calories: 208, protein: 20, carbs: 0, fat: 13 },
        { name: 'Avocado', calories: 240, protein: 3, carbs: 12, fat: 22 },
        { name: 'Almonds (28g)', calories: 164, protein: 6, carbs: 6, fat: 14 },
    ];

    const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // ==========================================
    // State
    // ==========================================
    let currentDate = new Date();
    let settings = loadSettings();
    let selectedMealType = 'breakfast';

    // ==========================================
    // DOM Elements
    // ==========================================
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    // ==========================================
    // Utility Functions
    // ==========================================
    function formatDateKey(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function formatDisplayDate(date) {
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        if (formatDateKey(date) === formatDateKey(today)) return 'Today';
        if (formatDateKey(date) === formatDateKey(yesterday)) return 'Yesterday';
        if (formatDateKey(date) === formatDateKey(tomorrow)) return 'Tomorrow';

        return `${DAYS_SHORT[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}`;
    }

    function isToday(date) {
        return formatDateKey(date) === formatDateKey(new Date());
    }

    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    }

    // ==========================================
    // localStorage Helpers
    // ==========================================
    function loadSettings() {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
            return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
        } catch {
            return { ...DEFAULT_SETTINGS };
        }
    }

    function saveSettings() {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    }

    function loadAllEntries() {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.ENTRIES);
            return raw ? JSON.parse(raw) : {};
        } catch {
            return {};
        }
    }

    function saveAllEntries(entries) {
        localStorage.setItem(STORAGE_KEYS.ENTRIES, JSON.stringify(entries));
    }

    function getEntriesForDate(dateKey) {
        const all = loadAllEntries();
        return all[dateKey] || [];
    }

    function setEntriesForDate(dateKey, entries) {
        const all = loadAllEntries();
        all[dateKey] = entries;
        saveAllEntries(all);
    }

    function addEntry(dateKey, entry) {
        const entries = getEntriesForDate(dateKey);
        entries.push(entry);
        setEntriesForDate(dateKey, entries);
    }

    function removeEntry(dateKey, entryId) {
        let entries = getEntriesForDate(dateKey);
        entries = entries.filter((e) => e.id !== entryId);
        setEntriesForDate(dateKey, entries);
    }

    function updateEntry(dateKey, entryId, updates) {
        const entries = getEntriesForDate(dateKey);
        const idx = entries.findIndex((e) => e.id === entryId);
        if (idx !== -1) {
            entries[idx] = { ...entries[idx], ...updates };
            setEntriesForDate(dateKey, entries);
        }
    }

    // ==========================================
    // SVG Gradient Injection
    // ==========================================
    function injectSVGDefs() {
        const svg = document.querySelector('.calorie-ring');
        if (!svg) return;
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        defs.innerHTML = `
            <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#7c5cfc"/>
                <stop offset="100%" stop-color="#5ce1e6"/>
            </linearGradient>
        `;
        svg.prepend(defs);

        // Apply gradient stroke
        const ringProgress = $('#ring-progress');
        if (ringProgress) {
            ringProgress.style.stroke = 'url(#ringGradient)';
        }
    }

    // ==========================================
    // Rendering
    // ==========================================
    function renderAll() {
        renderDate();
        renderStats();
        renderMeals();
        renderWeeklyChart();
    }

    function renderDate() {
        const el = $('#header-date');
        if (el) {
            const d = currentDate;
            el.textContent = `${formatDisplayDate(d)} · ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
        }
    }

    function renderStats() {
        const dateKey = formatDateKey(currentDate);
        const entries = getEntriesForDate(dateKey);

        let totalCal = 0, totalProtein = 0, totalCarbs = 0, totalFat = 0;
        entries.forEach((e) => {
            const servings = e.servings || 1;
            totalCal += (e.calories || 0) * servings;
            totalProtein += (e.protein || 0) * servings;
            totalCarbs += (e.carbs || 0) * servings;
            totalFat += (e.fat || 0) * servings;
        });

        totalCal = Math.round(totalCal);
        totalProtein = Math.round(totalProtein * 10) / 10;
        totalCarbs = Math.round(totalCarbs * 10) / 10;
        totalFat = Math.round(totalFat * 10) / 10;

        const remaining = settings.calorieGoal - totalCal;
        const progress = Math.min(totalCal / settings.calorieGoal, 1);
        const circumference = 2 * Math.PI * 85; // r=85
        const offset = circumference * (1 - progress);

        // Ring
        const ringProgress = $('#ring-progress');
        if (ringProgress) {
            ringProgress.style.strokeDashoffset = offset;
            if (totalCal > settings.calorieGoal) {
                ringProgress.classList.add('over-goal');
            } else {
                ringProgress.classList.remove('over-goal');
            }
        }

        // Animated counter
        animateValue($('#ring-consumed'), totalCal);
        $('#ring-goal').textContent = settings.calorieGoal;

        const remEl = $('#stat-remaining');
        if (remEl) {
            animateValue(remEl, Math.abs(remaining));
            if (remaining < 0) {
                remEl.classList.add('over');
                remEl.closest('.ring-stat').querySelector('.ring-stat-label').textContent = 'Over';
            } else {
                remEl.classList.remove('over');
                remEl.closest('.ring-stat').querySelector('.ring-stat-label').textContent = 'Remaining';
            }
        }
        animateValue($('#stat-consumed'), totalCal);

        // Macros
        const proteinPct = Math.min((totalProtein / settings.proteinGoal) * 100, 100);
        const carbsPct = Math.min((totalCarbs / settings.carbsGoal) * 100, 100);
        const fatPct = Math.min((totalFat / settings.fatGoal) * 100, 100);

        $('#protein-bar').style.width = proteinPct + '%';
        $('#carbs-bar').style.width = carbsPct + '%';
        $('#fat-bar').style.width = fatPct + '%';

        $('#protein-value').textContent = totalProtein + 'g';
        $('#carbs-value').textContent = totalCarbs + 'g';
        $('#fat-value').textContent = totalFat + 'g';
    }

    function animateValue(el, target) {
        if (!el) return;
        const current = parseInt(el.textContent) || 0;
        if (current === target) return;

        const duration = 600;
        const startTime = performance.now();

        function step(timestamp) {
            const elapsed = timestamp - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
            const value = Math.round(current + (target - current) * eased);
            el.textContent = value;
            if (progress < 1) {
                requestAnimationFrame(step);
            }
        }
        requestAnimationFrame(step);
    }

    function renderMeals() {
        const dateKey = formatDateKey(currentDate);
        const entries = getEntriesForDate(dateKey);

        const groups = { breakfast: [], lunch: [], dinner: [], snacks: [] };
        entries.forEach((e) => {
            const meal = e.mealType || 'snacks';
            if (groups[meal]) groups[meal].push(e);
        });

        ['breakfast', 'lunch', 'dinner', 'snacks'].forEach((meal) => {
            const listEl = $(`#list-${meal}`);
            const totalEl = $(`#total-${meal}`);
            if (!listEl || !totalEl) return;

            const items = groups[meal];
            let mealTotal = 0;
            items.forEach((e) => {
                mealTotal += (e.calories || 0) * (e.servings || 1);
            });
            totalEl.textContent = Math.round(mealTotal) + ' kcal';

            if (items.length === 0) {
                listEl.innerHTML = '<div class="empty-state">No entries yet</div>';
                return;
            }

            listEl.innerHTML = items.map((entry) => {
                const servings = entry.servings || 1;
                const kcal = Math.round((entry.calories || 0) * servings);
                const p = Math.round(((entry.protein || 0) * servings) * 10) / 10;
                const c = Math.round(((entry.carbs || 0) * servings) * 10) / 10;
                const f = Math.round(((entry.fat || 0) * servings) * 10) / 10;

                return `
                    <div class="meal-entry" data-id="${entry.id}">
                        <div class="meal-entry-info">
                            <span class="meal-entry-name">${escapeHtml(entry.name)}</span>
                            <div class="meal-entry-meta">
                                <span><span class="meta-dot protein"></span>${p}g P</span>
                                <span><span class="meta-dot carbs"></span>${c}g C</span>
                                <span><span class="meta-dot fat"></span>${f}g F</span>
                                ${servings !== 1 ? `<span>×${servings}</span>` : ''}
                            </div>
                        </div>
                        <div class="meal-entry-right">
                            <span class="meal-entry-kcal">${kcal}</span>
                            <div class="meal-entry-actions">
                                <button class="btn-entry-action edit" title="Edit" data-id="${entry.id}" aria-label="Edit entry">✎</button>
                                <button class="btn-entry-action delete" title="Delete" data-id="${entry.id}" aria-label="Delete entry">✕</button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        });
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    function renderWeeklyChart() {
        const chartEl = $('#weekly-chart');
        if (!chartEl) return;

        const today = new Date();
        const days = [];

        for (let i = 6; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            const key = formatDateKey(d);
            const entries = getEntriesForDate(key);
            let total = 0;
            entries.forEach((e) => {
                total += (e.calories || 0) * (e.servings || 1);
            });
            days.push({
                day: DAYS_SHORT[d.getDay()],
                total: Math.round(total),
                isToday: i === 0,
                dateKey: key,
            });
        }

        const maxVal = Math.max(settings.calorieGoal, ...days.map((d) => d.total));

        chartEl.innerHTML = days.map((d) => {
            const heightPct = maxVal > 0 ? (d.total / maxVal) * 100 : 0;
            const isOver = d.total > settings.calorieGoal;
            return `
                <div class="week-bar-wrapper">
                    <span class="week-bar-kcal">${d.total > 0 ? d.total : ''}</span>
                    <div class="week-bar-track">
                        <div class="week-bar ${isOver ? 'over' : ''} ${d.isToday ? 'today' : ''}"
                             style="height: ${heightPct}%"></div>
                    </div>
                    <span class="week-bar-day ${d.isToday ? 'is-today' : ''}">${d.day}</span>
                </div>
            `;
        }).join('');
    }

    function renderPresets() {
        const grid = $('#presets-grid');
        if (!grid) return;

        grid.innerHTML = FOOD_PRESETS.map((p, i) => `
            <button type="button" class="preset-btn" data-preset-index="${i}">
                <span class="preset-name">${p.name}</span>
                <span class="preset-kcal">${p.calories} kcal</span>
            </button>
        `).join('');
    }

    // ==========================================
    // Toasts
    // ==========================================
    function showToast(message, type = 'success') {
        const container = $('#toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        container.appendChild(toast);

        setTimeout(() => {
            if (toast.parentNode) toast.remove();
        }, 3200);
    }

    // ==========================================
    // Modal Helpers
    // ==========================================
    function openModal(id) {
        const modal = $(`#${id}`);
        if (modal) {
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
            // Focus first input
            setTimeout(() => {
                const firstInput = modal.querySelector('input[type="text"], input[type="number"]');
                if (firstInput) firstInput.focus();
            }, 100);
        }
    }

    function closeModal(id) {
        const modal = $(`#${id}`);
        if (modal) {
            modal.classList.remove('active');
            document.body.style.overflow = '';
        }
    }

    function closeAllModals() {
        $$('.modal-overlay').forEach((m) => m.classList.remove('active'));
        document.body.style.overflow = '';
    }

    // ==========================================
    // Event Handlers
    // ==========================================
    function setupEventListeners() {
        // Navigation
        $('#btn-prev-day').addEventListener('click', () => {
            currentDate.setDate(currentDate.getDate() - 1);
            renderAll();
        });

        $('#btn-next-day').addEventListener('click', () => {
            currentDate.setDate(currentDate.getDate() + 1);
            renderAll();
        });

        $('#btn-today').addEventListener('click', () => {
            currentDate = new Date();
            renderAll();
        });

        // Add meal button
        $('#btn-add-meal').addEventListener('click', () => {
            resetAddForm();
            openModal('modal-add-food');
        });

        // Close modals
        $('#btn-close-add').addEventListener('click', () => closeModal('modal-add-food'));
        $('#btn-close-settings').addEventListener('click', () => closeModal('modal-settings'));
        $('#btn-close-edit').addEventListener('click', () => closeModal('modal-edit-food'));

        // Click overlay to close
        $$('.modal-overlay').forEach((overlay) => {
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) closeAllModals();
            });
        });

        // Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') closeAllModals();
        });

        // Settings
        $('#btn-settings').addEventListener('click', () => {
            $('#input-calorie-goal').value = settings.calorieGoal;
            $('#input-protein-goal').value = settings.proteinGoal;
            $('#input-carbs-goal').value = settings.carbsGoal;
            $('#input-fat-goal').value = settings.fatGoal;
            openModal('modal-settings');
        });

        // Settings form
        $('#form-settings').addEventListener('submit', (e) => {
            e.preventDefault();
            settings.calorieGoal = parseInt($('#input-calorie-goal').value) || 2000;
            settings.proteinGoal = parseInt($('#input-protein-goal').value) || 150;
            settings.carbsGoal = parseInt($('#input-carbs-goal').value) || 250;
            settings.fatGoal = parseInt($('#input-fat-goal').value) || 65;
            saveSettings();
            closeModal('modal-settings');
            renderAll();
            showToast('Settings saved successfully');
        });

        // Clear today
        $('#btn-clear-today').addEventListener('click', () => {
            if (confirm('Clear all entries for today?')) {
                setEntriesForDate(formatDateKey(new Date()), []);
                closeModal('modal-settings');
                renderAll();
                showToast('Today\'s log cleared', 'info');
            }
        });

        // Clear all
        $('#btn-clear-all').addEventListener('click', () => {
            if (confirm('Delete ALL data? This cannot be undone.')) {
                localStorage.removeItem(STORAGE_KEYS.ENTRIES);
                localStorage.removeItem(STORAGE_KEYS.SETTINGS);
                settings = { ...DEFAULT_SETTINGS };
                closeModal('modal-settings');
                renderAll();
                showToast('All data cleared', 'info');
            }
        });

        // Meal type selector (Add modal)
        setupMealTypeSelector('#form-add-food .meal-type-selector', (meal) => {
            selectedMealType = meal;
        });

        // Meal type selector (Edit modal)
        setupMealTypeSelector('#edit-meal-selector', () => {});

        // Add food form
        $('#form-add-food').addEventListener('submit', (e) => {
            e.preventDefault();
            const name = $('#input-food-name').value.trim();
            const calories = parseFloat($('#input-calories').value) || 0;
            const servings = parseFloat($('#input-serving').value) || 1;
            const protein = parseFloat($('#input-protein').value) || 0;
            const carbs = parseFloat($('#input-carbs').value) || 0;
            const fat = parseFloat($('#input-fat').value) || 0;

            if (!name) {
                showToast('Please enter a food name', 'error');
                return;
            }

            const entry = {
                id: generateId(),
                name,
                calories,
                servings,
                protein,
                carbs,
                fat,
                mealType: selectedMealType,
                createdAt: Date.now(),
            };

            addEntry(formatDateKey(currentDate), entry);
            closeModal('modal-add-food');
            renderAll();
            showToast(`${name} added to ${selectedMealType}`);
        });

        // Edit food form
        $('#form-edit-food').addEventListener('submit', (e) => {
            e.preventDefault();
            const id = $('#edit-food-id').value;
            const name = $('#edit-food-name').value.trim();
            const calories = parseFloat($('#edit-calories').value) || 0;
            const servings = parseFloat($('#edit-serving').value) || 1;
            const protein = parseFloat($('#edit-protein').value) || 0;
            const carbs = parseFloat($('#edit-carbs').value) || 0;
            const fat = parseFloat($('#edit-fat').value) || 0;

            // Get selected meal from edit modal
            const activeMealBtn = $('#edit-meal-selector .meal-type-btn.active');
            const mealType = activeMealBtn ? activeMealBtn.dataset.meal : 'snacks';

            if (!name) {
                showToast('Please enter a food name', 'error');
                return;
            }

            const dateKey = formatDateKey(currentDate);

            // Check if meal type changed — we might need to move the entry
            const entries = getEntriesForDate(dateKey);
            const existing = entries.find(en => en.id === id);

            if (existing) {
                updateEntry(dateKey, id, { name, calories, servings, protein, carbs, fat, mealType });
            }

            closeModal('modal-edit-food');
            renderAll();
            showToast('Entry updated');
        });

        // Presets
        $('#presets-grid').addEventListener('click', (e) => {
            const btn = e.target.closest('.preset-btn');
            if (!btn) return;
            const idx = parseInt(btn.dataset.presetIndex);
            const preset = FOOD_PRESETS[idx];
            if (!preset) return;

            $('#input-food-name').value = preset.name;
            $('#input-calories').value = preset.calories;
            $('#input-protein').value = preset.protein;
            $('#input-carbs').value = preset.carbs;
            $('#input-fat').value = preset.fat;
            $('#input-serving').value = 1;
        });

        // Delegation: meal entry actions (edit/delete)
        document.addEventListener('click', (e) => {
            const editBtn = e.target.closest('.btn-entry-action.edit');
            const deleteBtn = e.target.closest('.btn-entry-action.delete');

            if (deleteBtn) {
                const id = deleteBtn.dataset.id;
                const dateKey = formatDateKey(currentDate);
                const entries = getEntriesForDate(dateKey);
                const entry = entries.find((en) => en.id === id);
                removeEntry(dateKey, id);
                renderAll();
                showToast(entry ? `${entry.name} removed` : 'Entry removed', 'info');
            }

            if (editBtn) {
                const id = editBtn.dataset.id;
                const dateKey = formatDateKey(currentDate);
                const entries = getEntriesForDate(dateKey);
                const entry = entries.find((en) => en.id === id);
                if (!entry) return;

                $('#edit-food-id').value = entry.id;
                $('#edit-food-name').value = entry.name;
                $('#edit-calories').value = entry.calories || 0;
                $('#edit-serving').value = entry.servings || 1;
                $('#edit-protein').value = entry.protein || 0;
                $('#edit-carbs').value = entry.carbs || 0;
                $('#edit-fat').value = entry.fat || 0;

                // Set active meal type
                const mealBtns = $$('#edit-meal-selector .meal-type-btn');
                mealBtns.forEach((btn) => {
                    btn.classList.toggle('active', btn.dataset.meal === (entry.mealType || 'snacks'));
                });

                openModal('modal-edit-food');
            }
        });
    }

    function setupMealTypeSelector(containerSel, onChange) {
        const container = $(containerSel);
        if (!container) return;

        container.addEventListener('click', (e) => {
            const btn = e.target.closest('.meal-type-btn');
            if (!btn) return;

            container.querySelectorAll('.meal-type-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            onChange(btn.dataset.meal);
        });
    }

    function resetAddForm() {
        const form = $('#form-add-food');
        if (form) form.reset();
        $('#input-serving').value = 1;
        selectedMealType = 'breakfast';

        // Reset meal type buttons
        const btns = $$('#form-add-food .meal-type-btn');
        btns.forEach((b) => {
            b.classList.toggle('active', b.dataset.meal === 'breakfast');
        });
    }

    // ==========================================
    // Initialization
    // ==========================================
    function init() {
        injectSVGDefs();
        renderPresets();
        renderAll();
        setupEventListeners();
    }

    // Wait for DOM
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
