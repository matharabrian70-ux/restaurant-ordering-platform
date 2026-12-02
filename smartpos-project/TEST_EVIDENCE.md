# SMARTPOS - Development and Test Evidence

Test date: 2 December 2026  
Environment: Windows 10, .NET SDK 10.0.403, VB.NET Windows Forms, Microsoft Edge WebView2.

## Build checks

- `node --check ui/smartpos.js`: passed.
- `dotnet build SMARTPOS.sln -c Release`: succeeded with 0 errors.
- `dotnet publish desktop/desktop.vbproj -c Release -r win-x64 --self-contained false`: succeeded.
- One MSB3277 WindowsBase reference-version warning is emitted by the WebView2 package. It does not prevent the Release build or publication.

## Transaction tests through the VB.NET host

The test harness opened the Windows Forms application, loaded the local menu in WebView2, put items into the browser session basket, navigated to checkout and submitted the ordinary checkout form. The form posted the sale to the VB.NET `WebMessageReceived` event. The VB.NET host validated the order and returned the result.

| Test | Input | Result |
| --- | --- | --- |
| Successful cash sale | 2 Smoky Savanna Burgers, 1 Fresh Passion Juice, `STUDENT5`, KSh 2,500 cash | Receipt generated. Order SB-20261202-0001. Total KSh 2,181.96. Change KSh 318.04. |
| Insufficient cash | Same basket and promo, KSh 1 received | Sale rejected. Validation returned: “The amount received is not enough. The customer is short by KSh 2,180.96.” |

### Verified calculation

- Subtotal: (2 x KSh 850) + (1 x KSh 280) = KSh 1,980.00.
- Discount: 5% of KSh 1,980.00 = KSh 99.00.
- Taxable amount: KSh 1,881.00.
- VAT: 16% of KSh 1,881.00 = KSh 300.96.
- Total: KSh 2,181.96.
- Cash received: KSh 2,500.00.
- Change: KSh 318.04.

## Responsive and interface checks

The page layouts were tested using embedded browser viewports at 320, 360, 390, 414, 492, 768, 1,024, 1,280 and 1,440 CSS pixels. The menu, cart, checkout and generated receipt were checked. At the tested widths, document content width did not exceed the available viewport width; no horizontal page overflow was detected.

- Menu: single-column product cards on narrow phones, two columns on tablet layouts and three on desktop; horizontal category navigation remains scrollable; quantity and add buttons remain within the card.
- Cart: product image and details reflow into compact rows; the order summary moves below the basket on mobile and returns to a side-by-side layout on larger screens.
- Checkout: customer details and payment controls stack on phones; the order summary moves above the form; the receipt is constrained to the viewport and its amounts wrap on narrow screens.
- Featured menu: six items with arrow controls on larger screens, dots, timed rotation and touch swipe. The side arrows are hidden on the narrowest screens to keep the text clear; dots and swipe remain available.
- Cart special slider: three items with dot navigation, timed rotation and touch swipe.
- Both sliders respect the reduced-motion preference and pause automatic movement while the user is interacting.

The menu and cart screens were also opened in the actual Windows Forms/WebView2 host. The successful receipt and insufficient-cash states were captured from the actual WebView2 host after the VB.NET message bridge processed each transaction.

## Scope boundary

The Windows application calculates totals, validates the sale and creates the receipt in VB.NET. The menu catalogue and session sales are held in memory. The application does not connect to the production restaurant backend, a database, Render, Paystack, delivery quoting, rider assignment or the manager/rider dashboards. No real payment is charged.


## Isolated GitHub branch verification

The isolated branch `coursework/smartpos-standalone-dec-2026` was cloned from GitHub to a clean directory on 2 December 2026. The committed `smartpos-project/SMARTPOS.sln` restored its NuGet packages and built successfully using .NET SDK 10.0.403. The build completed with 1 MSB3277 WindowsBase reference warning and 0 errors. The sibling `smartpos-standalone` content was copied into the expected build-output `ui` folder. The desktop executable was then started from the branch's Release build using `dotnet run --no-build`.