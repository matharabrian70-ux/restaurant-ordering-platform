# SMARTPOS - Savanna Bites Point-of-Sale

**Course:** SCO 202 - Event-Driven Programming  
**Assignment topic:** Project 20 - Smart Restaurant Point-of-Sale System  
**Desktop implementation:** VB.NET Windows Forms + Microsoft Edge WebView2  
**Customer interface:** HTML, CSS and JavaScript

## Public browser preview

- [Menu](https://rawcdn.githack.com/matharabrian70-ux/restaurant-ordering-platform/0aea27257e75f1fdb145a68837c31a00a253afe1/smartpos-standalone/menu.html)
- [Basket](https://rawcdn.githack.com/matharabrian70-ux/restaurant-ordering-platform/0aea27257e75f1fdb145a68837c31a00a253afe1/smartpos-standalone/cart.html)
- [Checkout](https://rawcdn.githack.com/matharabrian70-ux/restaurant-ordering-platform/0aea27257e75f1fdb145a68837c31a00a253afe1/smartpos-standalone/checkout.html)

On the first visit, raw.githack may show a short HTML confirmation interstitial. Verify the displayed destination is this public GitHub repository and click **Open the page**. It is the static host's anti-abuse confirmation, not a POS screen.

## GitHub location

The full coursework copy is on `coursework/smartpos-standalone-dec-2026` in the repository `matharabrian70-ux/restaurant-ordering-platform`.

- `smartpos-project/` contains the VB.NET desktop source and this documentation.
- `smartpos-standalone/` contains the local customer pages, CSS, JavaScript and product photographs consumed by the desktop project.

The project file links to the sibling `smartpos-standalone` folder and copies its content to the desktop app's output under `ui/`.

## Windows setup

1. Use Windows 10 or later.
2. Install Visual Studio 2022 with the .NET 10 SDK and Windows Desktop development tools.
3. Install Microsoft Edge WebView2 Runtime.
4. Open `SMARTPOS.sln` in Visual Studio.
5. Restore NuGet packages and build Release.
6. Run the app from Visual Studio or use `run-smartpos.bat` after publishing.

## How to use it

1. Browse the food menu, search or use the category bar.
2. Tick an item's checkbox, set its quantity and click **Add to Order**.
3. Open the basket. Edit quantities or remove items.
4. Apply `STUDENT5` (5%) or `SAVANNA10` (10%).
5. Proceed to checkout and enter the customer's name and phone number.
6. Enter the cash received, confirm the order and click **COMPLETE SALE & GENERATE RECEIPT**.
7. Print the itemised receipt or start a new order.

### Sample transaction

Two Smoky Savanna Burgers at KSh 850 each and one Fresh Passion Juice at KSh 280:

- Subtotal: KSh 1,980.00
- `STUDENT5` discount: KSh 99.00
- VAT at 16% of the discounted KSh 1,881.00: KSh 300.96
- Total: KSh 2,181.96
- Cash received: KSh 2,500.00
- Change: KSh 318.04

The VAT rate is the coursework's calculation assumption, not a statutory invoice or tax compliance feature.

## Event-driven application design

The Windows Forms application hosts the local pages in WebView2. The browser sends structured messages requesting recalculation or submitting a sale. The VB.NET `WebMessageReceived` handler validates the message. It verifies product IDs against the in-memory menu and uses trusted VB.NET prices rather than accepting browser-supplied prices. It validates whole-number quantities from 1 to 50, customer name, phone number and the cash tendered. It then calculates subtotal, promotion discount, VAT and total.

When cash is insufficient, the VB.NET host returns a validation message and does not record the sale. A valid cash sale creates a receipt and is kept in the current session's in-memory sales list. A Windows Forms timer updates the session clock. The browser preview can use a JavaScript fallback without the desktop host; this is only for previewing the pages.

## Coursework isolation

This copy does not call Render, Paystack, the production database, delivery quoting, order dispatch, the Manager Dashboard, Rider Dashboard or Platform Control Centre. It does not charge a bank, M-Pesa or card account. The menu catalogue and sales are held in memory and are cleared when the Windows application closes.

## Build evidence

The Release build and Windows x64 publish completed with zero errors on 2 December 2026 using .NET SDK 10.0.403. The WebView2 package emits one MSB3277 WindowsBase reference-version warning; it did not prevent build, publish or runtime tests. See `TEST_EVIDENCE.md`.

## Package / hosting notes

The downloadable source package contains the editable VB.NET code, UI assets, documentation and editable report. It is not a self-contained portable installer; build it on Windows with .NET 10 and WebView2 installed. The static preview is a raw.githack commit-pinned CDN URL rather than a first-party GitHub Pages site. Render's static-site creation returned `billing_suspended`, and no Render service was created.

## Coursework report template

- [Editable Word report](docs/SMARTPOS_CAT1_CAT2_Report_EDITABLE.docx)
- [PDF copy](docs/SMARTPOS_CAT1_CAT2_Report_EDITABLE.pdf)

The title-page programme/group/member details are placeholders. Complete those fields and review the report against your group's actual work before submission.
