// Cart Module
const Cart = (function () {
    // Cart state
    let cart = [];

    // DOM Elements
    const cartToggle = document.getElementById('cart-toggle');
    const closeCart = document.getElementById('close-cart');
    const cartSidebar = document.getElementById('cart-sidebar');
    const overlay = document.getElementById('overlay');
    const cartItemsContainer = document.getElementById('cart-items');
    const cartTotalPrice = document.getElementById('cart-total-price');
    const cartCount = document.querySelector('.cart-count');
    const checkoutBtn = document.getElementById('checkout-btn');
    const clearCartBtn = document.getElementById('clear-cart');

    // Initialize cart from localStorage
    function init() {
        loadCartFromStorage();
        updateCartUI();
        setupEventListeners();
    }
    // Add this function at the beginning of the Cart module
    function setupNotificationStyles() {
        if (!document.getElementById('notification-styles')) {
            const style = document.createElement('style');
            style.id = 'notification-styles';
            style.textContent = `
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
            @keyframes slideOut {
                from { transform: translateX(0); opacity: 1; }
                to { transform: translateX(100%); opacity: 0; }
            }
            .notification {
                position: fixed;
                top: 20px;
                right: 20px;
                color: white;
                padding: 15px 20px;
                border-radius: 5px;
                box-shadow: 0 5px 15px rgba(0,0,0,0.2);
                z-index: 1002;
                animation: slideIn 0.3s ease;
                max-width: 300px;
            }
            .notification.success {
                background-color: #2ecc71;
            }
            .notification.error {
                background-color: #e74c3c;
            }
            .notification.warning {
                background-color: #f39c12;
            }
            .notification.info {
                background-color: #3498db;
            }
        `;
            document.head.appendChild(style);
        }
    }

    // Load cart from localStorage
    function loadCartFromStorage() {
        const savedCart = localStorage.getItem('shoeStoreCart');
        if (savedCart) {
            try {
                cart = JSON.parse(savedCart);
            } catch (error) {
                console.error('Error parsing cart from localStorage:', error);
                cart = [];
            }
        }
    }

    // Save cart to localStorage
    function saveCartToStorage() {
        localStorage.setItem('shoeStoreCart', JSON.stringify(cart));
    }

    // Check stock before adding to cart
    async function checkStock(productId, requestedQuantity) {
        try {
            const response = await fetch(`/stock/${productId}`);
            if (!response.ok) {
                console.error('Error checking stock');
                return null;
            }

            const data = await response.json();
            if (data.success) {
                return {
                    available: data.stock,
                    productName: data.productName
                };
            }
            return null;
        } catch (error) {
            console.error('Error checking stock:', error);
            return null;
        }
    }

    // Add item to cart with stock validation
    async function addToCart(product, quantity = 1) {
        // Check stock availability
        const stockInfo = await checkStock(product.id, quantity);

        if (!stockInfo) {
            showNotification('Unable to check stock availability. Please try again.');
            return;
        }

        // Check if product already exists in cart
        const existingItemIndex = cart.findIndex(item => item.id === product.id);
        const currentCartQuantity = existingItemIndex > -1 ? cart[existingItemIndex].quantity : 0;
        const totalRequested = currentCartQuantity + quantity;

        if (totalRequested > stockInfo.available) {
            if (stockInfo.available === 0) {
                showNotification(`${product.name} is out of stock!`, 'error');
            } else {
                showNotification(`Only ${stockInfo.available} ${product.name} available in stock! You already have ${currentCartQuantity} in cart.`, 'error');
            }
            return;
        }

        if (existingItemIndex > -1) {
            // Update quantity
            cart[existingItemIndex].quantity += quantity;
        } else {
            // Add new item
            cart.push({
                id: product.id,
                name: product.name,
                price: product.price,
                image: product.image,
                quantity: quantity,
                stock: stockInfo.available
            });
        }

        // Save and update UI
        saveCartToStorage();
        updateCartUI();

        // Show confirmation
        showNotification(`${product.name} added to cart! (${stockInfo.available - totalRequested} left in stock)`);

        const remainingStock = stockInfo.available - totalRequested;
        showNotification(`${product.name} added to cart! (${remainingStock} left in stock)`, 'success');
    }

    // Remove item from cart
    function removeFromCart(productId) {
        cart = cart.filter(item => item.id !== productId);
        saveCartToStorage();
        updateCartUI();
    }

    // Update item quantity
    async function updateQuantity(productId, newQuantity) {
        if (newQuantity < 1) {
            removeFromCart(productId);
            return;
        }

        const itemIndex = cart.findIndex(item => item.id === productId);
        if (itemIndex > -1) {
            const stockInfo = await checkStock(productId, newQuantity);

            if (stockInfo && newQuantity > stockInfo.available) {
                showNotification(`Only ${stockInfo.available} available in stock!`, 'error');
                return;
            }

            cart[itemIndex].quantity = newQuantity;
            saveCartToStorage();
            updateCartUI();
        }
    }

    // Clear entire cart
    function clearCart() {
        cart = [];
        saveCartToStorage();
        updateCartUI();
        showNotification('Cart cleared!');
    }

    // Calculate cart total
    function calculateTotal() {
        return cart.reduce((total, item) => {
            return total + (item.price * item.quantity);
        }, 0);
    }

    // Update cart UI
    function updateCartUI() {
        updateCartItems();
        updateCartSummary();
        updateCartCount();
    }

    // Update cart items list
    function updateCartItems() {
        cartItemsContainer.innerHTML = '';

        if (cart.length === 0) {
            cartItemsContainer.innerHTML = '<p class="empty-cart-message">Your cart is empty</p>';
            return;
        }

        cart.forEach(item => {
            const cartItem = createCartItemElement(item);
            cartItemsContainer.appendChild(cartItem);
        });
    }

    // Create cart item element
    function createCartItemElement(item) {
        const div = document.createElement('div');
        div.className = 'cart-item';
        div.dataset.id = item.id;
        const imagePath = item.image || 'images/products/placeholder.jpg';

        // Check if item is low stock
        const isLowStock = item.stock && item.stock <= 5;
        const lowStockClass = isLowStock ? 'low-stock-warning' : '';

        div.innerHTML = `
            <div class="cart-item-image">
                <img src="${imagePath}" alt="${item.name}" onerror="this.onerror=null; this.src='images/placeholder.jpg'; this.alt='${item.name}'; this.nextElementSibling.style.display='none'">
            </div>
           <div class="cart-item-details ${lowStockClass}">
                <div class="cart-item-name">${item.name}</div>
                <div class="cart-item-price">$${item.price.toFixed(2)}</div>
                ${isLowStock ? `<div class="stock-warning"><i class="fas fa-exclamation-triangle"></i> Low stock: ${item.stock} left</div>` : ''}
                <div class="cart-item-controls">
                    <button class="quantity-btn decrease" data-id="${item.id}">-</button>
                    <span class="quantity-value">${item.quantity}</span>
                    <button class="quantity-btn increase" data-id="${item.id}">+</button>
                    <button class="remove-item" data-id="${item.id}">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;

        // Add event listeners
        const decreaseBtn = div.querySelector('.decrease');
        const increaseBtn = div.querySelector('.increase');
        const removeBtn = div.querySelector('.remove-item');

        decreaseBtn.addEventListener('click', () => {
            updateQuantity(item.id, item.quantity - 1);
        });

        increaseBtn.addEventListener('click', () => {
            updateQuantity(item.id, item.quantity + 1);
        });

        removeBtn.addEventListener('click', () => {
            removeFromCart(item.id);
        });

        return div;
    }
    // Check for low stock items in cart
    async function checkLowStockItems() {
        const lowStockItems = [];

        for (const item of cart) {
            const stockInfo = await checkStock(item.id, item.quantity);
            if (stockInfo && stockInfo.available <= 5) {
                lowStockItems.push({
                    name: item.name,
                    available: stockInfo.available,
                    inCart: item.quantity
                });
            }
        }

        if (lowStockItems.length > 0) {
            showLowStockWarning(lowStockItems);
        }
    }

    // Show low stock warning
    function showLowStockWarning(lowStockItems) {
        // Check if warning is already shown
        if (document.querySelector('.low-stock-banner')) {
            return;
        }

        const warningHTML = `
            <div class="low-stock-banner">
                <i class="fas fa-exclamation-triangle"></i>
                <span>Some items in your cart are low in stock! Complete your purchase soon.</span>
            </div>
        `;

        const cartHeader = document.querySelector('.cart-header');
        if (cartHeader) {
            cartHeader.insertAdjacentHTML('afterend', warningHTML);
        }
    }

    // Update cart summary
    function updateCartSummary() {
        const total = calculateTotal();
        cartTotalPrice.textContent = `$${total.toFixed(2)}`;
    }

    // Update cart count in header
    function updateCartCount() {
        const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
        cartCount.textContent = totalItems;

        // Show/hide cart count
        if (totalItems > 0) {
            cartCount.style.display = 'flex';
        } else {
            cartCount.style.display = 'none';
        }
    }

    // Toggle cart sidebar
    function toggleCart() {
        cartSidebar.classList.toggle('active');
        overlay.classList.toggle('active');
        document.body.style.overflow = cartSidebar.classList.contains('active') ? 'hidden' : '';
    }

    // Close cart sidebar
    function closeCartSidebar() {
        cartSidebar.classList.remove('active');
        overlay.classList.remove('active');
        document.body.style.overflow = '';
    }

    async function checkout() {
        if (cart.length === 0) {
            alert('Your cart is empty!');
            return;
        }

        // Debug: Log cart contents
        console.log('=== CHECKOUT DEBUG ===');
        console.log('Cart items before checkout:', cart);

        // Ensure all IDs are strings (XML expects string IDs)
        const validatedCart = cart.map(item => ({
            ...item,
            id: String(item.id), // Convert ID to string
            quantity: parseInt(item.quantity) || 1
        }));

        console.log('Validated cart:', validatedCart);

        const orderData = {
            items: validatedCart,
            total: calculateTotal(),
            timestamp: new Date().toISOString()
        };

        console.log('Order data being sent:', orderData);

        try {
            checkoutBtn.disabled = true;
            checkoutBtn.textContent = 'Processing...';

            const response = await fetch('/order', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(orderData)
            });

            console.log('Response status:', response.status, response.statusText);

            // Check content type before parsing
            const contentType = response.headers.get('content-type');
            if (!contentType || !contentType.includes('application/json')) {
                const text = await response.text();
                console.error('Non-JSON response:', text);
                throw new Error('Server returned non-JSON response');
            }

            const data = await response.json();
            console.log('Response data:', data);

            if (!response.ok) {
                // Handle 400/500 errors that return JSON
                throw new Error(data.message || `HTTP ${response.status}`);
            }

            if (data.success) {
                // Success!
                showNotification(`✅ Order #${data.orderId} placed successfully!`, 'success');
                clearCart();
                closeCartSidebar();
                if (typeof App !== 'undefined' && App.init) {
                    App.init(); // Refresh products
                }
            } else if (data.outOfStock) {
                // Handle out of stock
                let message = 'Some items are out of stock:\n\n';
                data.outOfStock.forEach(item => {
                    message += `• ${item.productName}: Requested ${item.requested}, Available ${item.available}\n`;
                });
                alert(message);

                // Remove out of stock items
                data.outOfStock.forEach(item => {
                    removeFromCart(item.productId);
                });

                updateCartUI();
            } else {
                throw new Error(data.message || 'Unknown error');
            }

        } catch (error) {
            console.error('Checkout error details:', error);

            // FIXED: Better error handling
            let userMessage = 'Checkout failed. ';
            if (error.message.includes('NetworkError') || error.message.includes('Failed to fetch')) {
                userMessage = 'Please check your internet connection.';
            } else if (error.message.includes('500')) {
                userMessage = 'Server error. Please try again later.';
            } else if (error.message.includes('400')) {
                userMessage = 'Invalid request. Please refresh the page.';
            } else {
                userMessage = error.message;
            }

            // Use the fixed showNotification function
            showNotification(userMessage, 'error');

            // Log for debugging
            console.error('Full error:', error);
        } finally {
            checkoutBtn.disabled = false;
            checkoutBtn.textContent = 'Proceed to Checkout';
        }
    }

    // Show notification
    // Show notification with different types
    function showNotification(message, type = 'success') {
        // Remove any existing notifications
        document.querySelectorAll('.notification').forEach(n => n.remove());

        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;

        document.body.appendChild(notification);

        // Remove after 3 seconds
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                if (notification.parentNode) {
                    document.body.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }

    // Set up event listeners
    function setupEventListeners() {
        // Cart toggle
        cartToggle.addEventListener('click', toggleCart);

        // Close cart
        closeCart.addEventListener('click', closeCartSidebar);

        // Overlay click
        overlay.addEventListener('click', closeCartSidebar);

        // Checkout button
        checkoutBtn.addEventListener('click', checkout);

        // Clear cart button
        clearCartBtn.addEventListener('click', clearCart);
    }

    // Add CSS animations for notifications
    function addNotificationStyles() {
        if (!document.getElementById('notification-styles')) {
            const style = document.createElement('style');
            style.id = 'notification-styles';
            style.textContent = `
                @keyframes slideIn {
                    from { transform: translateX(100%); opacity: 0; }
                    to { transform: translateX(0); opacity: 1; }
                }
                @keyframes slideOut {
                    from { transform: translateX(0); opacity: 1; }
                    to { transform: translateX(100%); opacity: 0; }
                }
            `;
            document.head.appendChild(style);
        }
    }

    // Initialize cart when DOM is loaded
    document.addEventListener('DOMContentLoaded', () => {
        addNotificationStyles();
        init();
    });

    // Public API
    return {
        addToCart: addToCart,
        removeFromCart: removeFromCart,
        updateQuantity: updateQuantity,
        clearCart: clearCart,
        toggleCart: toggleCart
    };
})();