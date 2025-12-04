const express = require('express');
const fs = require('fs');
const xml2js = require('xml2js');
const path = require('path');
const app = express();
const port = 3000;

// Middleware setup
app.use(express.json());
app.use(express.static('public')); // Serve static files from public folder

// Parse XML file function
function parseXMLFile(filePath) {
    return new Promise((resolve, reject) => {
        fs.readFile(filePath, 'utf-8', (err, data) => {
            if (err) {
                reject(err);
                return;
            }
            
            const parser = new xml2js.Parser({ explicitArray: false });
            parser.parseString(data, (err, result) => {
                if (err) {
                    reject(err);
                    return;
                }
                resolve(result);
            });
        });
    });
}

// Function to update stock in XML - MOVE THIS BEFORE IT'S USED
async function updateStockInXML(productId, newStock) {
    try {
        const xmlData = await parseXMLFile('products.xml');
        
        // Find and update the product stock
        const product = xmlData.products.product.find(p => p.$.id === productId);
        if (product) {
            product.stock = newStock.toString();
            
            // Convert back to XML
            const builder = new xml2js.Builder();
            const xml = builder.buildObject(xmlData);
            
            // Write back to file
            await fs.promises.writeFile('products.xml', xml);
            console.log(`Updated stock for product ${productId} to ${newStock}`);
            return true;
        }
        console.log(`Product ${productId} not found for stock update`);
        return false;
    } catch (error) {
        console.error('Error updating stock in XML:', error);
        return false;
    }
}

// GET /products - Returns all products from XML file
app.get('/products', async (req, res) => {
    try {
        const xmlData = await parseXMLFile('products.xml');
        
        // Transform data to match frontend expectations
        const products = xmlData.products.product.map(p => ({
            id: p.$.id,
            name: p.name,
            price: parseFloat(p.price),
            image: p.image,
            category: p.category,
            stock: parseInt(p.stock) || 0,
            description: p.description || 'No description available'
        }));
        
        res.json({ success: true, products });
    } catch (error) {
        console.error('Error reading XML:', error);
        res.status(500).json({ success: false, message: 'Error loading products' });
    }
});

// GET /product/:id - Returns specific product by ID
app.get('/product/:id', async (req, res) => {
    try {
        const productId = req.params.id;
        const xmlData = await parseXMLFile('products.xml');
        
        // Find the specific product
        const product = xmlData.products.product.find(p => p.$.id === productId);
        
        if (!product) {
            return res.status(404).json({ success: false, message: 'Product not found' });
        }
        
        // Format the response
        const formattedProduct = {
            id: product.$.id,
            name: product.name,
            price: parseFloat(product.price),
            image: product.image,
            category: product.category,
            stock: parseInt(product.stock) || 0,
            description: product.description || 'No description available'
        };
        
        res.json({ success: true, product: formattedProduct });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ success: false, message: 'Error loading product' });
    }
});

// POST /order - Simulates checkout and updates stock
app.post('/order', async (req, res) => {
    console.log('=== ORDER ENDPOINT CALLED ===');
    console.log('Request body:', JSON.stringify(req.body, null, 2));
    
    try {
        const orderData = req.body;
        
        if (!orderData || !orderData.items || !Array.isArray(orderData.items)) {
            console.error('Invalid order data: missing items array');
            return res.status(400).json({ 
                success: false, 
                message: 'Invalid order data: items array is required' 
            });
        }
        
        console.log('Processing order with', orderData.items.length, 'items');
        
        // Check stock for each item and update if available
        const stockUpdates = [];
        const outOfStockItems = [];
        
        // Process each item in the order
        for (const item of orderData.items) {
            console.log(`Processing item: ${item.id} - ${item.name || 'Unnamed'}, Qty: ${item.quantity}`);
            
            // Validate item
            if (!item.id || !item.quantity) {
                console.error('Invalid item data:', item);
                continue;
            }
            
            const xmlData = await parseXMLFile('products.xml');
            const product = xmlData.products.product.find(p => p.$.id === item.id.toString());
            
            if (!product) {
                console.log(`Product ${item.id} not found in XML`);
                outOfStockItems.push({
                    productId: item.id,
                    productName: item.name || 'Unknown Product',
                    requested: item.quantity,
                    available: 0,
                    reason: 'Product not found'
                });
                continue;
            }
            
            const currentStock = parseInt(product.stock) || 0;
            console.log(`Product ${item.id} stock: ${currentStock}, requested: ${item.quantity}`);
            
            if (currentStock >= item.quantity) {
                // Sufficient stock - update
                const newStock = currentStock - item.quantity;
                console.log(`Updating stock from ${currentStock} to ${newStock}`);
                
                const updated = await updateStockInXML(item.id, newStock);
                if (updated) {
                    stockUpdates.push({
                        productId: item.id,
                        productName: product.name,
                        quantity: item.quantity,
                        newStock: newStock
                    });
                    console.log(`Stock updated successfully for ${product.name}`);
                } else {
                    console.error(`Failed to update stock for ${item.id}`);
                }
            } else {
                // Insufficient stock
                console.log(`Insufficient stock: ${currentStock} available, ${item.quantity} requested`);
                outOfStockItems.push({
                    productId: item.id,
                    productName: product.name,
                    requested: item.quantity,
                    available: currentStock
                });
            }
        }
        
        // If any items are out of stock, respond with error
        if (outOfStockItems.length > 0) {
            console.log('Some items out of stock:', outOfStockItems);
            return res.status(400).json({
                success: false,
                message: 'Some items are out of stock',
                outOfStock: outOfStockItems,
                stockUpdates: stockUpdates
            });
        }
        
        // Generate a fake order ID
        const orderId = 'ORD' + Date.now();
        console.log('Order successful! ID:', orderId);
        
        // Simulate processing delay
        setTimeout(() => {
            res.json({
                success: true,
                message: 'Order placed successfully!',
                orderId: orderId,
                total: orderData.total,
                items: orderData.items.length,
                stockUpdates: stockUpdates
            });
        }, 1000);
        
    } catch (error) {
        console.error('Error processing order:', error);
        console.error('Error stack:', error.stack);
        res.status(500).json({ 
            success: false, 
            message: 'Error processing order',
            error: error.message 
        });
    }
});

// GET /stock/:id - Get current stock for a product
app.get('/stock/:id', async (req, res) => {
    try {
        const productId = req.params.id;
        const xmlData = await parseXMLFile('products.xml');
        
        const product = xmlData.products.product.find(p => p.$.id === productId);
        
        if (!product) {
            return res.status(404).json({ success: false, message: 'Product not found' });
        }
        
        res.json({
            success: true,
            productId: productId,
            stock: parseInt(product.stock) || 0,
            productName: product.name
        });
    } catch (error) {
        console.error('Error getting stock:', error);
        res.status(500).json({ success: false, message: 'Error getting stock' });
    }
});

// PUT /stock/:id - Update stock for a product
app.put('/stock/:id', async (req, res) => {
    try {
        const productId = req.params.id;
        const { stock } = req.body;
        
        if (typeof stock !== 'number' || stock < 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Invalid stock value. Must be a non-negative number.' 
            });
        }
        
        const updated = await updateStockInXML(productId, stock);
        
        if (updated) {
            res.json({
                success: true,
                message: 'Stock updated successfully',
                productId: productId,
                stock: stock
            });
        } else {
            res.status(404).json({
                success: false,
                message: 'Product not found'
            });
        }
    } catch (error) {
        console.error('Error updating stock:', error);
        res.status(500).json({ success: false, message: 'Error updating stock' });
    }
});

// GET /low-stock - Get products with low stock
app.get('/low-stock', async (req, res) => {
    try {
        const threshold = parseInt(req.query.threshold) || 5;
        const xmlData = await parseXMLFile('products.xml');
        
        const lowStockProducts = xmlData.products.product
            .filter(p => {
                const stock = parseInt(p.stock) || 0;
                return stock > 0 && stock <= threshold;
            })
            .map(p => ({
                id: p.$.id,
                name: p.name,
                stock: parseInt(p.stock) || 0,
                price: parseFloat(p.price),
                category: p.category
            }));
        
        const outOfStockProducts = xmlData.products.product
            .filter(p => {
                const stock = parseInt(p.stock) || 0;
                return stock === 0;
            })
            .map(p => ({
                id: p.$.id,
                name: p.name,
                stock: 0,
                price: parseFloat(p.price),
                category: p.category
            }));
        
        res.json({
            success: true,
            lowStock: lowStockProducts,
            outOfStock: outOfStockProducts,
            threshold: threshold
        });
    } catch (error) {
        console.error('Error getting low stock:', error);
        res.status(500).json({ success: false, message: 'Error getting low stock products' });
    }
});

// Test endpoint for debugging
app.get('/test', (req, res) => {
    res.json({ 
        success: true, 
        message: 'Server is working',
        timestamp: new Date().toISOString()
    });
});

app.post('/test-order', (req, res) => {
    console.log('Test order received:', req.body);
    res.json({
        success: true,
        message: 'Test order successful',
        orderId: 'TEST123',
        receivedData: req.body
    });
});

// Start the server
app.listen(port, () => {
    console.log(`========================================`);
    console.log(`🚀 Server running at http://localhost:${port}`);
    console.log(`📦 Products API: http://localhost:${port}/products`);
    console.log(`📊 Stock API: http://localhost:${port}/stock/:id`);
    console.log(`🛒 Checkout: POST http://localhost:${port}/order`);
    console.log(`🔧 Test endpoint: http://localhost:${port}/test`);
    console.log(`========================================`);
});