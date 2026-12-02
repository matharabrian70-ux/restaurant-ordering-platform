Imports System
Imports System.Collections.Generic
Imports System.IO
Imports System.Text.Json
Imports System.Text.RegularExpressions
Imports Microsoft.Web.WebView2.Core
Imports Microsoft.Web.WebView2.WinForms

Public Class Form1
    Inherits Form

    Private ReadOnly Browser As New WebView2()
    Private ReadOnly Sales As New List(Of SaleRecord)()
    Private ReadOnly SessionClock As New System.Windows.Forms.Timer()
    Private ReadOnly TopBar As New Panel()
    Private ReadOnly BrandLabel As New Label()
    Private ReadOnly SessionLabel As New Label()
    Private ReadOnly ClockLabel As New Label()

    Private ReadOnly JsonOptions As New JsonSerializerOptions With {
        .PropertyNameCaseInsensitive = True,
        .PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    }

    Private Const VatRate As Decimal = 0.16D

    ' The Windows application keeps an authoritative in-memory price list.
    ' Values received from the web view are checked before calculation.
    Private ReadOnly ProductPrices As New Dictionary(Of String, Decimal) From {
        {"burger", 850D},
        {"chicken", 1100D},
        {"pizza", 1250D},
        {"fries", 450D},
        {"juice", 280D},
        {"cake", 500D}
    }

    Private ReadOnly ProductNames As New Dictionary(Of String, String) From {
        {"burger", "Smoky Savanna Burger"},
        {"chicken", "Peri-Peri Chicken"},
        {"pizza", "Garden Fire Pizza"},
        {"fries", "Loaded Savanna Fries"},
        {"juice", "Fresh Passion Juice"},
        {"cake", "Chocolate Fudge Cake"}
    }

    Public Sub New()
        InitializeComponent()

        Text = "SMARTPOS | Savanna Bites"
        StartPosition = FormStartPosition.CenterScreen
        MinimumSize = New Size(1024, 700)
        Size = New Size(1360, 900)
        WindowState = FormWindowState.Maximized
        BackColor = Color.FromArgb(245, 243, 237)
        Font = New Font("Segoe UI", 9.0F, FontStyle.Regular)

        ConfigureTopBar()

        Browser.Dock = DockStyle.None
        Browser.Anchor = AnchorStyles.Top Or AnchorStyles.Bottom Or AnchorStyles.Left Or AnchorStyles.Right
        Browser.DefaultBackgroundColor = Color.FromArgb(245, 243, 237)

        Controls.Add(Browser)
        Controls.Add(TopBar)
        TopBar.BringToFront()

        LayoutBrowser()
        AddHandler Resize, AddressOf Form1_Resize

        SessionClock.Interval = 1000
        AddHandler SessionClock.Tick, AddressOf SessionClock_Tick
        AddHandler Load, AddressOf Form1_Load
        AddHandler FormClosing, AddressOf Form1_FormClosing
    End Sub

    Private Sub LayoutBrowser()
        If Browser Is Nothing OrElse TopBar Is Nothing OrElse Not Controls.Contains(Browser) Then Return
        Browser.Bounds = New Rectangle(0, TopBar.Height, ClientSize.Width, Math.Max(0, ClientSize.Height - TopBar.Height))
    End Sub

    Private Sub Form1_Resize(sender As Object, e As EventArgs)
        LayoutBrowser()
    End Sub

    Private Sub ConfigureTopBar()
        TopBar.Dock = DockStyle.Top
        TopBar.Height = 48
        TopBar.BackColor = Color.FromArgb(21, 34, 24)
        TopBar.Padding = New Padding(18, 0, 18, 0)

        BrandLabel.AutoSize = True
        BrandLabel.Text = "◢  SAVANNA BITES   |   SMARTPOS"
        BrandLabel.ForeColor = Color.White
        BrandLabel.Font = New Font("Segoe UI Semibold", 10.5F, FontStyle.Bold)
        BrandLabel.Location = New Point(18, 14)

        SessionLabel.AutoSize = True
        SessionLabel.Text = "Session sales: 0"
        SessionLabel.ForeColor = Color.FromArgb(205, 219, 205)
        SessionLabel.Anchor = AnchorStyles.Top Or AnchorStyles.Right
        SessionLabel.Location = New Point(TopBar.Width - 220, 16)

        ClockLabel.AutoSize = True
        ClockLabel.ForeColor = Color.FromArgb(243, 198, 94)
        ClockLabel.Font = New Font("Segoe UI Semibold", 9.0F, FontStyle.Bold)
        ClockLabel.Anchor = AnchorStyles.Top Or AnchorStyles.Right
        ClockLabel.Location = New Point(TopBar.Width - 95, 16)

        AddHandler TopBar.Resize,
            Sub()
                SessionLabel.Location = New Point(Math.Max(300, TopBar.Width - 230), 16)
                ClockLabel.Location = New Point(Math.Max(TopBar.Width - 92, 500), 16)
            End Sub

        TopBar.Controls.Add(BrandLabel)
        TopBar.Controls.Add(SessionLabel)
        TopBar.Controls.Add(ClockLabel)
    End Sub

    Private Async Sub Form1_Load(sender As Object, e As EventArgs)
        Try
            Dim uiPath As String = Path.Combine(AppContext.BaseDirectory, "ui", "menu.html")
            If Not File.Exists(uiPath) Then
                File.WriteAllText(Path.Combine(AppContext.BaseDirectory, "startup-error.txt"), "Missing UI: " & uiPath)
                MessageBox.Show("The SMARTPOS user interface could not be found:" & Environment.NewLine & uiPath,
                                "SMARTPOS startup", MessageBoxButtons.OK, MessageBoxIcon.Error)
                Close()
                Return
            End If

            Dim userDataFolder As String = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "SavannaBitesSMARTPOS",
                "WebView2"
            )
            Directory.CreateDirectory(userDataFolder)

            Dim webEnvironment = Await CoreWebView2Environment.CreateAsync(Nothing, userDataFolder, Nothing)
            Await Browser.EnsureCoreWebView2Async(webEnvironment)

            Browser.CoreWebView2.Settings.IsStatusBarEnabled = False
            Browser.CoreWebView2.Settings.AreDefaultContextMenusEnabled = False
            Browser.CoreWebView2.Settings.IsZoomControlEnabled = True

            AddHandler Browser.CoreWebView2.WebMessageReceived, AddressOf Browser_WebMessageReceived

            Browser.CoreWebView2.SetVirtualHostNameToFolderMapping(
                "smartpos.local",
                Path.GetDirectoryName(uiPath),
                CoreWebView2HostResourceAccessKind.Allow
            )
            Browser.Source = New Uri("https://smartpos.local/menu.html")

            SessionClock.Start()
            SessionClock_Tick(Me, EventArgs.Empty)
            UpdateSessionCounter()
        Catch ex As Exception
            File.WriteAllText(Path.Combine(AppContext.BaseDirectory, "startup-error.txt"), ex.ToString())
            MessageBox.Show("SMARTPOS could not start the embedded browser." & Environment.NewLine & ex.Message,
                            "SMARTPOS startup", MessageBoxButtons.OK, MessageBoxIcon.Error)
        End Try
    End Sub

    Private Sub Browser_WebMessageReceived(sender As Object, e As CoreWebView2WebMessageReceivedEventArgs)
        Try
            Using doc As JsonDocument = JsonDocument.Parse(e.WebMessageAsJson)
                Dim root As JsonElement = doc.RootElement
                Dim messageType As String = GetString(root, "type", "")

                Select Case messageType
                    Case "calculate"
                        Dim items As List(Of PosItem) = ReadItems(root)
                        Dim promo As String = GetString(root, "promoCode", "")
                        Dim totals As Totals = CalculateTotals(items, promo)
                        PostToPage(New With {.type = "totalsUpdated", .totals = totals})

                    Case "completeSale"
                        CompleteSale(root)

                    Case "reset"
                        PostToPage(New With {
                            .type = "totalsUpdated",
                            .totals = CalculateTotals(New List(Of PosItem)(), "")
                        })

                    Case Else
                        PostToPage(New With {
                            .type = "validationError",
                            .message = "The requested action is not recognised."
                        })
                End Select
            End Using
        Catch ex As Exception
            PostToPage(New With {
                .type = "validationError",
                .message = "We could not process that action. Please check the order and try again."
            })
        End Try
    End Sub

    Private Function ReadItems(root As JsonElement) As List(Of PosItem)
        Dim result As New List(Of PosItem)()
        Dim itemsElement As JsonElement

        If Not root.TryGetProperty("items", itemsElement) OrElse itemsElement.ValueKind <> JsonValueKind.Array Then
            Return result
        End If

        For Each element As JsonElement In itemsElement.EnumerateArray()
            Dim item As New PosItem With {
                .Id = GetString(element, "id", ""),
                .Name = GetString(element, "name", "Menu item"),
                .Price = GetDecimal(element, "price"),
                .Qty = GetInteger(element, "qty")
            }

            If item.Qty < 1 OrElse item.Qty > 50 Then
                Throw New InvalidOperationException("Quantity must be between 1 and 50.")
            End If

            Dim approvedPrice As Decimal = 0D
            Dim approvedName As String = String.Empty

            If Not ProductPrices.TryGetValue(item.Id, approvedPrice) OrElse
               Not ProductNames.TryGetValue(item.Id, approvedName) Then
                Throw New InvalidOperationException("The selected menu item is not recognised.")
            End If

            If item.Price <> approvedPrice Then
                Throw New InvalidOperationException("The item price has changed. Please refresh the menu and try again.")
            End If

            item.Price = approvedPrice
            item.Name = approvedName
            result.Add(item)
        Next

        Return result
    End Function

    Private Function CalculateTotals(items As List(Of PosItem), promoCode As String) As Totals
        Dim subtotal As Decimal = 0D

        For Each item As PosItem In items
            subtotal += item.Price * item.Qty
        Next

        Dim discountRate As Decimal = 0D
        Select Case promoCode.Trim().ToUpperInvariant()
            Case "SAVANNA10"
                discountRate = 0.1D
            Case "STUDENT5"
                discountRate = 0.05D
        End Select

        Dim discount As Decimal = Decimal.Round(subtotal * discountRate, 2, MidpointRounding.AwayFromZero)
        Dim taxableAmount As Decimal = Math.Max(0D, subtotal - discount)
        Dim vat As Decimal = Decimal.Round(taxableAmount * VatRate, 2, MidpointRounding.AwayFromZero)
        Dim total As Decimal = taxableAmount + vat

        Return New Totals With {
            .Subtotal = subtotal,
            .Discount = discount,
            .Vat = vat,
            .Total = total,
            .DiscountRate = discountRate,
            .VatRate = VatRate
        }
    End Function

    Private Sub CompleteSale(root As JsonElement)
        Dim items As List(Of PosItem) = ReadItems(root)

        If items.Count = 0 Then
            SendError("Your order is empty. Add at least one item before completing the sale.")
            Return
        End If

        Dim customerName As String = GetString(root, "customerName", "").Trim()
        Dim phone As String = GetString(root, "phone", "").Trim()

        If customerName.Length < 2 OrElse customerName.Length > 60 Then
            SendError("Enter the customer's name (between 2 and 60 characters).")
            Return
        End If

        If Not Regex.IsMatch(phone, "^[0-9+()\s-]{9,15}$") Then
            SendError("Enter a valid phone number (9 to 15 characters).")
            Return
        End If

        Dim cashReceived As Decimal = GetDecimal(root, "cashReceived")
        If cashReceived <= 0D Then
            SendError("Cash received must be greater than zero.")
            Return
        End If

        Dim promoCode As String = GetString(root, "promoCode", "")
        Dim totals As Totals = CalculateTotals(items, promoCode)

        If cashReceived < totals.Total Then
            SendError("The amount received is not enough. The customer is short by " &
                      FormatMoney(totals.Total - cashReceived) & ".")
            Return
        End If

        Dim nowValue As DateTime = DateTime.Now
        Dim receipt As New SaleRecord With {
            .OrderId = "SB-" & nowValue.ToString("yyyyMMdd") & "-" & (Sales.Count + 1).ToString("0000"),
            .CreatedAt = nowValue.ToString("dd MMM yyyy, HH:mm:ss"),
            .CustomerName = customerName,
            .Phone = phone,
            .Items = items,
            .Subtotal = totals.Subtotal,
            .Discount = totals.Discount,
            .Vat = totals.Vat,
            .Total = totals.Total,
            .CashReceived = cashReceived,
            .Change = cashReceived - totals.Total,
            .Payment = "Cash"
        }

        Sales.Add(receipt)
        UpdateSessionCounter()
        PostToPage(New With {.type = "saleCompleted", .receipt = receipt})
        PostToPage(New With {.type = "salesCount", .value = Sales.Count})
    End Sub

    Private Sub SendError(message As String)
        PostToPage(New With {.type = "validationError", .message = message})
    End Sub

    Private Function GetString(element As JsonElement, propertyName As String, fallback As String) As String
        Dim value As JsonElement
        If element.TryGetProperty(propertyName, value) AndAlso value.ValueKind = JsonValueKind.String Then
            Return value.GetString()
        End If
        Return fallback
    End Function

    Private Function GetDecimal(element As JsonElement, propertyName As String) As Decimal
        Dim value As JsonElement
        If element.TryGetProperty(propertyName, value) Then
            If value.ValueKind = JsonValueKind.Number Then
                Return value.GetDecimal()
            End If

            If value.ValueKind = JsonValueKind.String Then
                Dim parsed As Decimal
                If Decimal.TryParse(value.GetString(), parsed) Then Return parsed
            End If
        End If
        Return 0D
    End Function

    Private Function GetInteger(element As JsonElement, propertyName As String) As Integer
        Dim value As JsonElement
        If element.TryGetProperty(propertyName, value) AndAlso value.ValueKind = JsonValueKind.Number Then
            Return value.GetInt32()
        End If
        Return 0
    End Function

    Private Sub PostToPage(payload As Object)
        If Browser.CoreWebView2 Is Nothing Then Return
        Dim json As String = JsonSerializer.Serialize(payload, JsonOptions)
        Browser.CoreWebView2.PostWebMessageAsJson(json)
    End Sub

    Private Sub UpdateSessionCounter()
        SessionLabel.Text = "Session sales: " & Sales.Count.ToString()
    End Sub

    Private Sub SessionClock_Tick(sender As Object, e As EventArgs)
        Dim nowValue As DateTime = DateTime.Now
        ClockLabel.Text = nowValue.ToString("ddd, dd MMM  |  HH:mm:ss")

        If Browser.CoreWebView2 IsNot Nothing Then
            PostToPage(New With {.type = "clock", .value = nowValue.ToString("HH:mm:ss")})
        End If
    End Sub

    Private Function FormatMoney(amount As Decimal) As String
        Return "KSh " & amount.ToString("N2")
    End Function

    Private Sub Form1_FormClosing(sender As Object, e As FormClosingEventArgs)
        SessionClock.Stop()
    End Sub

    Private Class PosItem
        Public Property Id As String = ""
        Public Property Name As String = ""
        Public Property Price As Decimal
        Public Property Qty As Integer
    End Class

    Private Class Totals
        Public Property Subtotal As Decimal
        Public Property Discount As Decimal
        Public Property Vat As Decimal
        Public Property Total As Decimal
        Public Property DiscountRate As Decimal
        Public Property VatRate As Decimal
    End Class

    Private Class SaleRecord
        Public Property OrderId As String = ""
        Public Property CreatedAt As String = ""
        Public Property CustomerName As String = ""
        Public Property Phone As String = ""
        Public Property Items As List(Of PosItem) = New List(Of PosItem)()
        Public Property Subtotal As Decimal
        Public Property Discount As Decimal
        Public Property Vat As Decimal
        Public Property Total As Decimal
        Public Property CashReceived As Decimal
        Public Property Change As Decimal
        Public Property Payment As String = "Cash"
    End Class
End Class