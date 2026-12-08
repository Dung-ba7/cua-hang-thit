const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../main/webapp/assets/js/main.js'), 'utf8');
function storefront(products = []) {
    const values = new Map();
    const context = vm.createContext({
        document: {
            getElementById: (id) => id === 'store-catalog' ? { textContent: JSON.stringify(products) } : null,
            addEventListener() {},
            dispatchEvent() {}
        },
        localStorage: { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) },
        window: {}, Event: class {}
    });
    vm.runInContext(source, context);
    return (expression) => vm.runInContext(expression, context);
}

test('catalog keeps real database product identity and decimal unit price', () => {
    const evaluate = storefront([{ productId: 42, name: 'Sản phẩm thật', categorySlug: 'thit-heo', unitPrice: 123456.78 }]);
    assert.equal(evaluate('STORE_CATALOG[0].id'), '42');
    assert.equal(evaluate('STORE_CATALOG[0].category'), 'heo');
    assert.equal(evaluate('STORE_CATALOG[0].pricePerKg'), 123456.78);
});

test('weight choices respect the database minimum and step', () => {
    const evaluate = storefront();
    assert.equal(evaluate('productWeights({saleMode:"WEIGHT",minWeightGram:250,weightStepGram:100,refWeightGram:500}).every(w => w.grams >= 250 && (w.grams-250)%100===0)'), true);
    assert.equal(evaluate('productWeights({saleMode:"WEIGHT",minWeightGram:300,weightStepGram:100,refWeightGram:500}).some(w => w.grams===500)'), true);
});

test('unit products price by unit, weight products preview cents without thousand rounding', () => {
    const evaluate = storefront();
    assert.equal(evaluate('selectedPrice({saleMode:"UNIT",pricePerKg:12345.67},500)'), 12345.67);
    assert.equal(evaluate('calcTrayPrice(12345.67,300)'), 3703.7);
});

test('cart validates decimal preview amounts and rejects malformed quantities', () => {
    const evaluate = storefront();
    assert.equal(evaluate('isValidCartItem({id:"42",name:"Test",grams:300,qty:2,trayPrice:3703.7})'), true);
    assert.equal(evaluate('isValidCartItem({id:"42",name:"Test",grams:300,qty:-1,trayPrice:100})'), false);
    assert.equal(evaluate('isValidCartItem({id:"42",name:"Test",grams:300,qty:1,trayPrice:Infinity})'), false);
});

test('stored cart is not silently replaced when catalog changes', () => {
    const evaluate = storefront();
    evaluate('localStorage.setItem(CART_KEY,JSON.stringify([{id:"old-mock-id",name:"Old cart",grams:500,qty:1,trayPrice:100}]))');
    assert.equal(evaluate('getCart()[0].id'), 'old-mock-id');
    assert.match(evaluate('localStorage.getItem(CART_KEY)'), /old-mock-id/);
});
