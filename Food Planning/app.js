// --- Constants & Database ---
const CATEGORIES = {
    "Produce": ["apple", "banana", "spinach", "kale", "broccoli", "carrot", "tomato", "onion", "garlic", "potato", "lettuce", "berry", "fruit", "veg", "salad", "cucumber", "pepper", "lemon", "lime", "cilantro", "ginger", "herb"],
    "Dairy": ["milk", "cheese", "butter", "yogurt", "cream", "egg", "sour cream", "parmesan", "feta"],
    "Meat": ["chicken", "beef", "pork", "sausage", "bacon", "turkey", "fish", "salmon", "shrimp", "steak", "meat"],
    "Freezer": ["pizza", "ice cream", "frozen", "nuggets", "peas", "corn", "fries", "waffles"],
    "Pantry": ["bread", "pasta", "rice", "cereal", "flour", "sugar", "coffee", "tea", "oil", "vinegar", "spice", "salt", "pepper", "can", "soup", "bean", "snack", "chip", "cracker", "bread", "tortilla", "chili", "sauce", "taco"],
    "Household/Other": [] // Default for anything unknown
};

// --- State ---
let activeTab = 'grocery';
let savedMeals = JSON.parse(localStorage.getItem('foodie_meals')) || [];
let activeSpecialHauls = JSON.parse(localStorage.getItem('foodie_special_hauls')) || []; // { id, name, ingredients }
let customTheme = JSON.parse(localStorage.getItem('foodie_custom_theme')) || null;
let restaurants = JSON.parse(localStorage.getItem('foodie_restaurants')) || [];
let currentModalMealIndex = null;

// Data Migration: handle old string array format
if (savedMeals.length > 0 && typeof savedMeals[0] === 'string') {
    savedMeals = savedMeals.map(name => ({ name, ingredients: "" }));
}

// --- Dom Elements ---
const themeFab = document.getElementById('theme-fab');
const themeMenu = document.getElementById('theme-menu');
const themeBtns = document.querySelectorAll('#theme-menu .theme-btn');
const tabContainer = document.getElementById('app-tabs');
const views = document.querySelectorAll('.view');
const processBtn = document.getElementById('process-btn');
const listInput = document.getElementById('list-input');
const mainCategoryGrid = document.getElementById('category-grid');
const mealInput = document.getElementById('meal-input');
const saveMealBtn = document.getElementById('save-meal-btn');
const mealListList = document.getElementById('meal-list');

// Modal Elements
const mealModal = document.getElementById('meal-modal');
const modalMealName = document.getElementById('modal-meal-name');
const mealIngredientsInput = document.getElementById('meal-ingredients-input');
const closeModalBtn = document.getElementById('close-modal');
const saveIngredientsBtn = document.getElementById('save-ingredients-btn');
const makeListBtn = document.getElementById('make-list-btn');
const addToHaulBtn = document.getElementById('add-to-haul-btn');

// Custom Theme Modal
const customThemeModal = document.getElementById('custom-theme-modal');
const openCustomBtn = document.getElementById('open-custom-theme-btn');
const closeCustomModalBtn = document.getElementById('close-custom-modal');
const saveCustomBtn = document.getElementById('save-custom-theme-btn');
const resetCustomBtn = document.getElementById('reset-custom-theme-btn');
const colorBg = document.getElementById('color-bg');
const colorPrimary = document.getElementById('color-primary');
// colorText is removed

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    initThemes();
    renderTabs();
    renderMeals();
    renderRestaurants();

    // Initial grocery haul process if content exists
    if (listInput.value.trim()) processListText(listInput.value, mainCategoryGrid);
});

// --- Theme Switching ---
function initThemes() {
    // Load custom theme if exists
    if (customTheme) {
        applyCustomTheme(customTheme);
        document.body.setAttribute('data-theme', 'custom');
    }

    themeFab.onclick = (e) => {
        e.stopPropagation();
        themeMenu.classList.toggle('hidden');
    };

    themeBtns.forEach(btn => {
        btn.onclick = () => {
            const theme = btn.dataset.theme;
            document.body.setAttribute('data-theme', theme === 'default' ? '' : theme);
            themeBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            themeMenu.classList.add('hidden'); // Close after pick

            // If picked a standard theme, unset custom styling
            if (theme !== 'custom') {
                const root = document.documentElement;
                ['--bg-color', '--primary', '--text-main', '--card-bg', '--border', '--text-muted'].forEach(prop => {
                    root.style.removeProperty(prop);
                });
            }
        };
    });

    // Color Mixer UI logic
    openCustomBtn.onclick = () => {
        customThemeModal.classList.remove('hidden');
        themeMenu.classList.add('hidden');

        if (customTheme) {
            colorBg.value = customTheme.bg;
            colorPrimary.value = customTheme.primary;
        }
    };

    closeCustomModalBtn.onclick = () => customThemeModal.classList.add('hidden');

    [colorBg, colorPrimary].forEach(input => {
        input.oninput = () => {
            const mix = {
                bg: colorBg.value,
                primary: colorPrimary.value,
                text: getContrastYIQ(colorBg.value)
            };
            applyCustomTheme(mix);
            document.body.setAttribute('data-theme', 'custom');
        };
    });

    saveCustomBtn.onclick = () => {
        customTheme = {
            bg: colorBg.value,
            primary: colorPrimary.value,
            text: getContrastYIQ(colorBg.value)
        };
        localStorage.setItem('foodie_custom_theme', JSON.stringify(customTheme));
        customThemeModal.classList.add('hidden');
    };

    resetCustomBtn.onclick = () => {
        customTheme = null;
        localStorage.removeItem('foodie_custom_theme');
        document.body.setAttribute('data-theme', '');
        const root = document.documentElement;
        ['--bg-color', '--primary', '--text-main', '--card-bg', '--border', '--text-muted'].forEach(prop => {
            root.style.removeProperty(prop);
        });
        customThemeModal.classList.add('hidden');
    };

    // Close on outside click
    window.addEventListener('click', (e) => {
        if (!themeMenu.contains(e.target) && e.target !== themeFab) {
            themeMenu.classList.add('hidden');
        }
        if (e.target === customThemeModal) {
            customThemeModal.classList.add('hidden');
        }
    });
}

function applyCustomTheme(config) {
    const root = document.documentElement;
    root.style.setProperty('--bg-color', config.bg);
    root.style.setProperty('--primary', config.primary);
    root.style.setProperty('--text-main', config.text);

    // Auto-calculate card background based on text contrast
    const isDark = config.text === '#ffffff';
    root.style.setProperty('--card-bg', isDark ? '#1a1a1a' : '#ffffff');
    root.style.setProperty('--border', config.primary);
    root.style.setProperty('--text-muted', config.text + '99');
}

function getContrastYIQ(hexcolor) {
    hexcolor = hexcolor.replace("#", "");
    const r = parseInt(hexcolor.substr(0, 2), 16);
    const g = parseInt(hexcolor.substr(2, 2), 16);
    const b = parseInt(hexcolor.substr(4, 2), 16);
    const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
    return (yiq >= 128) ? '#111111' : '#ffffff';
}

// --- Dynamic Tab Management ---
function renderTabs() {
    // Keep fixed tabs
    const fixedTabs = `
        <button class="tab-btn ${activeTab === 'grocery' ? 'active' : ''}" onclick="switchTab('grocery')">Grocery Haul</button>
        <button class="tab-btn ${activeTab === 'meals' ? 'active' : ''}" onclick="switchTab('meals')">Meal Ideas</button>
        <button class="tab-btn ${activeTab === 'restaurants' ? 'active' : ''}" onclick="switchTab('restaurants')">Restaurants</button>
    `;

    // Add dynamic special haul tabs
    const specialTabs = activeSpecialHauls.map(haul => `
        <button class="tab-btn ${activeTab === 'haul-' + haul.id ? 'active' : ''}" onclick="switchTab('haul-${haul.id}')">
            ${haul.name}
            <span class="close-tab" onclick="event.stopPropagation(); removeSpecialHaul('${haul.id}')">&times;</span>
        </button>
    `).join('');

    tabContainer.innerHTML = fixedTabs + specialTabs;
}

function switchTab(tabId) {
    activeTab = tabId;
    renderTabs();

    // Hide all views first
    const allViews = document.querySelectorAll('.view, .dynamic-view');
    allViews.forEach(v => v.classList.add('hidden'));

    if (tabId === 'grocery') {
        document.getElementById('grocery-view').classList.remove('hidden');
    } else if (tabId === 'meals') {
        document.getElementById('meals-view').classList.remove('hidden');
    } else if (tabId === 'restaurants') {
        document.getElementById('restaurants-view').classList.remove('hidden');
    } else if (tabId.startsWith('haul-')) {
        const haulId = tabId.replace('haul-', '');
        renderSpecialHaulView(haulId);
    }
}

function renderSpecialHaulView(haulId) {
    const haul = activeSpecialHauls.find(h => h.id === haulId);
    if (!haul) return;

    // Check if view already exists
    let view = document.getElementById(`view-${haulId}`);
    if (!view) {
        view = document.createElement('section');
        view.id = `view-${haulId}`;
        view.className = 'view dynamic-view';
        document.querySelector('.container').appendChild(view);
    }
    view.classList.remove('hidden');

    view.innerHTML = `
        <header style="margin-bottom: 2rem;">
            <h2>${haul.name} List</h2>
        </header>
        <div id="grid-${haulId}" class="category-grid"></div>
    `;

    const grid = document.getElementById(`grid-${haulId}`);
    processListText(haul.ingredients, grid);
}

window.removeSpecialHaul = (haulId) => {
    activeSpecialHauls = activeSpecialHauls.filter(h => h.id !== haulId);
    saveSpecialHauls();

    // Cleanup view
    const view = document.getElementById(`view-${haulId}`);
    if (view) view.remove();

    if (activeTab === 'haul-' + haulId) {
        activeTab = 'grocery';
    }
    renderTabs();
    switchTab(activeTab);
};

function saveSpecialHauls() {
    localStorage.setItem('foodie_special_hauls', JSON.stringify(activeSpecialHauls));
}

// --- Category Logic ---
function processListText(text, targetGrid) {
    const items = text.split(/[,;\n]+/).map(i => i.trim()).filter(i => i.length > 0);
    const organized = {};
    Object.keys(CATEGORIES).forEach(cat => organized[cat] = []);

    items.forEach(item => {
        let found = false;
        const lowerItem = item.toLowerCase();

        for (const [category, keywords] of Object.entries(CATEGORIES)) {
            if (keywords.some(kw => lowerItem.includes(kw))) {
                organized[category].push(item);
                found = true;
                break;
            }
        }

        if (!found) {
            organized["Household/Other"].push(item);
        }
    });

    renderGrid(organized, targetGrid);
}

function renderGrid(organized, targetGrid) {
    targetGrid.innerHTML = '';
    for (const [category, items] of Object.entries(organized)) {
        if (items.length === 0) continue;
        const catCard = document.createElement('div');
        catCard.className = 'category-card';
        catCard.innerHTML = `
            <div class="category-title">${category}</div>
            <div class="items-container">
                ${items.map(item => `
                    <div class="checklist-item" onclick="toggleItem(this)">
                        <div class="checkbox"></div>
                        <span class="item-name">${item}</span>
                    </div>
                `).join('')}
            </div>
        `;
        targetGrid.appendChild(catCard);
    }
}

window.toggleItem = (el) => {
    el.classList.toggle('checked');
};

processBtn.onclick = () => {
    processListText(listInput.value.trim(), mainCategoryGrid);
};

// --- Meal Planning ---
saveMealBtn.onclick = () => {
    const mealName = mealInput.value.trim();
    if (!mealName) return;
    savedMeals.push({ name: mealName, ingredients: "" });
    saveToStorage();
    mealInput.value = '';
    renderMeals();
};

function renderMeals() {
    mealListList.innerHTML = '';
    savedMeals.forEach((meal, index) => {
        const item = document.createElement('div');
        item.className = 'meal-item';
        item.style.cursor = 'pointer';
        item.onclick = (e) => {
            if (e.target.closest('.meal-actions')) return;
            openMealEditor(index);
        };
        item.innerHTML = `
            <span>${meal.name}</span>
            <div class="meal-actions">
                <button class="action-btn" onclick="event.stopPropagation(); deleteMeal(${index})" title="Delete">Delete</button>
            </div>
        `;
        mealListList.appendChild(item);
    });
}

function saveToStorage() {
    localStorage.setItem('foodie_meals', JSON.stringify(savedMeals));
}

window.deleteMeal = (index) => {
    savedMeals.splice(index, 1);
    saveToStorage();
    renderMeals();
};

// --- Modal Interaction ---
window.openMealEditor = (index) => {
    currentModalMealIndex = index;
    const meal = savedMeals[index];
    modalMealName.innerText = meal.name;
    mealIngredientsInput.value = meal.ingredients;
    mealModal.classList.remove('hidden');
};

closeModalBtn.onclick = () => mealModal.classList.add('hidden');

saveIngredientsBtn.onclick = () => {
    if (currentModalMealIndex === null) return;
    savedMeals[currentModalMealIndex].ingredients = mealIngredientsInput.value;
    saveToStorage();
    mealModal.classList.add('hidden');
};

makeListBtn.onclick = () => {
    if (currentModalMealIndex === null) return;
    const meal = savedMeals[currentModalMealIndex];
    if (!meal.ingredients.trim()) return;

    const haulId = Date.now().toString();
    activeSpecialHauls.push({
        id: haulId,
        name: meal.name,
        ingredients: meal.ingredients
    });
    saveSpecialHauls();
    mealModal.classList.add('hidden');
    switchTab('haul-' + haulId);
};

addToHaulBtn.onclick = () => {
    if (currentModalMealIndex === null) return;
    const meal = savedMeals[currentModalMealIndex];
    if (!meal.ingredients.trim()) return;

    const currentVal = listInput.value.trim();
    listInput.value = currentVal ? `${currentVal}\n${meal.ingredients}` : meal.ingredients;
    processListText(listInput.value, mainCategoryGrid);

    mealModal.classList.add('hidden');
    switchTab('grocery');
    mainCategoryGrid.scrollIntoView({ behavior: 'smooth' });
};

// --- Restaurant Wishlist ---
const addRestaurantBtn = document.getElementById('add-restaurant-btn');
const restaurantNameInput = document.getElementById('restaurant-name-input');
const restaurantDishInput = document.getElementById('restaurant-dish-input');
const restaurantListContainer = document.getElementById('restaurant-list');

if (addRestaurantBtn) {
    addRestaurantBtn.onclick = () => {
        const name = restaurantNameInput.value.trim();
        const dish = restaurantDishInput.value.trim();
        if (!name || !dish) return;

        let res = restaurants.find(r => r.name.toLowerCase() === name.toLowerCase());
        if (res) {
            res.dishes.push(dish);
        } else {
            restaurants.push({ name, dishes: [dish] });
        }

        saveRestaurants();
        restaurantNameInput.value = '';
        restaurantDishInput.value = '';
        renderRestaurants();
    };
}

function renderRestaurants() {
    if (!restaurantListContainer) return;
    restaurantListContainer.innerHTML = '';

    restaurants.forEach((res, resIndex) => {
        res.dishes.forEach((dish, dishIndex) => {
            const item = document.createElement('div');
            item.className = 'meal-item';
            item.innerHTML = `
                <span><strong>${res.name}</strong>: ${dish}</span>
                <div class="meal-actions">
                    <button class="action-btn" onclick="event.stopPropagation(); deleteRestaurantDish(${resIndex}, ${dishIndex})" title="Delete">Delete</button>
                </div>
            `;
            restaurantListContainer.appendChild(item);
        });
    });
}

window.deleteRestaurantDish = (resIndex, dishIndex) => {
    restaurants[resIndex].dishes.splice(dishIndex, 1);
    if (restaurants[resIndex].dishes.length === 0) {
        restaurants.splice(resIndex, 1);
    }
    saveRestaurants();
    renderRestaurants();
};

function saveRestaurants() {
    localStorage.setItem('foodie_restaurants', JSON.stringify(restaurants));
}

// Close modal on outside click
window.onclick = (e) => {
    if (e.target === mealModal) {
        mealModal.classList.add('hidden');
    }
};
