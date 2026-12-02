# SMARTPOS Quick Start

## Public browser preview
- [Menu](https://rawcdn.githack.com/matharabrian70-ux/restaurant-ordering-platform/0aea27257e75f1fdb145a68837c31a00a253afe1/smartpos-standalone/menu.html)
- [Basket](https://rawcdn.githack.com/matharabrian70-ux/restaurant-ordering-platform/0aea27257e75f1fdb145a68837c31a00a253afe1/smartpos-standalone/cart.html)
- [Checkout](https://rawcdn.githack.com/matharabrian70-ux/restaurant-ordering-platform/0aea27257e75f1fdb145a68837c31a00a253afe1/smartpos-standalone/checkout.html)

The first visit may show a raw.githack confirmation notice. Check the destination and select **Open the page**.

## Run on Windows
1. Install Visual Studio 2022, the .NET 10 SDK and Windows Desktop development tools.
2. Install Microsoft Edge WebView2 Runtime.
3. Open `SMARTPOS.sln`, restore NuGet packages and build Release.
4. Run from Visual Studio or use `run-smartpos.bat` after publishing.

## Demonstrate
1. Select two burgers and one passion juice; adjust quantity.
2. Open the basket and apply `STUDENT5`.
3. Enter the customer's name and phone in checkout.
4. Enter KSh 2,500 and complete the sale.
5. Show the receipt and KSh 318.04 change.
6. Repeat with KSh 1 cash to show insufficient-payment validation.
7. Start a new order.

Sample calculation: subtotal KSh 1,980.00; discount KSh 99.00; VAT KSh 300.96; total KSh 2,181.96; KSh 2,500 cash; KSh 318.04 change.
