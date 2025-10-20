/**
 * Production-Ready QR Code Generator
 * Complete implementation with working QRCode.js integration
 * Features: Real QR generation, IndexedDB storage, offline support, all QR types
 */

class ProductionQRGenerator {
    constructor() {
        this.db = null;
        this.qrCodes = [];
        this.currentType = 'text';
        this.currentFilters = {
            qrTypes: ['text', 'url', 'email', 'phone'],
            errorCorrection: 'L',
            size: '400'
        };
        
        // Performance tracking
        this.performanceMetrics = {
            inputFeedback: [],
            navigation: [],
            generation: []
        };
        
        // Wait for QRCode library to load before initializing
        this.waitForQRLibrary().then(() => {
            this.init();
        });
    }

    /**
     * Wait for QRCode library to be available
     */
    async waitForQRLibrary() {
        return new Promise((resolve) => {
            const checkQRCode = () => {
                if (typeof QRCode !== 'undefined') {
                    console.log('QRCode library loaded successfully');
                    resolve();
                } else {
                    console.log('Waiting for QRCode library...');
                    setTimeout(checkQRCode, 100);
                }
            };
            checkQRCode();
        });
    }

    /**
     * Initialize the application
     */
    async init() {
        try {
            await this.initDatabase();
            await this.loadStoredQRCodes();
            this.bindEvents();
            this.restoreTheme();
            this.updateUI();
            this.registerServiceWorker();
            console.log('QR Generator initialized successfully');
        } catch (error) {
            console.error('Failed to initialize QR Generator:', error);
            this.showError('Failed to initialize application. Please refresh the page.');
        }
    }

    /**
     * Initialize IndexedDB for persistent storage
     */
    async initDatabase() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open('QRGeneratorDB', 1);
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve();
            };
            
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                
                if (!db.objectStoreNames.contains('qrcodes')) {
                    const store = db.createObjectStore('qrcodes', { keyPath: 'id' });
                    store.createIndex('type', 'type', { unique: false });
                    store.createIndex('timestamp', 'timestamp', { unique: false });
                    store.createIndex('size', 'size', { unique: false });
                }
            };
        });
    }

    /**
     * Load stored QR codes from IndexedDB
     */
    async loadStoredQRCodes() {
        if (!this.db) return;
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['qrcodes'], 'readonly');
            const store = transaction.objectStore('qrcodes');
            const request = store.getAll();
            
            request.onsuccess = () => {
                this.qrCodes = request.result.sort((a, b) => b.timestamp - a.timestamp);
                resolve();
            };
            
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Save QR code to IndexedDB
     */
    async saveQRCode(qrData) {
        if (!this.db) return;
        
        const transaction = this.db.transaction(['qrcodes'], 'readwrite');
        const store = transaction.objectStore('qrcodes');
        
        return new Promise((resolve, reject) => {
            const request = store.add(qrData);
            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Delete QR code from IndexedDB
     */
    async deleteQRCodeFromDB(id) {
        if (!this.db) return;
        
        const transaction = this.db.transaction(['qrcodes'], 'readwrite');
        const store = transaction.objectStore('qrcodes');
        
        return new Promise((resolve, reject) => {
            const request = store.delete(id);
            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Bind all event listeners
     */
    bindEvents() {
        // Theme toggle
        const themeToggle = document.querySelector('.theme-toggle');
        if (themeToggle) {
            themeToggle.addEventListener('click', () => this.toggleTheme());
        }

        // Type tabs
        document.querySelectorAll('.type-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                const type = e.currentTarget.dataset.type;
                this.switchQRType(type);
            });
        });

        // Form submissions
        const forms = ['text-form', 'url-form', 'email-form', 'phone-form'];
        forms.forEach(formId => {
            const form = document.getElementById(formId);
            if (form) {
                form.addEventListener('submit', (e) => {
                    e.preventDefault();
                    const type = formId.replace('-form', '');
                    this.handleFormSubmit(type);
                });
            }
        });

        // Real-time input feedback
        const textInput = document.getElementById('text-input');
        if (textInput) {
            textInput.addEventListener('input', (e) => this.handleInputChange(e));
        }

        // Filter changes
        this.bindFilterEvents();

        // Clear all button
        const clearAllBtn = document.getElementById('clear-all-btn');
        if (clearAllBtn) {
            clearAllBtn.addEventListener('click', () => this.clearAllQRCodes());
        }

        // Export button
        const exportBtn = document.querySelector('.export-btn');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => this.exportAllQRCodes());
        }
    }

    /**
     * Switch QR code type
     */
    switchQRType(type) {
        if (!type || this.currentType === type) return;
        
        const startTime = performance.now();
        
        // Update active tab
        document.querySelectorAll('.type-tab').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.type === type);
        });
        
        // Show/hide forms
        document.querySelectorAll('.qr-form').forEach(form => {
            const shouldShow = form.id === `${type}-form`;
            form.classList.toggle('hidden', !shouldShow);
        });
        
        this.currentType = type;
        
        // Track performance
        const endTime = performance.now();
        this.trackPerformance('navigation', endTime - startTime);
    }

    /**
     * Handle form submission for all QR types
     */
    async handleFormSubmit(type) {
        const startTime = performance.now();
        let qrData;
        
        try {
            this.showLoading(true);
            
            // Generate QR code based on type
            switch (type) {
                case 'text':
                    qrData = await this.generateTextQR();
                    break;
                case 'url':
                    qrData = await this.generateURLQR();
                    break;
                case 'email':
                    qrData = await this.generateEmailQR();
                    break;
                case 'phone':
                    qrData = await this.generatePhoneQR();
                    break;
                default:
                    throw new Error('Invalid QR type');
            }
            
            // Save to IndexedDB and memory
            await this.saveQRCode(qrData);
            this.qrCodes.unshift(qrData);
            
            // Clear form
            this.clearForm(type);
            
            // Update UI
            this.updateUI();
            this.showSuccess(`${this.getQRTypeLabel(type)} QR code generated successfully!`);
            
            // Track performance
            const endTime = performance.now();
            this.trackPerformance('generation', endTime - startTime);
            
        } catch (error) {
            console.error('QR generation failed:', error);
            this.showError(error.message || 'Failed to generate QR code. Please try again.');
        } finally {
            this.showLoading(false);
        }
    }

    /**
     * Generate text QR code
     */
    async generateTextQR() {
        const input = document.getElementById('text-input');
        const text = input?.value?.trim();
        
        if (!text) throw new Error('Please enter some text');
        if (text.length > 2000) throw new Error('Text is too long (max 2000 characters)');
        
        const qrCodeDataUrl = await this.generateRealQR(text);
        
        return {
            id: Date.now(),
            type: 'text',
            content: text,
            displayText: text,
            qrCodeDataUrl: qrCodeDataUrl,
            errorCorrection: this.currentFilters.errorCorrection,
            size: parseInt(this.currentFilters.size),
            timestamp: new Date()
        };
    }

    /**
     * Generate URL QR code
     */
    async generateURLQR() {
        const input = document.getElementById('url-input');
        let url = input?.value?.trim();
        
        if (!url) throw new Error('Please enter a URL');
        
        // Auto-add https if missing
        if (!url.match(/^https?:\/\//)) {
            url = 'https://' + url;
        }
        
        // Validate URL
        try {
            new URL(url);
        } catch {
            throw new Error('Please enter a valid URL');
        }
        
        const qrCodeDataUrl = await this.generateRealQR(url);
        
        return {
            id: Date.now(),
            type: 'url',
            content: url,
            displayText: url,
            qrCodeDataUrl: qrCodeDataUrl,
            errorCorrection: this.currentFilters.errorCorrection,
            size: parseInt(this.currentFilters.size),
            timestamp: new Date()
        };
    }

    /**
     * Generate email QR code
     */
    async generateEmailQR() {
        const email = document.getElementById('email-to')?.value?.trim();
        const subject = document.getElementById('email-subject')?.value?.trim();
        const body = document.getElementById('email-body')?.value?.trim();
        
        if (!email) throw new Error('Please enter an email address');
        
        // Validate email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            throw new Error('Please enter a valid email address');
        }
        
        // Build mailto URL
        const params = new URLSearchParams();
        if (subject) params.append('subject', subject);
        if (body) params.append('body', body);
        
        const mailtoUrl = `mailto:${email}${params.toString() ? '?' + params.toString() : ''}`;
        const qrCodeDataUrl = await this.generateRealQR(mailtoUrl);
        
        return {
            id: Date.now(),
            type: 'email',
            content: mailtoUrl,
            displayText: `Email: ${email}${subject ? ` (${subject})` : ''}`,
            qrCodeDataUrl: qrCodeDataUrl,
            errorCorrection: this.currentFilters.errorCorrection,
            size: parseInt(this.currentFilters.size),
            timestamp: new Date()
        };
    }

    /**
     * Generate phone QR code
     */
    async generatePhoneQR() {
        const phone = document.getElementById('phone-input')?.value?.trim();
        
        if (!phone) throw new Error('Please enter a phone number');
        
        // Clean phone number
        const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
        
        // Basic phone validation
        if (!/^\+?[\d]{7,15}$/.test(cleanPhone)) {
            throw new Error('Please enter a valid phone number');
        }
        
        const telUrl = `tel:${cleanPhone}`;
        const qrCodeDataUrl = await this.generateRealQR(telUrl);
        
        return {
            id: Date.now(),
            type: 'phone',
            content: telUrl,
            displayText: `Phone: ${phone}`,
            qrCodeDataUrl: qrCodeDataUrl,
            errorCorrection: this.currentFilters.errorCorrection,
            size: parseInt(this.currentFilters.size),
            timestamp: new Date()
        };
    }

    /**
     * Generate real QR code using QRCode.js library
     */
    async generateRealQR(text) {
        return new Promise((resolve, reject) => {
            try {
                // Create temporary container for QR generation
                const tempDiv = document.createElement('div');
                tempDiv.style.position = 'absolute';
                tempDiv.style.left = '-10000px';
                tempDiv.style.top = '-10000px';
                document.body.appendChild(tempDiv);

                // Error correction level mapping
                const errorLevels = {
                    'L': QRCode.CorrectLevel.L,
                    'M': QRCode.CorrectLevel.M,
                    'Q': QRCode.CorrectLevel.Q,
                    'H': QRCode.CorrectLevel.H
                };

                // Generate QR code
                const qrcode = new QRCode(tempDiv, {
                    text: text,
                    width: parseInt(this.currentFilters.size),
                    height: parseInt(this.currentFilters.size),
                    colorDark: '#000000',
                    colorLight: '#ffffff',
                    correctLevel: errorLevels[this.currentFilters.errorCorrection] || QRCode.CorrectLevel.L
                });

                // Wait for QR code to render, then extract canvas
                setTimeout(() => {
                    try {
                        const canvas = tempDiv.querySelector('canvas');
                        if (canvas) {
                            const dataURL = canvas.toDataURL('image/png');
                            document.body.removeChild(tempDiv);
                            resolve(dataURL);
                        } else {
                            // Fallback: look for img element
                            const img = tempDiv.querySelector('img');
                            if (img && img.src) {
                                const dataURL = img.src;
                                document.body.removeChild(tempDiv);
                                resolve(dataURL);
                            } else {
                                document.body.removeChild(tempDiv);
                                reject(new Error('No QR code generated'));
                            }
                        }
                    } catch (error) {
                        document.body.removeChild(tempDiv);
                        reject(new Error('Failed to extract QR code: ' + error.message));
                    }
                }, 500);

            } catch (error) {
                reject(new Error('QRCode generation failed: ' + error.message));
            }
        });
    }

    /**
     * Bind filter events
     */
    bindFilterEvents() {
        // QR Type filters
        document.querySelectorAll('input[name="qr-type"]').forEach(input => {
            input.addEventListener('change', () => this.handleFilterChange());
        });

        // Error correction filters
        document.querySelectorAll('input[name="error-correction"]').forEach(input => {
            input.addEventListener('change', () => this.handleFilterChange());
        });

        // Size filters
        document.querySelectorAll('input[name="size"]').forEach(input => {
            input.addEventListener('change', () => this.handleFilterChange());
        });

        // Clear filters
        const resetButton = document.querySelector('.facets__reset');
        if (resetButton) {
            resetButton.addEventListener('click', () => this.clearAllFilters());
        }
    }

    /**
     * Handle filter changes
     */
    handleFilterChange() {
        const startTime = performance.now();
        
        this.updateCurrentFilters();
        this.renderQRCodes();
        this.updateFilterCounts();
        
        const endTime = performance.now();
        this.trackPerformance('navigation', endTime - startTime);
    }

    /**
     * Update current filter values
     */
    updateCurrentFilters() {
        // QR Types
        const checkedTypes = Array.from(
            document.querySelectorAll('input[name="qr-type"]:checked')
        ).map(input => input.value);
        this.currentFilters.qrTypes = checkedTypes.length ? checkedTypes : ['text'];
        
        // Error correction
        const checkedCorrection = document.querySelector('input[name="error-correction"]:checked');
        this.currentFilters.errorCorrection = checkedCorrection?.value || 'L';
        
        // Size
        const checkedSize = document.querySelector('input[name="size"]:checked');
        this.currentFilters.size = checkedSize?.value || '400';
    }

    /**
     * Handle input changes with real-time feedback
     */
    handleInputChange(e) {
        const startTime = performance.now();
        
        const text = e.target.value;
        this.updateCharacterCount(text);
        this.validateInput(text);
        
        // Track input feedback performance (should be <100ms)
        const endTime = performance.now();
        this.trackPerformance('inputFeedback', endTime - startTime);
    }

    /**
     * Update character count display
     */
    updateCharacterCount(text) {
        const counter = document.getElementById('text-count');
        if (counter) {
            const count = text.length;
            counter.textContent = `${count}/2000 characters`;
            
            // Color coding for length
            if (count > 1600) {
                counter.style.color = 'var(--error-color)';
            } else if (count > 1200) {
                counter.style.color = 'var(--warning-color)';
            } else {
                counter.style.color = 'var(--text-tertiary)';
            }
        }
    }

    /**
     * Validate input and show feedback
     */
    validateInput(text) {
        const input = document.getElementById('text-input');
        if (input) {
            if (text.length > 2000) {
                input.style.borderColor = 'var(--error-color)';
            } else {
                input.style.borderColor = 'var(--border-color)';
            }
        }
    }

    /**
     * Clear form based on type
     */
    clearForm(type) {
        const form = document.getElementById(`${type}-form`);
        if (form) {
            form.reset();
            
            // Update character count for text form
            if (type === 'text') {
                this.updateCharacterCount('');
            }
        }
    }

    /**
     * Filter QR codes based on current settings
     */
    filterQRCodes() {
        return this.qrCodes.filter(qr => {
            return this.currentFilters.qrTypes.includes(qr.type);
        });
    }

    /**
     * Render QR codes
     */
    renderQRCodes() {
        const grid = document.getElementById('qr-grid');
        const emptyState = document.getElementById('empty-state');
        
        if (!grid || !emptyState) return;

        const filteredCodes = this.filterQRCodes();
        
        if (filteredCodes.length === 0) {
            grid.innerHTML = '';
            emptyState.style.display = 'block';
            return;
        }

        emptyState.style.display = 'none';
        
        grid.innerHTML = filteredCodes.map(qr => this.createQRCard(qr)).join('');
    }

    /**
     * Create QR card HTML
     */
    createQRCard(qr) {
        const timestamp = new Intl.DateTimeFormat('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }).format(qr.timestamp);

        return `
            <div class="qr-card" data-id="${qr.id}">
                <div class="qr-card__header">
                    <div>
                        <h3 class="qr-card__title">${this.getQRTypeLabel(qr.type)} QR Code</h3>
                        <p class="qr-card__timestamp">${timestamp}</p>
                    </div>
                    <div class="qr-card__actions">
                        <button class="qr-card__action" onclick="qrGenerator.copyQRContent('${qr.id}')" aria-label="Copy content">
                            <svg class="icon__feather" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                            </svg>
                        </button>
                        <button class="qr-card__action" onclick="qrGenerator.deleteQR('${qr.id}')" aria-label="Delete QR code">
                            <svg class="icon__feather" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
                                <line x1="10" y1="11" x2="10" y2="17"/>
                                <line x1="14" y1="11" x2="14" y2="17"/>
                            </svg>
                        </button>
                    </div>
                </div>
                
                <div class="qr-card__qr">
                    <img src="${qr.qrCodeDataUrl}" alt="QR Code: ${this.escapeHtml(qr.displayText)}" width="200" height="200">
                </div>
                
                <div class="qr-card__text">${this.escapeHtml(qr.displayText)}</div>
                
                <div class="qr-card__footer">
                    <div class="qr-card__meta">
                        <span>Size: ${qr.size}px</span>
                        <span>Error: ${qr.errorCorrection}</span>
                    </div>
                    <a href="${qr.qrCodeDataUrl}" download="qr-code-${qr.type}-${qr.id}.png" class="qr-card__download">
                        <svg class="icon__feather" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                            <polyline points="7,10 12,15 17,10"/>
                            <line x1="12" y1="15" x2="12" y2="3"/>
                        </svg>
                        Download
                    </a>
                </div>
            </div>
        `;
    }

    /**
     * Copy QR content to clipboard
     */
    async copyQRContent(qrId) {
        const qr = this.qrCodes.find(q => q.id.toString() === qrId);
        if (!qr) return;

        try {
            await navigator.clipboard.writeText(qr.content);
            this.showSuccess('Content copied to clipboard!');
        } catch (error) {
            console.error('Failed to copy:', error);
            this.showError('Failed to copy content');
        }
    }

    /**
     * Delete QR code
     */
    async deleteQR(qrId) {
        try {
            await this.deleteQRCodeFromDB(parseInt(qrId));
            
            const index = this.qrCodes.findIndex(q => q.id.toString() === qrId);
            if (index !== -1) {
                this.qrCodes.splice(index, 1);
                this.updateUI();
                this.showSuccess('QR code deleted successfully!');
            }
        } catch (error) {
            console.error('Failed to delete QR code:', error);
            this.showError('Failed to delete QR code');
        }
    }

    /**
     * Clear all QR codes
     */
    async clearAllQRCodes() {
        if (!confirm('Are you sure you want to delete all QR codes? This cannot be undone.')) {
            return;
        }

        try {
            if (this.db) {
                const transaction = this.db.transaction(['qrcodes'], 'readwrite');
                const store = transaction.objectStore('qrcodes');
                await new Promise((resolve, reject) => {
                    const request = store.clear();
                    request.onsuccess = () => resolve();
                    request.onerror = () => reject(request.error);
                });
            }

            this.qrCodes = [];
            this.updateUI();
            this.showSuccess('All QR codes cleared successfully!');
        } catch (error) {
            console.error('Failed to clear QR codes:', error);
            this.showError('Failed to clear QR codes');
        }
    }

    /**
     * Export all QR codes
     */
    async exportAllQRCodes() {
        if (this.qrCodes.length === 0) {
            this.showError('No QR codes to export');
            return;
        }

        this.qrCodes.forEach((qr, index) => {
            setTimeout(() => {
                const link = document.createElement('a');
                link.href = qr.qrCodeDataUrl;
                link.download = `qr-${qr.type}-${qr.id}.png`;
                link.click();
            }, index * 500);
        });

        this.showSuccess(`Downloading ${this.qrCodes.length} QR codes...`);
    }

    /**
     * Update filter counts
     */
    updateFilterCounts() {
        const typeCounts = { text: 0, url: 0, email: 0, phone: 0 };
        
        this.qrCodes.forEach(qr => {
            if (typeCounts.hasOwnProperty(qr.type)) {
                typeCounts[qr.type]++;
            }
        });
        
        Object.keys(typeCounts).forEach(type => {
            const countElement = document.getElementById(`count-${type}`);
            if (countElement) {
                countElement.textContent = `(${typeCounts[type]})`;
            }
        });
    }

    /**
     * Update UI elements
     */
    updateUI() {
        this.renderQRCodes();
        this.updateResultsCount();
        this.updateFilterCounts();
    }

    /**
     * Update results count
     */
    updateResultsCount() {
        const counter = document.getElementById('results-count');
        if (counter) {
            const filteredCount = this.filterQRCodes().length;
            const total = this.qrCodes.length;
            
            if (filteredCount === total) {
                counter.textContent = `${total} result${total !== 1 ? 's' : ''}`;
            } else {
                counter.textContent = `${filteredCount} of ${total} result${total !== 1 ? 's' : ''}`;
            }
        }
    }

    /**
     * Clear all filters
     */
    clearAllFilters() {
        document.querySelectorAll('input[name="qr-type"]').forEach(input => {
            input.checked = true;
        });
        
        document.querySelectorAll('input[name="error-correction"]').forEach(input => {
            input.checked = input.value === 'L';
        });
        
        document.querySelectorAll('input[name="size"]').forEach(input => {
            input.checked = input.value === '400';
        });
        
        this.handleFilterChange();
    }

    /**
     * Theme management
     */
    toggleTheme() {
        const body = document.body;
        const isDark = body.classList.contains('dark-theme');
        
        if (isDark) {
            body.classList.remove('dark-theme');
            body.classList.add('light-theme');
            localStorage.setItem('theme', 'light');
        } else {
            body.classList.remove('light-theme');
            body.classList.add('dark-theme');
            localStorage.setItem('theme', 'dark');
        }
        
        this.updateThemeIcon(!isDark);
    }

    restoreTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        const body = document.body;
        
        body.classList.remove('light-theme', 'dark-theme');
        body.classList.add(`${savedTheme}-theme`);
        
        this.updateThemeIcon(savedTheme === 'dark');
    }

    updateThemeIcon(isDark) {
        const icon = document.querySelector('.theme-toggle__icon');
        if (!icon) return;
        
        if (isDark) {
            icon.innerHTML = `<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>`;
        } else {
            icon.innerHTML = `
                <circle cx="12" cy="12" r="5"/>
                <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>
            `;
        }
    }

    /**
     * Loading state management
     */
    showLoading(show) {
        const overlay = document.getElementById('loading-overlay');
        if (overlay) {
            overlay.classList.toggle('visible', show);
            overlay.setAttribute('aria-hidden', !show);
        }
    }

    /**
     * Notification system
     */
    showSuccess(message) {
        this.showNotification(message, 'success');
    }

    showError(message) {
        this.showNotification(message, 'error');
    }

    showNotification(message, type) {
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 12px 20px;
            border-radius: 8px;
            color: white;
            font-weight: 500;
            z-index: 10000;
            opacity: 0;
            transform: translateX(100px);
            transition: all 0.3s ease;
            max-width: 300px;
            ${type === 'success' ? 'background-color: #10B981;' : 'background-color: #EF4444;'}
        `;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        requestAnimationFrame(() => {
            notification.style.opacity = '1';
            notification.style.transform = 'translateX(0)';
        });
        
        setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transform = 'translateX(100px)';
            setTimeout(() => {
                if (document.body.contains(notification)) {
                    document.body.removeChild(notification);
                }
            }, 300);
        }, 4000);
    }

    /**
     * Register service worker
     */
    async registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            try {
                await navigator.serviceWorker.register('service-worker.js');
                console.log('Service worker registered successfully');
            } catch (error) {
                console.error('Service worker registration failed:', error);
            }
        }
    }

    /**
     * Track performance metrics
     */
    trackPerformance(operation, duration) {
        this.performanceMetrics[operation].push(duration);
        
        // Log performance violations
        if (operation === 'inputFeedback' && duration > 100) {
            console.warn(`Input feedback exceeded 100ms budget: ${duration.toFixed(2)}ms`);
        } else if (operation === 'navigation' && duration > 1000) {
            console.warn(`Navigation exceeded 1s budget: ${duration.toFixed(2)}ms`);
        } else if (operation === 'generation' && duration > 10000) {
            console.warn(`Generation exceeded 10s budget: ${duration.toFixed(2)}ms`);
        }
    }

    /**
     * Utility functions
     */
    getQRTypeLabel(type) {
        const labels = {
            'text': 'Text',
            'url': 'URL',
            'email': 'Email',
            'phone': 'Phone'
        };
        return labels[type] || 'Text';
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.qrGenerator = new ProductionQRGenerator();
});
