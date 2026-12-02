# SMARTPOS source porting and backend boundary

The standalone customer interface is derived from the restaurant ordering platform's menu, basket and checkout experience. It is stored separately on `coursework/smartpos-standalone-dec-2026`. The production `main` branch is not the coursework deployment target.

## Retained
- Savanna Bites menu, photography, category navigation and search.
- Featured-menu and basket-special sliders.
- Basket quantity editing, item removal and promotion codes.
- Checkout form, cash tender, calculated change and itemised printable receipt.
- Responsive presentation for desktop, tablet and mobile.

## Excluded from the coursework copy
- Render API calls, live order creation and remote business settings.
- Paystack or any real card/mobile-money integration.
- Delivery quotes, location services, rider assignment and order tracking.
- Manager Dashboard, Rider Dashboard and Platform Control Centre dependencies.

## VB.NET transaction authority
The Windows Forms host contains the trusted product IDs, names and prices. WebView2 sends structured messages to VB.NET; the host validates product IDs, quantities, customer information and cash received. It recomputes all totals using the approved product catalogue. A successful sale is recorded only in the current in-memory session.

The browser-only static preview includes a JavaScript fallback so the interface can be demonstrated without the desktop application. Do not describe those browser calculations as server-side validation.

## State and restoration
No database is used. The product catalogue and current-session completed sales are held in memory. Closing the Windows application clears its session sales.

When the academic project is finished, port only the approved interface improvements into the production branch. Reintroduce the validated API, payment and delivery integration separately and test it against production security controls. Do not merge the coursework branch wholesale into `main`.
