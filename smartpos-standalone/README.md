# SMARTPOS standalone customer interface

This folder contains the customer-facing HTML/CSS/JavaScript pages used by the separate VB.NET Windows Forms project in `smartpos-project/`.

## Entry points
- `menu.html` - menu browse, search, product selection and quantities.
- `cart.html` - editable basket, promotions and order totals.
- `checkout.html` - customer details, cash tender, validation and printable receipt.
- `smartpos.js` - page interactions, cart state, calculations for browser preview and the WebView2 message bridge.
- `smartpos.css` and the other CSS files - Savanna Bites visual system and responsive layout.
- `images/` - six local food photographs.

## Standalone behaviour
The browser preview has an in-memory/sessionStorage cart and a JavaScript fallback so the interface can be explored without a running desktop application. There are no Render, Paystack, delivery or production restaurant API calls in this static copy.

When hosted inside Windows Forms, WebView2 intercepts the calculation and sale messages. The VB.NET host validates product IDs, quantities and customer/payment input, recomputes the sale using its own price catalogue and returns a receipt or validation response.

## Preview
[Open the public menu](https://rawcdn.githack.com/matharabrian70-ux/restaurant-ordering-platform/0aea27257e75f1fdb145a68837c31a00a253afe1/smartpos-standalone/menu.html)

On first browser visit raw.githack may show a one-time repository confirmation interstitial. Check the destination and choose **Open the page**.
