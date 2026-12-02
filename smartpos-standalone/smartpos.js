/* SMARTPOS - standalone Savanna Bites customer POS.
   The menu and checkout visuals are adapted from the restaurant ordering platform.
   No API, database, delivery, manager or rider service is called from this file. */
(() => {
  "use strict";

  const PRODUCTS = [
    {id:"burger",name:"Smoky Savanna Burger",category:"Mains",price:850,image:"images/burger.jpg",desc:"Char-grilled beef, smoky sauce, crisp lettuce and house pickles."},
    {id:"chicken",name:"Peri-Peri Chicken",category:"Mains",price:1100,image:"images/chicken.jpg",desc:"Flame-grilled chicken with our signature peri-peri glaze."},
    {id:"pizza",name:"Garden Fire Pizza",category:"Mains",price:1250,image:"images/pizza.jpg",desc:"Mozzarella, roasted peppers, mushrooms, herbs and chili oil."},
    {id:"fries",name:"Loaded Savanna Fries",category:"Sides",price:450,image:"images/fries.jpg",desc:"Crispy fries topped with house sauce and herbs."},
    {id:"juice",name:"Fresh Passion Juice",category:"Drinks",price:280,image:"images/juice.jpg",desc:"Fresh passion fruit juice served chilled."},
    {id:"cake",name:"Chocolate Fudge Cake",category:"Desserts",price:500,image:"images/cake.jpg",desc:"Rich chocolate cake with a smooth fudge finish."}
  ];
  const VAT_RATE = 0.16;
  const PROMOS = { SAVANNA10: 0.10, STUDENT5: 0.05 };
  const CART_KEY = "smartpos_cart";
  let currentTotals = null;
  let sessionSales = [];
  const isDesktopHost = !!(window.chrome && window.chrome.webview);

  const money = n => "KSh " + Number(n || 0).toLocaleString("en-KE",{minimumFractionDigits:2,maximumFractionDigits:2});
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const readCart = () => { try { const v=JSON.parse(sessionStorage.getItem(CART_KEY)||"[]"); return Array.isArray(v)?v:[]; } catch { return []; } };
  const saveCart = c => { sessionStorage.setItem(CART_KEY,JSON.stringify(c)); updateCount(); };
  const updateCount = () => { const q=readCart().reduce((s,x)=>s+Number(x.qty||0),0); document.querySelectorAll("#cart-count,#cart-count-mobile").forEach(el=>el.textContent=String(q)); };
  const productById = id => PRODUCTS.find(p=>p.id===id);
  const getFallbackTotals = (items, code) => {
    const subtotal=items.reduce((s,x)=>s+Number(x.price)*Number(x.qty),0);
    const rate=PROMOS[String(code||"").trim().toUpperCase()]||0;
    const discount=Math.round(subtotal*rate*100)/100;
    const taxable=Math.max(0,subtotal-discount);
    const vat=Math.round(taxable*VAT_RATE*100)/100;
    return {subtotal,discount,vat,total:taxable+vat,discountRate:rate,vatRate:VAT_RATE};
  };
  const postToHost = message => {
    if(isDesktopHost) window.chrome.webview.postMessage(message);
    else if(message.type==="calculate") smartposReceive({type:"totalsUpdated",totals:getFallbackTotals(message.items||[],message.promoCode)});
    else if(message.type==="completeSale") completeInBrowser(message);
    else if(message.type==="reset") currentTotals=null;
  };
  const requestTotals = (items,code) => postToHost({type:"calculate",items:items.map(x=>({id:x.id,name:x.name,price:Number(x.price),qty:Number(x.qty)})),promoCode:code||""});
  window.smartposReceive = message => {
    if(!message || !message.type) return;
    if(message.type==="totalsUpdated"){
      currentTotals=message.totals||null;
      updateTotalsOnPage(currentTotals);
    } else if(message.type==="validationError"){
      const submitButton=document.getElementById("complete-sale-button");
      if(submitButton){submitButton.disabled=false;submitButton.textContent="COMPLETE SALE & GENERATE RECEIPT";}
      showCheckoutError(message.message||"Please check the details and try again.");
      document.getElementById("checkout-error")?.scrollIntoView({behavior:"smooth",block:"center"});
    } else if(message.type==="saleCompleted"){
      showReceipt(message.receipt);
    } else if(message.type==="clock"){
      document.querySelectorAll("[data-smartpos-clock]").forEach(x=>x.textContent=message.value);
    } else if(message.type==="salesCount"){
      const el=document.querySelector("[data-sales-count]");
      if(el) el.textContent=String(message.value);
    }
  };
  // In the Windows application, WebView2 delivers authoritative VB.NET results here.
  if(window.chrome && window.chrome.webview){
    window.chrome.webview.addEventListener("message",event=>{
      window.smartposReceive(event.data);
    });
  }
  const ensureCartShape = () => readCart().filter(x=>productById(x.id)).map(x=>({id:x.id,name:productById(x.id).name,price:productById(x.id).price,image:productById(x.id).image,desc:productById(x.id).desc,qty:Math.max(1,Math.min(50,parseInt(x.qty,10)||1))}));

  let activeCategoryId="all";
  let categoryScrollBound=false;
  function setActiveMenuCategory(id,scrollActive=false){
    activeCategoryId=id||"all";
    document.querySelectorAll("[data-menu-category-nav]").forEach(button=>{
      const active=button.dataset.menuCategoryNav===activeCategoryId;
      button.classList.toggle("active",active);
      button.setAttribute("aria-current",active?"true":"false");
      if(active&&scrollActive)button.scrollIntoView({behavior:"smooth",block:"nearest",inline:"center"});
    });
  }
  function syncMenuCategoryFromScroll(){
    const grid=document.getElementById("menu-grid");
    const bar=document.getElementById("menu-category-bar");
    if(!grid||!bar)return;
    const sections=[...grid.querySelectorAll("[data-menu-category-section]")];
    if(!sections.length){setActiveMenuCategory("all");return;}
    const gridTop=grid.getBoundingClientRect().top+window.scrollY;
    if(window.scrollY<gridTop-160){setActiveMenuCategory("all");return;}
    const threshold=bar.getBoundingClientRect().bottom+34;
    let current=sections[0].dataset.menuCategorySection;
    sections.forEach(section=>{
      if(section.getBoundingClientRect().top<=threshold)current=section.dataset.menuCategorySection;
    });
    setActiveMenuCategory(current);
  }
  function bindMenuCategoryNavigation(){
    if(!categoryScrollBound){
      let scheduled=false;
      window.addEventListener("scroll",()=>{
        if(scheduled)return;
        scheduled=true;
        requestAnimationFrame(()=>{scheduled=false;syncMenuCategoryFromScroll();});
      },{passive:true});
      window.addEventListener("resize",syncMenuCategoryFromScroll,{passive:true});
      categoryScrollBound=true;
    }
    document.querySelectorAll("[data-menu-category-nav]").forEach(button=>{
      button.addEventListener("click",()=>{
        const id=button.dataset.menuCategoryNav;
        if(id==="all"){
          document.querySelectorAll("[data-menu-product-card]").forEach(card=>card.style.display="");
          setActiveMenuCategory("all",true);
          document.getElementById("menu-grid")?.scrollIntoView({behavior:"smooth",block:"start"});
          return;
        }
        if(id==="today-special"){
          document.querySelectorAll("[data-menu-product-card]").forEach(card=>{
            card.style.display=card.querySelector(".smartpos-fresh-badge")?"":"none";
          });
          setActiveMenuCategory(id,true);
          return;
        }
        document.querySelectorAll("[data-menu-product-card]").forEach(card=>card.style.display="");
        const section=[...document.querySelectorAll("[data-menu-category-section]")].find(node=>node.dataset.menuCategorySection===id);
        if(section){
          setActiveMenuCategory(id,true);
          section.scrollIntoView({behavior:"smooth",block:"start"});
        }
      });
    });
    syncMenuCategoryFromScroll();
  }

  function renderMenu(){
    const grid=document.getElementById("menu-grid"); if(!grid) return;
    const nav=document.getElementById("menu-category-nav");
    const cats=[...new Set(PRODUCTS.map(p=>p.category))];
    if(nav) nav.innerHTML='<button type="button" class="menu-category-pill active" data-menu-category-nav="all">All</button>'+cats.map(c=>'<button type="button" class="menu-category-pill" data-menu-category-nav="'+esc(c)+'">'+esc(c)+'</button>').join("")+'<button type="button" class="menu-category-pill" data-menu-category-nav="today-special">Today&#39;s Special</button>';
    grid.innerHTML=cats.map(cat=>{
      const items=PRODUCTS.filter(p=>p.category===cat);
      return '<section class="menu-category-section" data-menu-category-section="'+esc(cat)+'"><div class="menu-category-heading"><span class="eyebrow">MENU CATEGORY</span><h2>'+esc(cat)+'</h2><button type="button" class="menu-view-all" data-view-category="'+esc(cat)+'">View all <span>&rarr;</span></button></div><div class="menu-category-products">'+items.map(p=>'<article class="signature-menu-card" data-menu-product-card data-product-name="'+esc(p.name+" "+p.desc)+'"><div class="signature-menu-photo"><img src="'+esc(p.image)+'" alt="'+esc(p.name)+'" loading="lazy"><div class="signature-menu-image-top">'+(p.id==="chicken" ? '<span class="smartpos-fresh-badge">FRESH TODAY</span>' : '')+'<button type="button" class="signature-favorite" data-fav="'+p.id+'" aria-label="Save '+esc(p.name)+'">&#9825;</button></div></div><div class="signature-menu-body"><div class="signature-menu-copy"><h3>'+esc(p.name)+'</h3><p class="signature-description">'+esc(p.desc)+'</p><div class="signature-meta"><strong class="signature-price">'+money(p.price)+'</strong></div></div><div class="signature-menu-actions"><label class="smartpos-select"><input type="checkbox" data-select="'+p.id+'"><span>Select</span></label><div class="smartpos-qty"><button type="button" class="quantity-mini" data-minus="'+p.id+'" aria-label="Reduce quantity">-</button><input class="quantity-mini-value" type="number" min="1" max="50" step="1" value="1" data-qty="'+p.id+'" aria-label="Quantity for '+esc(p.name)+'"><button type="button" class="quantity-mini" data-plus="'+p.id+'" aria-label="Increase quantity">+</button></div><button type="button" class="signature-add-btn" data-add="'+p.id+'"><span class="signature-add-icon">+</span><span>Add to Order</span></button></div></div></article>').join("")+'</div></section>';
    }).join("");
    const hero=document.getElementById("menu-special-hero");
    if(hero){
      const img=hero.querySelector(".menu-special-bg");
      const title=hero.querySelector("[data-hero-title]");
      const desc=hero.querySelector("[data-hero-desc]");
      if(img) img.src=PRODUCTS[1].image;
      if(title) title.innerHTML='Juicy <em>Peri-Peri Chicken</em>';
      if(desc) desc.textContent="Flame-grilled, full of flavour and made fresh to order.";
      const order=hero.querySelector("[data-hero-order]");
      if(order) order.addEventListener("click",()=>{const check=document.querySelector('[data-select="chicken"]');if(check)check.checked=true;document.querySelector('[data-add="chicken"]')?.click();});
    }
    bindMenuCategoryNavigation();
    document.querySelectorAll("[data-view-category]").forEach(b=>b.addEventListener("click",()=>{
      const section=document.querySelector('[data-menu-category-section="'+CSS.escape(b.dataset.viewCategory)+'"]');
      if(section){setActiveMenuCategory(b.dataset.viewCategory,true);section.scrollIntoView({behavior:"smooth",block:"start"});}
    }));
    document.querySelectorAll("[data-fav]").forEach(b=>b.addEventListener("click",()=>{b.classList.toggle("active");b.textContent=b.classList.contains("active")?String.fromCharCode(9829):String.fromCharCode(9825);}));
    document.querySelectorAll("[data-minus]").forEach(b=>b.addEventListener("click",()=>changeMenuQty(b.dataset.minus,-1)));
    document.querySelectorAll("[data-plus]").forEach(b=>b.addEventListener("click",()=>changeMenuQty(b.dataset.plus,1)));
    document.querySelectorAll("[data-add]").forEach(b=>b.addEventListener("click",()=>addMenuItem(b.dataset.add)));
    const search=document.getElementById("menu-search-input");
    if(search) search.addEventListener("input",()=>{const q=search.value.trim().toLowerCase();document.querySelectorAll("[data-menu-product-card]").forEach(c=>c.style.display=!q||c.dataset.productName.toLowerCase().includes(q)?"":"none");});
    updateCount();
  }
  function changeMenuQty(id,delta){
    const input=document.querySelector('[data-qty="'+CSS.escape(id)+'"]'); if(!input) return;
    const n=Math.max(1,Math.min(50,(parseInt(input.value,10)||1)+delta)); input.value=String(n);
  }

  /* Original repository hero carousel behaviour, adapted to a fully local POS.
     It keeps the arrows, dots, six-second auto-slide, pause-on-hover and swipe. */
  const HERO_PRODUCT_ORDER=["chicken","burger","pizza","cake","fries","juice"];
  const HERO_HEADLINES={
    chicken:["Juicy","Peri-Peri Chicken"],
    burger:["Smoky","Savanna Burger"],
    pizza:["Garden","Fire Pizza"],
    cake:["Rich","Chocolate Fudge Cake"],
    fries:["Loaded","Savanna Fries"],
    juice:["Fresh","Passion Juice"]
  };
  let heroItems=[],heroIndex=0,heroTimer=null,heroStartX=null,heroBound=false;
  let cartHeroItems=[],cartHeroIndex=0,cartHeroTimer=null,cartHeroBound=false,cartHeroStartX=null;
  function renderMenuHero(){
    const hero=document.getElementById("menu-special-hero");
    if(!hero)return;
    heroItems=HERO_PRODUCT_ORDER.map(productById).filter(Boolean);
    if(!heroItems.length)return;
    const img=hero.querySelector(".menu-special-bg");
    const title=hero.querySelector("[data-hero-title]");
    const desc=hero.querySelector("[data-hero-desc]");
    const dots=hero.querySelector("[data-hero-dots]");
    const paint=()=>{
      const item=heroItems[heroIndex];
      if(img){
        img.classList.add("changing");
        img.onload=()=>img.classList.remove("changing");
        img.onerror=()=>img.classList.remove("changing");
        img.src=item.image;
        img.alt=item.name;
      }
      if(title){
        const headline=HERO_HEADLINES[item.id]||["Fresh",item.name];
        title.innerHTML=esc(headline[0])+" <em>"+esc(headline[1])+"</em>";
      }
      if(desc)desc.textContent=item.desc;
      if(dots){
        dots.innerHTML=heroItems.map((_,index)=>
          '<button type="button" class="'+(index===heroIndex?'active':'')+'" data-hero-dot="'+index+'" aria-label="Show menu highlight '+(index+1)+'" aria-pressed="'+(index===heroIndex?'true':'false')+'"></button>'
        ).join("");
      }
    };
    const restart=()=>{
      if(heroTimer)clearInterval(heroTimer);
      heroTimer=null;
      if(heroItems.length>1&&!document.hidden&&hero.dataset.paused!=="true"&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
        heroTimer=setInterval(()=>{heroIndex=(heroIndex+1)%heroItems.length;paint();},5600);
      }
    };
    const goTo=(index)=>{
      heroIndex=(index+heroItems.length)%heroItems.length;
      paint();restart();
    };
    if(!heroBound){
      heroBound=true;
      hero.addEventListener("click",event=>{
        const dot=event.target.closest("[data-hero-dot]");
        if(dot){goTo(Number(dot.dataset.heroDot)||0);return;}
        if(event.target.closest("[data-hero-prev]")){goTo(heroIndex-1);return;}
        if(event.target.closest("[data-hero-next]")){goTo(heroIndex+1);return;}
        if(event.target.closest("[data-hero-order]")){
          const item=heroItems[heroIndex];
          const checkbox=document.querySelector('[data-select="'+CSS.escape(item.id)+'"]');
          if(checkbox)checkbox.checked=true;
          document.querySelector('[data-add="'+CSS.escape(item.id)+'"]')?.click();
        }
      });
      hero.addEventListener("pointerenter",()=>{hero.dataset.paused="true";restart();});
      hero.addEventListener("pointerleave",()=>{hero.dataset.paused="false";restart();});
      hero.addEventListener("focusin",()=>{hero.dataset.paused="true";restart();});
      hero.addEventListener("focusout",()=>{hero.dataset.paused="false";restart();});
      hero.addEventListener("touchstart",event=>{
        heroStartX=event.changedTouches?.[0]?.clientX??null;
      },{passive:true});
      hero.addEventListener("touchend",event=>{
        const endX=event.changedTouches?.[0]?.clientX;
        if(heroStartX!==null&&Number.isFinite(endX)){
          const delta=endX-heroStartX;
          if(Math.abs(delta)>45)goTo(heroIndex+(delta<0?1:-1));
        }
        heroStartX=null;
      },{passive:true});
      document.addEventListener("visibilitychange",restart);
    }
    paint();restart();
  }

  /* Matching local promo slider for the cart page, following the repository's
     original cart-special-hero component without making a menu API request. */
  function renderCartHero(){
    const hero=document.getElementById("cart-special-hero");
    if(!hero)return;
    cartHeroItems=["chicken","burger","pizza"].map(productById).filter(Boolean);
    if(!cartHeroItems.length)return;
    const img=hero.querySelector(".cart-special-image");
    const name=hero.querySelector("[data-special-name]");
    const desc=hero.querySelector("[data-special-desc]");
    const dots=hero.querySelector("[data-special-dots]");
    const paint=()=>{
      const item=cartHeroItems[cartHeroIndex];
      if(img){
        img.classList.add("is-changing");
        img.onload=()=>img.classList.remove("is-changing");
        img.onerror=()=>img.classList.remove("is-changing");
        img.src=item.image;img.alt=item.name;
      }
      if(name)name.textContent=item.name;
      if(desc)desc.textContent=item.desc;
      if(dots)dots.innerHTML=cartHeroItems.map((_,index)=>
        '<button type="button" class="'+(index===cartHeroIndex?'active':'')+'" data-special-dot="'+index+'" aria-label="Show cart special '+(index+1)+'" aria-pressed="'+(index===cartHeroIndex?'true':'false')+'"></button>'
      ).join("");
    };
    const restart=()=>{
      if(cartHeroTimer)clearInterval(cartHeroTimer);
      cartHeroTimer=null;
      if(cartHeroItems.length>1&&!document.hidden&&hero.dataset.paused!=="true"&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
        cartHeroTimer=setInterval(()=>{cartHeroIndex=(cartHeroIndex+1)%cartHeroItems.length;paint();},6000);
      }
    };
    if(!cartHeroBound){
      cartHeroBound=true;
      hero.addEventListener("click",event=>{
        const dot=event.target.closest("[data-special-dot]");
        if(!dot)return;
        cartHeroIndex=(Number(dot.dataset.specialDot)||0)%cartHeroItems.length;
        paint();restart();
      });
      hero.addEventListener("pointerenter",()=>{hero.dataset.paused="true";restart();});
      hero.addEventListener("pointerleave",()=>{hero.dataset.paused="false";restart();});
      hero.addEventListener("touchstart",event=>{cartHeroStartX=event.changedTouches?.[0]?.clientX??null;},{passive:true});
      hero.addEventListener("touchend",event=>{const endX=event.changedTouches?.[0]?.clientX;if(cartHeroStartX!==null&&Number.isFinite(endX)&&Math.abs(endX-cartHeroStartX)>45){cartHeroIndex=(cartHeroIndex+(endX<cartHeroStartX?1:-1)+cartHeroItems.length)%cartHeroItems.length;paint();restart();}cartHeroStartX=null;},{passive:true});
      document.addEventListener("visibilitychange",restart);
    }
    paint();restart();
  }

  function addMenuItem(id){
    const p=productById(id); if(!p) return;
    const check=document.querySelector('[data-select="'+CSS.escape(id)+'"]');
    const qtyInput=document.querySelector('[data-qty="'+CSS.escape(id)+'"]');
    if(check && !check.checked){showToast("Select the item checkbox before adding it to your order.");check.focus();return;}
    const enteredQty=Number(qtyInput?.value);
    if(!Number.isInteger(enteredQty)||enteredQty<1||enteredQty>50){
      showToast("Please enter a whole-number quantity from 1 to 50.");
      qtyInput?.focus();
      return;
    }
    const qty=enteredQty;
    const cart=ensureCartShape(); const existing=cart.find(x=>x.id===id);
    if(existing) existing.qty=Math.min(50,existing.qty+qty);
    else cart.push({id:p.id,name:p.name,price:p.price,image:p.image,desc:p.desc,qty});
    saveCart(cart);
    if(check) check.checked=false;
    if(qtyInput) qtyInput.value="1";
    showToast(p.name+" added to your order.");
  }
  function renderCart(){
    const el=document.getElementById("cart-view"); if(!el) return;
    const cart=ensureCartShape(); saveCart(cart);
    if(!cart.length){
      el.innerHTML='<div class="cart-empty-premium"><div class="cart-empty-icon">+</div><p class="eyebrow">YOUR ORDER</p><h1>Your basket is empty.</h1><p>Take a look through the menu and choose something fresh. Your order will appear here.</p><a class="cart-premium-btn" href="menu.html">Explore the menu <span>&rarr;</span></a></div>';
      return;
    }
    const subtotal=cart.reduce((s,x)=>s+x.price*x.qty,0);
    const promo=readPromo();
    const t=getFallbackTotals(cart.map(x=>({id:x.id,name:x.name,price:x.price,qty:x.qty})),promo);
    el.innerHTML='<div class="cart-layout-premium"><section class="cart-items-panel"><div class="cart-section-head"><div><p class="eyebrow">YOUR SELECTION</p><h1>Your order.</h1><p class="cart-subtitle">A quick check before you head to checkout.</p></div><button class="clear-cart-btn" type="button" data-clear>X Clear order</button></div><div class="cart-items-list">'+cart.map((x,i)=>'<article class="cart-item-premium"><img src="'+esc(x.image)+'" alt="'+esc(x.name)+'"><div class="cart-item-premium-main"><div><h3>'+esc(x.name)+'</h3><p>'+esc(x.desc)+'</p><strong>'+money(x.price)+' each</strong></div><div class="cart-item-premium-actions"><div class="quantity-control"><button type="button" data-cart-minus="'+i+'" aria-label="Decrease quantity">-</button><input type="number" min="1" max="50" step="1" value="'+x.qty+'" data-cart-qty="'+i+'" aria-label="Quantity"><button type="button" data-cart-plus="'+i+'" aria-label="Increase quantity">+</button></div><button class="remove-premium" type="button" data-remove="'+i+'">Remove</button></div></div></article>').join("")+'</div><a class="back-menu-link" href="menu.html">&larr; Continue browsing</a></section><aside class="cart-summary-premium"><div class="summary-top"><p class="eyebrow">ORDER SUMMARY</p><h2>Almost there.</h2></div><div class="summary-row-premium"><span>Subtotal</span><strong data-total="subtotal">'+money(t.subtotal)+'</strong></div><div class="summary-row-premium"><span>Discount</span><strong data-total="discount">- '+money(t.discount)+'</strong></div><div class="summary-row-premium"><span>VAT (16%)</span><strong data-total="vat">'+money(t.vat)+'</strong></div><div class="summary-total-premium"><span>Estimated total</span><strong data-total="total">'+money(t.total)+'</strong></div><div class="promo-field"><span>*</span><input id="cart-promo" placeholder="Promo code" value="'+esc(promo)+'" maxlength="20"><button type="button" data-apply-cart-promo>Apply</button></div><a class="cart-checkout-btn" href="checkout.html">Continue to checkout <span>&rarr;</span></a><div class="cart-assurances"><div><span>OK</span><strong>Freshly prepared</strong></div><div><span>&#9825;</span><strong>Easy ordering</strong></div><div><span>&bull;</span><strong>Clear pricing</strong></div></div></aside></div>';
    document.querySelectorAll("[data-cart-minus]").forEach(b=>b.addEventListener("click",()=>changeCartQty(Number(b.dataset.cartMinus),-1)));
    document.querySelectorAll("[data-cart-plus]").forEach(b=>b.addEventListener("click",()=>changeCartQty(Number(b.dataset.cartPlus),1)));
    document.querySelectorAll("[data-cart-qty]").forEach(i=>i.addEventListener("change",()=>setCartQty(Number(i.dataset.cartQty),i.value)));
    document.querySelectorAll("[data-remove]").forEach(b=>b.addEventListener("click",()=>{const c=ensureCartShape();c.splice(Number(b.dataset.remove),1);saveCart(c);renderCart();}));
    document.querySelector("[data-clear]")?.addEventListener("click",clearOrder);
    document.querySelector("[data-apply-cart-promo]")?.addEventListener("click",()=>{const code=document.getElementById("cart-promo").value.trim().toUpperCase();if(code&&!PROMOS[code]){showToast("That promo code is not recognised.");return;}savePromo(code);renderCart();showToast(code?"Discount applied.":"Promo removed.");});
    requestTotals(cart,promo);
  }
  function changeCartQty(i,delta){const c=ensureCartShape();if(!c[i])return;c[i].qty=Math.max(1,Math.min(50,c[i].qty+delta));saveCart(c);renderCart();}
  function setCartQty(i,value){const c=ensureCartShape();if(!c[i])return;const n=Number(value);if(!Number.isInteger(n)||n<1||n>50){showToast("Quantity must be a whole number between 1 and 50.");renderCart();return;}c[i].qty=n;saveCart(c);renderCart();}
  function readPromo(){return sessionStorage.getItem("smartpos_promo")||"";}
  function savePromo(code){if(code)sessionStorage.setItem("smartpos_promo",code);else sessionStorage.removeItem("smartpos_promo");}
  function clearOrder(){sessionStorage.removeItem(CART_KEY);savePromo("");saveCart([]);postToHost({type:"reset"});renderCart();showToast("Order cleared. You can start again.");}
  function showToast(text){
    let el=document.getElementById("smartpos-toast");if(!el){el=document.createElement("div");el.id="smartpos-toast";el.className="smartpos-toast";document.body.appendChild(el);}
    el.textContent=text;el.classList.add("show");clearTimeout(el._timer);el._timer=setTimeout(()=>el.classList.remove("show"),2600);
  }
  function updateTotalsOnPage(t){
    if(!t) return;
    ["subtotal","discount","vat","total"].forEach(k=>document.querySelectorAll('[data-total="'+k+'"]').forEach(el=>el.textContent=(k==="discount"?"- ":"")+money(t[k])));
    const due=document.getElementById("cash-due");if(due)due.textContent=money(t.total);
  }
  function showCheckoutError(text){const el=document.getElementById("checkout-error");if(el)el.textContent=text;else showToast(text);}
  function renderCheckout(){
    const el=document.getElementById("checkout-view");if(!el)return;
    const cart=ensureCartShape();
    if(!cart.length){el.innerHTML='<div class="checkout-empty"><h2>Your order is empty.</h2><p>Choose your meal from the menu to get started.</p><a class="btn" href="menu.html">Browse the menu</a></div>';return;}
    const promo=readPromo();
    const t=getFallbackTotals(cart,promo);
    el.innerHTML='<div class="checkout-shell"><section class="checkout-hero"><div><p class="checkout-kicker">CHECKOUT</p><h1>Complete your order.</h1><p>Review your order, confirm your details and enter the cash received at the counter.</p></div><div class="checkout-trust-chip"><b>✓</b> Freshly prepared with care</div></section><div class="checkout-progress"><div class="checkout-progress-item active"><span>Your order</span></div><div class="checkout-progress-item active"><span>Your details</span></div><div class="checkout-progress-item active"><span>Payment</span></div></div><div class="checkout-columns"><div class="checkout-main"><section class="checkout-card"><div class="checkout-card-head"><div><p class="checkout-kicker">YOUR DETAILS</p><h2>Who is placing the order?</h2><p>These details will appear on your receipt.</p></div></div><form id="checkout-form"><div class="checkout-fields"><div class="checkout-field"><label for="customer-name">Full name</label><input id="customer-name" required maxlength="60" autocomplete="name" placeholder="Customer name"></div><div class="checkout-field"><label for="customer-phone">Phone number</label><input id="customer-phone" required maxlength="15" inputmode="tel" autocomplete="tel" placeholder="07xx xxx xxx"></div></div></section><section class="checkout-card"><div class="checkout-card-head"><div><p class="checkout-kicker">PAYMENT</p><h2>Cash payment</h2><p>Enter the amount received and the system will calculate the change.</p></div></div><div class="checkout-payment-grid"><label class="checkout-payment"><input type="radio" name="payment" value="Cash" checked><span class="checkout-payment-card"><span class="checkout-payment-icon">KSh</span><span class="checkout-payment-copy"><strong>Cash at counter</strong><small>Please have the payment ready when collecting your order.</small></span><span class="checkout-payment-check">✓</span></span></label></div><div class="checkout-fields smartpos-cash-fields"><div class="checkout-field"><label for="cash-received">Cash received (KSh)</label><input id="cash-received" type="number" min="0" step="0.01" required inputmode="decimal" placeholder="Enter amount received"></div><div class="checkout-field"><label>Amount due</label><div class="smartpos-amount-due" id="cash-due">'+money(t.total)+'</div></div></div><p class="checkout-field-help" style="margin-top:12px">Enter the amount received to calculate the customer’s change.</p><div class="checkout-legal"><label class="checkout-check"><input id="confirm-order" type="checkbox" required><span>I have checked the order and confirm that the details above are correct.</span></label></div><div class="checkout-actions"><button type="submit" class="checkout-primary" id="complete-sale-button">COMPLETE SALE & GENERATE RECEIPT</button></div><p id="checkout-error" class="checkout-error" aria-live="polite"></p></section></form></div><aside class="checkout-summary"><section class="checkout-card checkout-summary-card"><div class="checkout-summary-top"><p class="checkout-summary-label">YOUR ORDER</p><div class="checkout-summary-title"><h2>Order summary</h2><a href="menu.html">Edit</a></div></div><div class="checkout-items">'+cart.map(x=>'<article class="checkout-item"><div class="checkout-item-thumb"><img src="'+esc(x.image)+'" alt=""></div><div class="checkout-item-copy"><strong>'+esc(x.name)+'</strong><small>'+x.qty+' x '+money(x.price)+'</small></div><span class="checkout-item-price">'+money(x.price*x.qty)+'</span></article>').join("")+'</div><div class="checkout-totals"><div class="checkout-total-row"><span>Subtotal</span><strong data-total="subtotal">'+money(t.subtotal)+'</strong></div><div class="checkout-total-row"><span>Discount</span><strong data-total="discount">- '+money(t.discount)+'</strong></div><div class="checkout-total-row"><span>VAT (16%)</span><strong data-total="vat">'+money(t.vat)+'</strong></div><div class="checkout-total-row final"><span>Total</span><strong data-total="total">'+money(t.total)+'</strong></div></div><div class="checkout-route">Collection at the Savanna Bites counter. Please keep your receipt when collecting your order.</div><div class="checkout-trust"><div><b>✓</b>Order reviewed</div><div><b>₭</b>Cash payment</div><div><b>★</b>Made fresh</div></div></section></aside></div><section id="receipt-panel" class="smartpos-receipt-panel" hidden></section></div>';
    const form=document.getElementById("checkout-form");
    const cash=document.getElementById("cash-received");
    const sendPreview=()=>requestTotals(cart,readPromo());
    sendPreview();
    cash?.addEventListener("input",()=>{if(cash.value!==""&&Number(cash.value)<0)cash.value="";});
    form?.addEventListener("submit",e=>{
      e.preventDefault();
      const name=document.getElementById("customer-name").value.trim();
      const phone=document.getElementById("customer-phone").value.trim();
      const tender=Number(cash.value);
      if(name.length<2){showCheckoutError("Please enter the customer's full name.");document.getElementById("customer-name").focus();return;}
      if(!/^[0-9+()\s-]{9,15}$/.test(phone)){showCheckoutError("Enter a valid phone number (9 to 15 characters).");document.getElementById("customer-phone").focus();return;}
      if(!Number.isFinite(tender)||tender<=0){showCheckoutError("Enter a valid cash amount greater than zero.");cash.focus();return;}
      if(!document.getElementById("confirm-order").checked){showCheckoutError("Please confirm that you have checked the order.");return;}
      const submitButton=document.getElementById("complete-sale-button");
      submitButton.disabled=true;
      submitButton.textContent="GENERATING RECEIPT...";
      postToHost({type:"completeSale",customerName:name,phone:phone,cashReceived:tender,promoCode:readPromo(),items:cart.map(x=>({id:x.id,name:x.name,price:x.price,qty:x.qty}))});
      if(!isDesktopHost){submitButton.disabled=false;submitButton.textContent="COMPLETE SALE & GENERATE RECEIPT";}
    });
  }
  function completeInBrowser(message){
    const items=message.items||[];
    const totals=getFallbackTotals(items,message.promoCode);
    const cash=Number(message.cashReceived);
    if(cash<totals.total){smartposReceive({type:"validationError",message:"The amount received is not enough. The balance is "+money(totals.total-cash)+"."});document.getElementById("complete-sale-button")?.removeAttribute("disabled");return;}
    const receipt={orderId:"SB-"+new Date().toISOString().replace(/\D/g,"").slice(0,14),createdAt:new Date().toLocaleString("en-KE"),customerName:message.customerName,phone:message.phone,items,subtotal:totals.subtotal,discount:totals.discount,vat:totals.vat,total:totals.total,cashReceived:cash,change:cash-totals.total,payment:"Cash"};
    sessionSales.push(receipt);
    smartposReceive({type:"saleCompleted",receipt});
  }
  function showReceipt(r){
    if(!r)return;
    const panel=document.getElementById("receipt-panel");
    if(!panel)return;
    const rows=(r.items||[]).map(x=>'<div class="smartpos-receipt-row"><span>'+esc(x.qty)+' x '+esc(x.name)+'</span><strong>'+money(Number(x.price)*Number(x.qty))+'</strong></div>').join("");
    panel.hidden=false;
    const shell=panel.closest(".checkout-shell");
    shell?.classList.add("receipt-issued");
    panel.innerHTML='<div class="smartpos-receipt"><div class="smartpos-receipt-head"><span class="smartpos-receipt-mark">S</span><p class="eyebrow">SAVANNA BITES</p><h2>Thank you for your order.</h2><p>Sales receipt &middot; Cash payment</p></div><div class="smartpos-receipt-meta"><div><span>Receipt number</span><strong>'+esc(r.orderId)+'</strong></div><div><span>Date and time</span><strong>'+esc(r.createdAt)+'</strong></div><div><span>Customer</span><strong>'+esc(r.customerName)+'</strong></div><div><span>Phone</span><strong>'+esc(r.phone)+'</strong></div></div><div class="smartpos-receipt-items">'+rows+'</div><div class="smartpos-receipt-totals"><div><span>Subtotal</span><strong>'+money(r.subtotal)+'</strong></div><div><span>Discount</span><strong>- '+money(r.discount)+'</strong></div><div><span>VAT (16%)</span><strong>'+money(r.vat)+'</strong></div><div class="grand"><span>Total paid</span><strong>'+money(r.total)+'</strong></div><div><span>Cash received</span><strong>'+money(r.cashReceived)+'</strong></div><div class="grand"><span>Change</span><strong>'+money(r.change)+'</strong></div></div><p class="smartpos-receipt-thanks">We appreciate your visit. Fresh food, great moments.</p><div class="smartpos-receipt-actions"><button type="button" class="checkout-primary" data-print>PRINT RECEIPT</button><button type="button" class="smartpos-reset-btn" data-new-order>START A NEW ORDER</button></div></div>';
    sessionStorage.removeItem(CART_KEY);
    savePromo("");
    updateCount();
    panel.scrollIntoView({behavior:"smooth",block:"start"});
    panel.querySelector("[data-print]")?.addEventListener("click",()=>window.print());
    panel.querySelector("[data-new-order]")?.addEventListener("click",()=>{clearOrder();location.href="menu.html";});
  }
  function initClock(){const update=()=>{const s=new Date().toLocaleTimeString("en-KE",{hour:"2-digit",minute:"2-digit"});document.querySelectorAll("[data-smartpos-clock]").forEach(x=>x.textContent=s);};update();setInterval(update,1000);}
  if(document.body.dataset.page==="menu"){renderMenu();renderMenuHero();}
  if(document.body.dataset.page==="cart"){renderCart();renderCartHero();}
  if(document.body.dataset.page==="checkout") renderCheckout();
  updateCount();
  initClock();
})();