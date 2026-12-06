/**
 * Cars World — Application Logic
 * Handles data loading, rendering, filtering, search, modal, compare, and carousel
 */

(function() {
  'use strict';

  // ==========================================================================
  // State
  // ==========================================================================
  const state = {
    cars: [],
    categories: [],
    countries: [],
    filteredCars: [],
    activeCategoryFilter: 'All',
    activeCountryFilter: 'All',
    searchQuery: '',
    currentFactIndex: 0,
    compareSelection: [null, null],
  };

  // ==========================================================================
  // DOM Elements
  // ==========================================================================
  const els = {
    featuredGrid: document.getElementById('featured-grid'),
    carsGrid: document.getElementById('cars-grid'),
    noResults: document.getElementById('no-results'),
    categoryGrid: document.getElementById('category-grid'),
    factsCarousel: document.getElementById('facts-carousel'),
    carouselDots: document.getElementById('carousel-dots'),
    prevFact: document.getElementById('prev-fact'),
    nextFact: document.getElementById('next-fact'),
    searchInput: document.getElementById('search-input'),
    clearFilters: document.getElementById('clear-filters'),
    filterChips: document.querySelectorAll('.filter-chip'),
    categoryChips: null, // populated after render
    countryChips: null,
    compare1: document.getElementById('compare-1'),
    compare2: document.getElementById('compare-2'),
    compareWrapper: document.getElementById('compare-table-wrapper'),
    compareTable: document.getElementById('compare-table'),
    compareTbody: document.getElementById('compare-tbody'),
    compare1Name: document.getElementById('compare-1-name'),
    compare2Name: document.getElementById('compare-2-name'),
    modal: document.getElementById('car-modal'),
    modalBody: document.getElementById('modal-body'),
    modalClose: document.getElementById('modal-close'),
    navToggle: document.querySelector('.nav-toggle'),
    navMenu: document.getElementById('nav-menu'),
    statNumbers: document.querySelectorAll('.stat-number[data-count]'),
  };

  // ==========================================================================
  // Utility Functions
  // ==========================================================================
  const formatNumber = (num) => {
    if (num >= 1e6) return (num / 1e6).toFixed(1).replace('.0', '') + 'M';
    if (num >= 1e3) return (num / 1e3).toFixed(1).replace('.0', '') + 'K';
    return num.toLocaleString();
  };

  const animateNumber = (el, target) => {
    const duration = 1500;
    const start = 0;
    const startTime = performance.now();

    const step = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.floor(start + (target - start) * eased);
      el.textContent = formatNumber(current);
      if (progress < 1) requestAnimationFrame(step);
    };

    requestAnimationFrame(step);
  };

  const debounce = (fn, delay) => {
    let timeoutId;
    return (...args) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => fn.apply(null, args), delay);
    };
  };

  const createElement = (html) => {
    const template = document.createElement('template');
    template.innerHTML = html.trim();
    return template.content.firstElementChild;
  };

  // ==========================================================================
  // Data Loading
  // ==========================================================================
  async function loadData() {
    try {
      const response = await fetch('data/cars.json');
      if (!response.ok) throw new Error('Failed to load car data');
      const data = await response.json();
      state.cars = data.cars;
      state.categories = data.categories;
      state.countries = data.countries;
      state.filteredCars = [...state.cars];
      initializeApp();
    } catch (error) {
      console.error('Error loading data:', error);
      els.carsGrid.innerHTML = '<p class="no-results" style="grid-column: 1/-1; text-align: center; padding: var(--space-8);">Failed to load car data. Please check data/cars.json exists.</p>';
    }
  }

  // ==========================================================================
  // Initialization
  // ==========================================================================
  function initializeApp() {
    animateStats();
    renderFeatured();
    renderCarsGrid();
    renderCategories();
    renderFilterChips();
    renderCompareSelects();
    renderFactsCarousel();
    bindEvents();
    observeStats();
  }

  // ==========================================================================
  // Stats Animation
  // ==========================================================================
  function animateStats() {
    els.statNumbers.forEach(el => {
      const target = parseInt(el.dataset.count, 10);
      animateNumber(el, target);
    });
  }

  function observeStats() {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const target = parseInt(entry.target.dataset.count, 10);
          animateNumber(entry.target, target);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });

    els.statNumbers.forEach(el => observer.observe(el));
  }

  // ==========================================================================
  // Rendering — Featured Cars (first 4)
  // ==========================================================================
  function renderFeatured() {
    const featured = state.cars.slice(0, 4);
    els.featuredGrid.innerHTML = featured.map(car => createFeaturedCard(car)).join('');
    // Add click handlers
    els.featuredGrid.querySelectorAll('.featured-card').forEach(card => {
      card.addEventListener('click', () => openModal(card.dataset.carId));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openModal(card.dataset.carId);
        }
      });
    });
  }

  function createFeaturedCard(car) {
    return `
      <article class="featured-card" data-car-id="${car.id}" tabindex="0" role="button" aria-label="View ${car.name} details">
        <div class="featured-card-image">
          <img src="${car.image}" alt="${car.name}" loading="lazy" width="400" height="300" onerror="this.onerror=null; this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 400 300%22%3E%3Crect fill=%22%23EDEAE3%22 width=%22400%22 height=%22300%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 fill=%22%23A8ADB5%22 font-family=%22system-ui%22 font-size=%2216%22%3EImage unavailable%3C/text%3E%3C/svg%3E'">
        </div>
        <div class="featured-card-content">
          <span class="featured-card-year">${car.year}</span>
          <h3 class="featured-card-name">${car.name}</h3>
          <span class="featured-card-category">${car.category}</span>
        </div>
      </article>
    `;
  }

  // ==========================================================================
  // Rendering — All Cars Grid
  // ==========================================================================
  function renderCarsGrid() {
    if (state.filteredCars.length === 0) {
      els.carsGrid.innerHTML = '';
      els.noResults.hidden = false;
      return;
    }

    els.noResults.hidden = true;
    els.carsGrid.innerHTML = state.filteredCars.map(car => createCarCard(car)).join('');

    // Add click handlers
    els.carsGrid.querySelectorAll('.car-card').forEach(card => {
      card.addEventListener('click', () => openModal(card.dataset.carId));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openModal(card.dataset.carId);
        }
      });
    });
  }

  function createCarCard(car) {
    const fact = car.funFacts[0] || 'An automotive legend.';
    return `
      <article class="car-card" data-car-id="${car.id}" tabindex="0" role="button" aria-label="View ${car.name} details">
        <div class="car-card-image">
          <img src="${car.image}" alt="${car.name}" loading="lazy" width="448" height="280" onerror="this.onerror=null; this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 448 280%22%3E%3Crect fill=%22%23EDEAE3%22 width=%22448%22 height=%22280%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 fill=%22%23A8ADB5%22 font-family=%22system-ui%22 font-size=%2216%22%3EImage unavailable%3C/text%3E%3C/svg%3E'">
        </div>
        <div class="car-card-content">
          <div class="car-card-header">
            <span class="car-card-year">${car.year}</span>
            <span class="car-card-type">${car.type}</span>
          </div>
          <h3 class="car-card-name">${car.name}</h3>
          <div class="car-card-meta">
            <span class="car-card-spec"><strong>${car.horsepower}</strong> HP</span>
            <span class="car-card-spec"><strong>${car.topSpeed}</strong></span>
            <span class="car-card-spec"><strong>${formatNumber(car.production)}</strong> built</span>
          </div>
          <p class="car-card-fact">${fact}</p>
        </div>
      </article>
    `;
  }

  // ==========================================================================
  // Rendering — Categories
  // ==========================================================================
  function renderCategories() {
    const categoryCounts = {};
    state.cars.forEach(car => {
      categoryCounts[car.category] = (categoryCounts[car.category] || 0) + 1;
    });

    const categoryIcons = {
      'First Mass-Produced Car': '🏭',
      "People's Car": '👥',
      'Iconic Small Car': '📦',
      'Rear-Engine Icon': '⚙️',
      'Pony Car Pioneer': '🐎',
      "World's Best-Selling Car": '🌍',
      'Wedge-Shaped Legend': '🔺',
      'Reliability Benchmark': '✅',
      "Enzo's Last Masterpiece": '🏁',
      'Greatest Road Car Ever': '👑',
      'First Mass-Produced Hybrid': '🔋',
      '1000 HP Land Rocket': '🚀',
      'EV Game Changer': '⚡',
      'Fastest Production Car': '🏎️',
    };

    els.categoryGrid.innerHTML = state.categories
      .filter(c => c !== 'All')
      .map(category => {
        const count = categoryCounts[category] || 0;
        const icon = categoryIcons[category] || '🚗';
        return `
          <article class="category-card" data-category="${category}" tabindex="0" role="button" aria-label="Filter by ${category} (${count} cars)">
            <span class="category-card-icon" aria-hidden="true">${icon}</span>
            <h4 class="category-card-name">${category}</h4>
            <span class="category-card-count">${count} car${count !== 1 ? 's' : ''}</span>
          </article>
        `;
      }).join('');

    // Add click handlers for category filtering
    els.categoryGrid.querySelectorAll('.category-card').forEach(card => {
      card.addEventListener('click', () => {
        setCategoryFilter(card.dataset.category);
        document.getElementById('all-cars').scrollIntoView({ behavior: 'smooth' });
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setCategoryFilter(card.dataset.category);
          document.getElementById('all-cars').scrollIntoView({ behavior: 'smooth' });
        }
      });
    });
  }

  // ==========================================================================
  // Rendering — Filter Chips
  // ==========================================================================
  function renderFilterChips() {
    // Category chips
    const categoryChipContainer = document.querySelector('.filter-chips[data-filter="category"]');
    if (categoryChipContainer) {
      categoryChipContainer.innerHTML = state.categories.map(cat => `
        <button class="filter-chip ${cat === 'All' ? 'active' : ''}" data-filter="category" data-value="${cat}" aria-pressed="${cat === 'All'}">${cat}</button>
      `).join('');
    }

    // Country chips
    const countryChipContainer = document.querySelector('.filter-chips[data-filter="country"]');
    if (countryChipContainer) {
      countryChipContainer.innerHTML = state.countries.map(country => `
        <button class="filter-chip ${country === 'All' ? 'active' : ''}" data-filter="country" data-value="${country}" aria-pressed="${country === 'All'}">${country}</button>
      `).join('');
    }

    // Re-bind chip events
    bindChipEvents();
  }

  function bindChipEvents() {
    document.querySelectorAll('.filter-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const filterType = chip.dataset.filter;
        const value = chip.dataset.value;

        if (filterType === 'category') {
          setCategoryFilter(value);
        } else if (filterType === 'country') {
          setCountryFilter(value);
        }
      });
    });
  }

  // ==========================================================================
  // Filtering Logic
  // ==========================================================================
  function setCategoryFilter(value) {
    state.activeCategoryFilter = value;
    updateChipActiveState('category', value);
    applyFilters();
  }

  function setCountryFilter(value) {
    state.activeCountryFilter = value;
    updateChipActiveState('country', value);
    applyFilters();
  }

  function updateChipActiveState(filterType, activeValue) {
    document.querySelectorAll(`.filter-chip[data-filter="${filterType}"]`).forEach(chip => {
      const isActive = chip.dataset.value === activeValue;
      chip.classList.toggle('active', isActive);
      chip.setAttribute('aria-pressed', isActive);
    });
  }

  function applyFilters() {
    let filtered = [...state.cars];

    // Category filter
    if (state.activeCategoryFilter !== 'All') {
      filtered = filtered.filter(car => car.category === state.activeCategoryFilter);
    }

    // Country filter
    if (state.activeCountryFilter !== 'All') {
      filtered = filtered.filter(car => car.country === state.activeCountryFilter);
    }

    // Search filter
    if (state.searchQuery) {
      const query = state.searchQuery.toLowerCase();
      filtered = filtered.filter(car =>
        car.name.toLowerCase().includes(query) ||
        car.manufacturer.toLowerCase().includes(query) ||
        car.category.toLowerCase().includes(query) ||
        car.funFacts.some(fact => fact.toLowerCase().includes(query))
      );
    }

    state.filteredCars = filtered;
    renderCarsGrid();
    updateClearFiltersVisibility();
  }

  function updateClearFiltersVisibility() {
    const hasActiveFilters = state.activeCategoryFilter !== 'All' ||
                             state.activeCountryFilter !== 'All' ||
                             state.searchQuery !== '';
    els.clearFilters.hidden = !hasActiveFilters;
  }

  // ==========================================================================
  // Search
  // ==========================================================================
  const debouncedSearch = debounce((query) => {
    state.searchQuery = query.trim().toLowerCase();
    applyFilters();
  }, 200);

  // ==========================================================================
  // Compare Selects
  // ==========================================================================
  function renderCompareSelects() {
    const options = state.cars.map(car =>
      `<option value="${car.id}">${car.year} ${car.name}</option>`
    ).join('');

    els.compare1.innerHTML = '<option value="">Select a car…</option>' + options;
    els.compare2.innerHTML = '<option value="">Select a car…</option>' + options;
  }

  function handleCompareChange() {
    const id1 = els.compare1.value;
    const id2 = els.compare2.value;

    state.compareSelection[0] = id1 ? state.cars.find(c => c.id === id1) : null;
    state.compareSelection[1] = id2 ? state.cars.find(c => c.id === id2) : null;

    if (id1 && id2 && id1 !== id2) {
      renderCompareTable();
      els.compareWrapper.hidden = false;
    } else {
      els.compareWrapper.hidden = true;
    }
  }

  function renderCompareTable() {
    const [car1, car2] = state.compareSelection;
    if (!car1 || !car2) return;

    els.compare1Name.textContent = `${car1.year} ${car1.name}`;
    els.compare2Name.textContent = `${car2.year} ${car2.name}`;

    const specs = [
      { label: 'Manufacturer', key: 'manufacturer', type: 'text' },
      { label: 'Country', key: 'country', type: 'text' },
      { label: 'Category', key: 'category', type: 'text' },
      { label: 'Type', key: 'type', type: 'text' },
      { label: 'Engine', key: 'engine', type: 'text' },
      { label: 'Horsepower', key: 'horsepower', type: 'number', unit: ' HP' },
      { label: 'Top Speed', key: 'topSpeed', type: 'text' },
      { label: 'Production', key: 'production', type: 'number', format: formatNumber },
      { label: 'Year', key: 'year', type: 'number' },
    ];

    els.compareTbody.innerHTML = specs.map(spec => {
      let val1 = car1[spec.key];
      let val2 = car2[spec.key];

      if (spec.type === 'number') {
        const num1 = typeof val1 === 'number' ? val1 : parseInt(val1, 10) || 0;
        const num2 = typeof val2 === 'number' ? val2 : parseInt(val2, 10) || 0;
        const winner1 = num1 > num2 ? 'winner' : '';
        const winner2 = num2 > num1 ? 'winner' : '';
        val1 = spec.format ? spec.format(num1) : (num1 + (spec.unit || ''));
        val2 = spec.format ? spec.format(num2) : (num2 + (spec.unit || ''));
        return `<tr><th scope="row">${spec.label}</th><td class="${winner1}">${val1}</td><td class="${winner2}">${val2}</td></tr>`;
      }

      return `<tr><th scope="row">${spec.label}</th><td>${val1}</td><td>${val2}</td></tr>`;
    }).join('');
  }

  // ==========================================================================
  // Facts Carousel
  // ==========================================================================
  function renderFactsCarousel() {
    // Collect all unique facts from all cars
    const allFacts = [];
    state.cars.forEach(car => {
      car.funFacts.forEach((fact, i) => {
        allFacts.push({
          text: fact,
          car: car.name,
          year: car.year,
        });
      });
    });

    // Shuffle and take a subset
    const shuffled = allFacts.sort(() => Math.random() - 0.5).slice(0, 8);
    state.facts = shuffled;

    els.factsCarousel.innerHTML = shuffled.map((fact, i) => `
      <div class="fact-slide ${i === 0 ? 'active' : ''}" data-index="${i}" role="group" aria-rosette="slide" aria-label="Fact ${i + 1} of ${shuffled.length}">
        <div class="fact-number">Fact ${i + 1}</div>
        <p class="fact-text">"${fact.text}"</p>
        <p class="fact-source">— ${fact.year} ${fact.car}</p>
      </div>
    `).join('');

    els.carouselDots.innerHTML = shuffled.map((_, i) => `
      <button class="carousel-dot ${i === 0 ? 'active' : ''}" data-index="${i}" aria-label="Go to fact ${i + 1}"></button>
    `).join('');

    bindCarouselEvents();
  }

  function bindCarouselEvents() {
    const slides = els.factsCarousel.querySelectorAll('.fact-slide');
    const dots = els.carouselDots.querySelectorAll('.carousel-dot');
    const total = slides.length;

    const goToSlide = (index) => {
      state.currentFactIndex = (index + total) % total;
      slides.forEach((slide, i) => {
        slide.classList.toggle('active', i === state.currentFactIndex);
      });
      dots.forEach((dot, i) => {
        dot.classList.toggle('active', i === state.currentFactIndex);
      });
    };

    els.prevFact.addEventListener('click', () => goToSlide(state.currentFactIndex - 1));
    els.nextFact.addEventListener('click', () => goToSlide(state.currentFactIndex + 1));

    dots.forEach(dot => {
      dot.addEventListener('click', () => goToSlide(parseInt(dot.dataset.index, 10)));
    });

    // Keyboard navigation
    els.factsCarousel.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') goToSlide(state.currentFactIndex - 1);
      if (e.key === 'ArrowRight') goToSlide(state.currentFactIndex + 1);
    });

    // Auto-advance
    let autoAdvance = setInterval(() => goToSlide(state.currentFactIndex + 1), 6000);

    els.factsCarousel.addEventListener('mouseenter', () => clearInterval(autoAdvance));
    els.factsCarousel.addEventListener('mouseleave', () => {
      autoAdvance = setInterval(() => goToSlide(state.currentFactIndex + 1), 6000);
    });
  }

  // ==========================================================================
  // Modal
  // ==========================================================================
  function openModal(carId) {
    const car = state.cars.find(c => c.id === carId);
    if (!car) return;

    els.modalBody.innerHTML = createModalContent(car);
    els.modal.hidden = false;
    document.body.style.overflow = 'hidden';

    // Focus management
    const closeBtn = els.modal.querySelector('.modal-close');
    closeBtn.focus();

    // Trap focus
    trapFocus(els.modal);
  }

  function closeModal() {
    els.modal.hidden = true;
    document.body.style.overflow = '';
    els.modalBody.innerHTML = '';
  }

  function createModalContent(car) {
    return `
      <div class="modal-gallery">
        <img src="${car.image}" alt="${car.name}" width="1200" height="675" onerror="this.onerror=null; this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 1200 675%22%3E%3Crect fill=%22%23EDEAE3%22 width=%221200%22 height=%22675%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 fill=%22%23A8ADB5%22 font-family=%22system-ui%22 font-size=%2224%22%3EImage unavailable%3C/text%3E%3C/svg%3E'">
      </div>
      <div class="modal-header">
        <div class="modal-badge-row">
          <span class="modal-badge primary">${car.year}</span>
          <span class="modal-badge">${car.type}</span>
          <span class="modal-badge">${car.country}</span>
        </div>
        <h2 class="modal-title">${car.name}</h2>
        <p style="color: var(--muted); margin-top: var(--space-2);">${car.manufacturer} — ${car.category}</p>
      </div>

      <div class="modal-meta">
        <div class="modal-meta-item">
          <span class="modal-meta-label">Engine</span>
          <span class="modal-meta-value">${car.engine}</span>
        </div>
        <div class="modal-meta-item">
          <span class="modal-meta-label">Horsepower</span>
          <span class="modal-meta-value">${car.horsepower} HP</span>
        </div>
        <div class="modal-meta-item">
          <span class="modal-meta-label">Top Speed</span>
          <span class="modal-meta-value">${car.topSpeed}</span>
        </div>
        <div class="modal-meta-item">
          <span class="modal-meta-label">Production</span>
          <span class="modal-meta-value">${formatNumber(car.production)}</span>
        </div>
      </div>

      <section class="modal-section">
        <h3 class="modal-section-title">Key Specifications</h3>
        <div class="modal-specs">
          <div class="modal-spec">
            <span class="modal-spec-label">Engine</span>
            <span class="modal-spec-value">${car.engine}</span>
          </div>
          <div class="modal-spec">
            <span class="modal-spec-label">Horsepower</span>
            <span class="modal-spec-value">${car.horsepower} HP</span>
          </div>
          <div class="modal-spec">
            <span class="modal-spec-label">Top Speed</span>
            <span class="modal-spec-value">${car.topSpeed}</span>
          </div>
          <div class="modal-spec">
            <span class="modal-spec-label">Production</span>
            <span class="modal-spec-value">${formatNumber(car.production)}</span>
          </div>
          <div class="modal-spec">
            <span class="modal-spec-label">Year</span>
            <span class="modal-spec-value">${car.year}</span>
          </div>
          <div class="modal-spec">
            <span class="modal-spec-label">Category</span>
            <span class="modal-spec-value">${car.category}</span>
          </div>
        </div>
      </section>

      <section class="modal-section">
        <h3 class="modal-section-title">Amazing Facts</h3>
        <div class="modal-facts">
          ${car.funFacts.map(fact => `
            <div class="modal-fact">
              <span class="modal-fact-bullet" aria-hidden="true"></span>
              <span>${fact}</span>
            </div>
          `).join('')}
        </div>
      </section>
    `;
  }

  // Focus trap for modal
  function trapFocus(element) {
    const focusableElements = element.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    function handleTab(e) {
      if (e.key !== 'Tab') return;

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement.focus();
        }
      } else {
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement.focus();
        }
      }
    }

    element.addEventListener('keydown', handleTab);
    element._focusTrapHandler = handleTab;
  }

  function releaseFocusTrap(element) {
    if (element._focusTrapHandler) {
      element.removeEventListener('keydown', element._focusTrapHandler);
      delete element._focusTrapHandler;
    }
  }

  // ==========================================================================
  // Event Binding
  // ==========================================================================
  function bindEvents() {
    // Search
    els.searchInput.addEventListener('input', (e) => {
      debouncedSearch(e.target.value);
    });

    // Clear filters
    els.clearFilters.addEventListener('click', () => {
      state.searchQuery = '';
      state.activeCategoryFilter = 'All';
      state.activeCountryFilter = 'All';
      els.searchInput.value = '';
      updateChipActiveState('category', 'All');
      updateChipActiveState('country', 'All');
      applyFilters();
    });

    // Compare selects
    els.compare1.addEventListener('change', handleCompareChange);
    els.compare2.addEventListener('change', handleCompareChange);

    // Modal
    els.modalClose.addEventListener('click', closeModal);
    els.modal.querySelector('.modal-backdrop').addEventListener('click', closeModal);

    // Close modal on Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !els.modal.hidden) {
        closeModal();
      }
    });

    // Navigation toggle
    els.navToggle.addEventListener('click', () => {
      const expanded = els.navToggle.getAttribute('aria-expanded') === 'true';
      els.navToggle.setAttribute('aria-expanded', !expanded);
      els.navMenu.hidden = expanded;
    });

    // Close nav on link click (mobile)
    els.navMenu.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', () => {
        if (window.innerWidth < 768) {
          els.navToggle.setAttribute('aria-expanded', 'false');
          els.navMenu.hidden = true;
        }
      });
    });

    // Smooth scroll for anchor links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function(e) {
        const targetId = this.getAttribute('href');
        if (targetId === '#') return;
        const target = document.querySelector(targetId);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });
  }

  // ==========================================================================
  // Initialize
  // ==========================================================================
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadData);
  } else {
    loadData();
  }
})();